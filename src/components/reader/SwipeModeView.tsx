import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Flag,
  Heart,
  MapPin,
  Share2,
  Square,
  Volume2,
} from 'lucide-react';
import { FallbackImage } from '../ui/Primitives';
import {
  FONT_SIZE_OPTIONS,
  type ReaderArticle,
  type TeluguFontSize,
} from './readerData';

interface SwipeModeViewProps {
  articles: ReaderArticle[];
  resetKey: string;
  dark: boolean;
  fontSize: TeluguFontSize;
  respectArticleFont?: boolean;
  likedIds: Set<string>;
  bookmarkedIds: Set<string>;
  reportedIds: Set<string>;
  speakingArticleId: string | null;
  onReadFull: (article: ReaderArticle) => void;
  onToggleLike: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onShare: (article: ReaderArticle) => void;
  onToggleAudio: (article: ReaderArticle) => void;
  onReport: (article: ReaderArticle) => void;
  onNearEnd: () => void;
}

export function SwipeModeView({
  articles,
  resetKey,
  dark,
  fontSize,
  respectArticleFont = false,
  likedIds,
  bookmarkedIds,
  reportedIds,
  speakingArticleId,
  onReadFull,
  onToggleLike,
  onToggleBookmark,
  onShare,
  onToggleAudio,
  onReport,
  onNearEnd,
}: SwipeModeViewProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const scale = FONT_SIZE_OPTIONS.find((f) => f.id === fontSize) || FONT_SIZE_OPTIONS[1];

  useEffect(() => {
    setActiveIndex(0);
    if (scrollerRef.current) {
      scrollerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [resetKey]);

  const scrollToCard = (nextIdx: number) => {
    const el = scrollerRef.current;
    if (!el || articles.length === 0) return;
    const clamped = Math.max(0, Math.min(articles.length - 1, nextIdx));
    el.scrollTo({ top: clamped * el.clientHeight, behavior: 'smooth' });
    setActiveIndex(clamped);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        scrollToCard(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        scrollToCard(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, articles.length]);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex) {
      setActiveIndex(idx);
      if (idx >= articles.length - 3) {
        onNearEnd();
      }
    }
  };

  return (
    <div className="relative h-full w-full flex justify-center overflow-hidden">
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className={`h-full w-full max-w-[468px] overflow-y-auto snap-y snap-mandatory scrollbar-none ${
          dark
            ? 'bg-[#0D1B2A] md:border-x md:border-[#23384F]'
            : 'bg-white md:border-x md:border-neutral-200'
        }`}
      >
        {articles.map((article, idx) => {
          const isLiked = likedIds.has(article.id);
          const isBookmarked = bookmarkedIds.has(article.id);
          const isReported = reportedIds.has(article.id);
          const isSpeaking = speakingArticleId === article.id;
          const displayLikes = article.likeCount + (isLiked ? 1 : 0);

          return (
            <article
              key={article.id}
              data-telugu-font={respectArticleFont ? article.teluguFont : undefined}
              className="h-full w-full snap-start snap-always flex flex-col overflow-hidden"
            >
              {/* Hero photo */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => onReadFull(article)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onReadFull(article);
                  }
                }}
                className="relative h-[39%] min-h-[190px] w-full bg-[#0D1B2A] shrink-0 overflow-hidden cursor-pointer group"
              >
                <FallbackImage
                  src={article.imageUrls[0]}
                  alt={article.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  fallbackClassName="w-full h-full object-contain p-8 bg-black"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />

                <span className="absolute top-3 right-3 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white bg-black/65 rounded-[3px]">
                  {idx + 1} / {articles.length}
                </span>

                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center gap-1.5 flex-wrap">
                  {article.isBreaking && (
                    <span className="px-2 py-0.5 text-[11px] font-bold bg-[#C8102E] text-white rounded-[3px] font-telugu">
                      బ్రేకింగ్
                    </span>
                  )}
                  <span className="px-2 py-0.5 text-[11px] font-bold bg-[#0D1B2A]/90 text-white rounded-[3px] font-telugu">
                    {article.categoryNameTe}
                  </span>
                  {article.isSponsored && (
                    <span className="px-2 py-0.5 text-[11px] font-bold bg-[#D4A017] text-[#111315] rounded-[3px] font-telugu">
                      స్పాన్సర్డ్
                    </span>
                  )}
                </div>
              </div>

              {/* Story body */}
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="flex-1 overflow-y-auto px-4 pt-3.5 pb-2 scrollbar-none">
                  <div
                    className={`flex items-center gap-1 text-[11.5px] font-medium font-telugu ${
                      dark ? 'text-slate-400' : 'text-neutral-500'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#C8102E] shrink-0" />
                    <span className="truncate">{article.locationLabel}</span>
                    <span aria-hidden="true" className="mx-1">
                      ·
                    </span>
                    <span className="whitespace-nowrap shrink-0">{article.publishedLabel}</span>
                  </div>

                  <h2
                    onClick={() => onReadFull(article)}
                    className={`mt-2 font-bold font-telugu cursor-pointer ${scale.headlineCls} ${
                      dark ? 'text-slate-50' : 'text-[#111315]'
                    }`}
                  >
                    {article.title}
                  </h2>

                  <p
                    className={`mt-2.5 font-telugu ${scale.bodyCls} ${
                      dark ? 'text-slate-300' : 'text-neutral-600'
                    }`}
                  >
                    {article.shortDescription}
                  </p>

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {article.reporterPhotoUrl ? (
                        <img
                          src={article.reporterPhotoUrl}
                          alt={article.reporterName}
                          referrerPolicy="no-referrer"
                          onError={(e) => e.currentTarget.classList.add('hidden')}
                          className="w-7 h-7 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 font-telugu ${
                            dark
                              ? 'bg-[#3A1219] text-[#FF8A9B]'
                              : 'bg-[#FDECEF] text-[#C8102E]'
                          }`}
                        >
                          {article.reporterName.trim().charAt(0) || 'ఆ'}
                        </span>
                      )}
                      <span
                        className={`text-xs font-semibold truncate font-telugu ${
                          dark ? 'text-slate-200' : 'text-neutral-800'
                        }`}
                      >
                        {article.reporterName}
                      </span>
                    </div>
                    {idx < articles.length - 1 && (
                      <span
                        className={`text-[10.5px] font-telugu shrink-0 ${
                          dark ? 'text-slate-500' : 'text-neutral-400'
                        }`}
                      >
                        పైకి స్వైప్ చేయండి
                      </span>
                    )}
                  </div>
                </div>

                {/* Read Full CTA */}
                <div className="px-4 py-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onReadFull(article)}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#C8102E] hover:bg-[#9E0B23] text-white text-sm font-semibold rounded-[4px] transition-colors font-telugu"
                  >
                    <span>పూర్తి వార్త చదవండి</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>

                {/* 5-action bar */}
                <div
                  className={`grid grid-cols-5 border-t px-1 py-1.5 shrink-0 ${
                    dark ? 'border-[#23384F]' : 'border-neutral-200'
                  }`}
                >
                  <ActionBtn
                    dark={dark}
                    active={isLiked}
                    label={displayLikes > 0 ? String(displayLikes) : 'లైక్'}
                    onClick={() => onToggleLike(article.id)}
                  >
                    <Heart className={`w-[18px] h-[18px] ${isLiked ? 'fill-current' : ''}`} />
                  </ActionBtn>
                  <ActionBtn
                    dark={dark}
                    active={isBookmarked}
                    label="సేవ్"
                    onClick={() => onToggleBookmark(article.id)}
                  >
                    <Bookmark
                      className={`w-[18px] h-[18px] ${isBookmarked ? 'fill-current' : ''}`}
                    />
                  </ActionBtn>
                  <ActionBtn
                    dark={dark}
                    active={false}
                    label="షేర్"
                    onClick={() => onShare(article)}
                  >
                    <Share2 className="w-[18px] h-[18px]" />
                  </ActionBtn>
                  <ActionBtn
                    dark={dark}
                    active={isSpeaking}
                    label={isSpeaking ? 'ఆపు' : 'వినండి'}
                    onClick={() => onToggleAudio(article)}
                  >
                    {isSpeaking ? (
                      <Square className="w-4 h-4 fill-current" />
                    ) : (
                      <Volume2 className="w-[18px] h-[18px]" />
                    )}
                  </ActionBtn>
                  <ActionBtn
                    dark={dark}
                    active={isReported}
                    label={isReported ? 'నమోదైంది' : 'నివేదించు'}
                    onClick={() => onReport(article)}
                  >
                    <Flag className="w-[17px] h-[17px]" />
                  </ActionBtn>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Desktop prev/next card controls */}
      {articles.length > 1 && (
        <div className="hidden md:flex flex-col gap-2 absolute right-5 top-1/2 -translate-y-1/2 z-10">
          <button
            type="button"
            disabled={activeIndex <= 0}
            onClick={() => scrollToCard(activeIndex - 1)}
            aria-label="Previous news"
            className={`w-9 h-9 rounded-[4px] border flex items-center justify-center transition-colors disabled:opacity-35 ${
              dark
                ? 'bg-[#0D1B2A] border-[#23384F] text-slate-200 hover:border-[#C8102E]'
                : 'bg-white border-neutral-200 text-neutral-700 hover:border-[#C8102E]'
            }`}
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={activeIndex >= articles.length - 1}
            onClick={() => scrollToCard(activeIndex + 1)}
            aria-label="Next news"
            className={`w-9 h-9 rounded-[4px] border flex items-center justify-center transition-colors disabled:opacity-35 ${
              dark
                ? 'bg-[#0D1B2A] border-[#23384F] text-slate-200 hover:border-[#C8102E]'
                : 'bg-white border-neutral-200 text-neutral-700 hover:border-[#C8102E]'
            }`}
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

function ActionBtn({
  dark,
  active,
  label,
  onClick,
  children,
}: {
  dark: boolean;
  active: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-[4px] transition-colors ${
        active
          ? 'text-[#C8102E]'
          : dark
            ? 'text-slate-400 hover:text-slate-100'
            : 'text-neutral-600 hover:text-neutral-950'
      }`}
    >
      {children}
      <span className="text-[10px] font-semibold font-telugu leading-tight truncate max-w-full">
        {label}
      </span>
    </button>
  );
}
