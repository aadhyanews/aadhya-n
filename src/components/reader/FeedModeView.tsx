import React from 'react';
import { Bookmark, Loader2, RefreshCw, Share2 } from 'lucide-react';
import { FallbackImage } from '../ui/Primitives';
import type { ReaderArticle } from './readerData';

interface FeedModeViewProps {
  articles: ReaderArticle[];
  breakingArticles: ReaderArticle[];
  selectedCategoryId: string;
  selectedCategoryLabel: string;
  searchQuery: string;
  dark: boolean;
  respectArticleFont?: boolean;
  isRefreshing: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  bookmarkedIds: Set<string>;
  onRefresh: () => void;
  onLoadMore: () => void;
  onOpenArticle: (article: ReaderArticle) => void;
  onToggleBookmark: (id: string) => void;
  onShare: (article: ReaderArticle) => void;
}

export function FeedModeView({
  articles,
  breakingArticles,
  selectedCategoryId,
  selectedCategoryLabel,
  searchQuery,
  dark,
  respectArticleFont = false,
  isRefreshing,
  isLoadingMore,
  hasMore,
  bookmarkedIds,
  onRefresh,
  onLoadMore,
  onOpenArticle,
  onToggleBookmark,
  onShare,
}: FeedModeViewProps) {
  const showEditorial = selectedCategoryId === 'latest' && searchQuery.trim() === '';
  const breaking = breakingArticles[0] || null;
  const featured = showEditorial
    ? articles.filter((a) => a.isFeatured).length > 0
      ? articles.filter((a) => a.isFeatured)
      : articles.slice(0, 3)
    : [];
  const trending = showEditorial
    ? [...articles]
        .filter((a) => a.isTrending)
        .sort((a, b) => b.viewCount - a.viewCount)
        .slice(0, 5)
    : [];

  return (
    <div className="h-full overflow-y-auto">
      {breaking && (
        <button
          type="button"
          data-telugu-font={respectArticleFont ? breaking.teluguFont : undefined}
          onClick={() => onOpenArticle(breaking)}
          className="w-full bg-[#0D1B2A] text-white border-b border-[#23384F] text-left"
        >
          <div className="max-w-[960px] mx-auto px-4 py-2.5 flex items-center gap-3">
            <span className="px-2 py-0.5 bg-[#C8102E] text-white text-[11px] font-extrabold rounded-[3px] shrink-0 font-telugu">
              బ్రేకింగ్
            </span>
            <span className="text-[13.5px] font-semibold line-clamp-1 font-telugu flex-1">
              {breaking.title}
            </span>
          </div>
        </button>
      )}

      <div className="max-w-[960px] mx-auto px-4 py-4 space-y-6 pb-8">
        {/* Pull/refresh bar */}
        <div className="flex items-center justify-between gap-3">
          <SectionHeading
            dark={dark}
            title={
              searchQuery.trim()
                ? `ఫలితాలు (${articles.length})`
                : showEditorial && featured.length > 0
                  ? 'ప్రధాన వార్తలు'
                  : selectedCategoryLabel
            }
          />
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-[4px] border transition-colors shrink-0 disabled:opacity-60 font-telugu ${
              dark
                ? 'bg-[#0D1B2A] border-[#23384F] text-slate-200 hover:border-[#C8102E]'
                : 'bg-white border-neutral-200 text-neutral-700 hover:border-[#C8102E]'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>రీఫ్రెష్</span>
          </button>
        </div>

        {/* Featured carousel */}
        {featured.length > 0 && (
          <div className="-mx-4 px-4 flex gap-3 overflow-x-auto scrollbar-none pb-1">
            {featured.map((article) => (
              <button
                key={`feat_${article.id}`}
                type="button"
                data-telugu-font={respectArticleFont ? article.teluguFont : undefined}
                onClick={() => onOpenArticle(article)}
                className="relative w-[292px] sm:w-[328px] h-[196px] rounded-lg overflow-hidden bg-[#0D1B2A] shrink-0 text-left group"
              >
                <FallbackImage
                  src={article.imageUrls[0]}
                  alt={article.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  fallbackClassName="w-full h-full object-contain p-8 bg-black"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/25 to-transparent" />
                <span
                  className={`absolute top-3 left-3 px-2 py-0.5 text-[11px] font-bold rounded-[3px] text-white font-telugu ${
                    article.isBreaking ? 'bg-[#C8102E]' : 'bg-[#0D1B2A]/90'
                  }`}
                >
                  {article.isBreaking ? 'బ్రేకింగ్' : article.categoryNameTe}
                </span>
                <div className="absolute inset-x-3 bottom-3 space-y-1">
                  <h3 className="text-[15.5px] font-bold text-white leading-snug line-clamp-2 font-telugu">
                    {article.title}
                  </h3>
                  <p className="text-[11px] text-white/80 truncate font-telugu">
                    {article.locationLabel} · {article.publishedLabel}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Trending ranked list */}
        {trending.length > 0 && (
          <section className="space-y-3">
            <SectionHeading dark={dark} title="ట్రెండింగ్" />
            <div
              className={`rounded-lg border divide-y ${
                dark
                  ? 'bg-[#0D1B2A] border-[#23384F] divide-[#23384F]'
                  : 'bg-white border-neutral-200 divide-neutral-200'
              }`}
            >
              {trending.map((article, idx) => (
                <button
                  key={`trend_${article.id}`}
                  type="button"
                  data-telugu-font={respectArticleFont ? article.teluguFont : undefined}
                  onClick={() => onOpenArticle(article)}
                  className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors ${
                    dark ? 'hover:bg-[#132436]' : 'hover:bg-neutral-50'
                  }`}
                >
                  <span className="text-xl font-extrabold tabular-nums text-[#C8102E] leading-none pt-0.5 w-7 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-[14.5px] font-semibold line-clamp-2 font-telugu ${
                        dark ? 'text-slate-100' : 'text-[#111315]'
                      }`}
                    >
                      {article.title}
                    </p>
                    <p
                      className={`mt-1 text-[11px] font-telugu ${
                        dark ? 'text-slate-400' : 'text-neutral-500'
                      }`}
                    >
                      {article.categoryNameTe} · {article.publishedLabel}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Latest / filtered list */}
        <section className="space-y-3">
          {(showEditorial && featured.length > 0) && (
            <SectionHeading
              dark={dark}
              title="తాజా వార్తలు"
              trailing={`${articles.length} వార్తలు`}
            />
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {articles.map((article) => {
              const isBookmarked = bookmarkedIds.has(article.id);
              return (
                <article
                  key={article.id}
                  data-telugu-font={respectArticleFont ? article.teluguFont : undefined}
                  className={`rounded-lg border p-3 flex flex-col justify-between gap-2.5 transition-colors ${
                    dark
                      ? 'bg-[#0D1B2A] border-[#23384F] hover:border-[#3A5675]'
                      : 'bg-white border-neutral-200 hover:border-neutral-300'
                  }`}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenArticle(article)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenArticle(article);
                      }
                    }}
                    className="flex gap-3 cursor-pointer"
                  >
                    <FallbackImage
                      src={article.imageUrls[0]}
                      alt={article.title}
                      loading="lazy"
                      className="w-[112px] h-[84px] rounded-[6px] shrink-0 object-cover"
                      fallbackClassName="w-[112px] h-[84px] rounded-[6px] shrink-0 object-contain p-2 bg-black"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold font-telugu">
                        {article.isBreaking && <span className="text-[#C8102E]">బ్రేకింగ్ ·</span>}
                        <span
                          className={
                            article.isBreaking
                              ? dark
                                ? 'text-slate-400'
                                : 'text-neutral-500'
                              : 'text-[#C8102E]'
                          }
                        >
                          {article.categoryNameTe}
                        </span>
                      </div>
                      <h3
                        className={`mt-1 text-[14.5px] font-bold leading-snug line-clamp-3 font-telugu ${
                          dark ? 'text-slate-100' : 'text-[#111315]'
                        }`}
                      >
                        {article.title}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span
                      className={`text-[11px] truncate font-telugu ${
                        dark ? 'text-slate-400' : 'text-neutral-500'
                      }`}
                    >
                      {article.locationLabel} · {article.publishedLabel}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(article.id)}
                        aria-label="Bookmark"
                        className={`p-1.5 rounded-[4px] ${
                          isBookmarked
                            ? 'text-[#C8102E]'
                            : dark
                              ? 'text-slate-400 hover:text-slate-100'
                              : 'text-neutral-500 hover:text-neutral-900'
                        }`}
                      >
                        <Bookmark
                          className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onShare(article)}
                        aria-label="Share"
                        className={`p-1.5 rounded-[4px] ${
                          dark
                            ? 'text-slate-400 hover:text-slate-100'
                            : 'text-neutral-500 hover:text-neutral-900'
                        }`}
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {(hasMore || isLoadingMore) && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              disabled={isLoadingMore}
              onClick={onLoadMore}
              className={`inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-[4px] border transition-colors font-telugu disabled:opacity-60 ${
                dark
                  ? 'border-[#23384F] text-[#FF8A9B] hover:border-[#C8102E]'
                  : 'border-neutral-300 text-[#C8102E] bg-white hover:border-[#C8102E]'
              }`}
            >
              {isLoadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>మరిన్ని వార్తలు చూడండి</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function SectionHeading({
  dark,
  title,
  trailing,
}: {
  dark: boolean;
  title: string;
  trailing?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 min-w-0">
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-[3.5px] h-[18px] bg-[#C8102E] shrink-0" aria-hidden="true" />
        <h2
          className={`text-[16px] font-bold truncate font-telugu ${
            dark ? 'text-slate-50' : 'text-[#111315]'
          }`}
        >
          {title}
        </h2>
      </div>
      {trailing && (
        <span
          className={`text-xs font-medium shrink-0 font-telugu ${
            dark ? 'text-slate-400' : 'text-neutral-500'
          }`}
        >
          {trailing}
        </span>
      )}
    </div>
  );
}
