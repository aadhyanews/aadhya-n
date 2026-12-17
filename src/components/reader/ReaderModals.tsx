import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Flag,
  Heart,
  MapPin,
  Radio,
  Share2,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { FallbackImage } from '../ui/Primitives';
import { sanitizeHtml } from '../../lib/sanitize';
import { TELUGU_FONTS, isValidTeluguFontId } from '../../lib/teluguFonts';
import { HlsVideoPlayer } from './HlsVideoPlayer';
import {
  FONT_SIZE_OPTIONS,
  WEBSITE_HOST,
  type ReaderArticle,
  type ReaderPrefs,
  type ReaderTeluguFontPref,
  type TeluguFontSize,
} from './readerData';
import {
  buildActiveFcmTopics,
  classifyVideoUrl,
  type ReaderLiveChannel,
} from './readerPhase3';

export function ArticleReaderModal({
  article,
  dark,
  fontSize,
  fontFamily,
  isLiked,
  isBookmarked,
  isReported,
  isSpeaking,
  onClose,
  onStepFont,
  onSetFontFamily,
  onToggleLike,
  onToggleBookmark,
  onShare,
  onToggleAudio,
  onReport,
}: {
  article: ReaderArticle | null;
  dark: boolean;
  fontSize: TeluguFontSize;
  fontFamily: ReaderTeluguFontPref;
  isLiked: boolean;
  isBookmarked: boolean;
  isReported: boolean;
  isSpeaking: boolean;
  onClose: () => void;
  onStepFont: (delta: -1 | 1) => void;
  onSetFontFamily: (font: ReaderTeluguFontPref) => void;
  onToggleLike: () => void;
  onToggleBookmark: () => void;
  onShare: () => void;
  onToggleAudio: () => void;
  onReport: () => void;
}) {
  useEffect(() => {
    if (!article) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [article, onClose]);

  if (!article) return null;

  const scale = FONT_SIZE_OPTIONS.find((f) => f.id === fontSize) || FONT_SIZE_OPTIONS[1];
  const displayLikes = article.likeCount + (isLiked ? 1 : 0);
  const safeHtml = sanitizeHtml(article.fullContentHtml);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={article.title}
      className={`fixed inset-0 z-50 flex flex-col ${
        dark ? 'bg-[#07101A] text-slate-100' : 'bg-white text-[#111315]'
      }`}
    >
      <header
        className={`h-14 border-b shrink-0 flex items-center justify-between px-2 sm:px-4 ${
          dark ? 'bg-[#0D1B2A] border-[#23384F]' : 'bg-white border-neutral-200'
        }`}
      >
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="మూసివేయి"
            className="p-2 rounded-[4px] hover:bg-black/5"
          >
            <X className="w-5 h-5" />
          </button>
          <span className="text-sm font-bold text-[#C8102E] truncate font-telugu">
            {article.categoryNameTe}
          </span>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <select
            aria-label="Telugu font"
            value={fontFamily}
            onChange={(e) => {
              const val = e.target.value;
              onSetFontFamily(val === 'auto' ? 'auto' : isValidTeluguFontId(val) ? val : 'auto');
            }}
            className={`max-w-[92px] sm:max-w-[148px] px-1.5 py-1 text-[11px] font-semibold border rounded-[4px] truncate font-telugu focus:outline-none focus:border-[#C8102E] ${
              dark
                ? 'bg-[#132436] border-[#23384F] text-slate-100'
                : 'bg-neutral-50 border-neutral-300 text-neutral-800'
            }`}
          >
            <option value="auto">ఆటో (Auto)</option>
            {TELUGU_FONTS.map((font) => (
              <option key={font.id} value={font.id}>
                {font.labelEn}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onStepFont(-1)}
            aria-label="Decrease font size"
            className={`px-1.5 sm:px-2 py-1 text-xs font-bold border rounded-[4px] ${
              dark ? 'border-[#23384F]' : 'border-neutral-300'
            }`}
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => onStepFont(1)}
            aria-label="Increase font size"
            className={`px-1.5 sm:px-2 py-1 text-xs font-bold border rounded-[4px] sm:mr-1 ${
              dark ? 'border-[#23384F]' : 'border-neutral-300'
            }`}
          >
            A+
          </button>
          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={isSpeaking ? 'ఆపు' : 'వినండి'}
            className={`p-1.5 sm:p-2 rounded-[4px] ${isSpeaking ? 'text-[#C8102E]' : ''}`}
          >
            {isSpeaking ? <Square className="w-4 h-4 fill-current" /> : <Volume2 className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={onToggleBookmark}
            aria-label="సేవ్"
            className={`p-1.5 sm:p-2 rounded-[4px] ${isBookmarked ? 'text-[#C8102E]' : ''}`}
          >
            <Bookmark className={`w-5 h-5 ${isBookmarked ? 'fill-current' : ''}`} />
          </button>
          <button type="button" onClick={onShare} aria-label="షేర్" className="p-1.5 sm:p-2 rounded-[4px]">
            <Share2 className="w-5 h-5" />
          </button>
        </div>
      </header>

      <div
        data-telugu-font={fontFamily === 'auto' ? article.teluguFont : fontFamily}
        className="flex-1 overflow-y-auto"
      >
        <div className="max-w-[720px] mx-auto px-5 py-6 space-y-5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {article.isBreaking && (
              <span className="px-2 py-0.5 text-[11px] font-bold bg-[#C8102E] text-white rounded-[3px] font-telugu">
                బ్రేకింగ్
              </span>
            )}
            <span className="px-2 py-0.5 text-[11px] font-bold bg-[#0D1B2A] text-white rounded-[3px] font-telugu">
              {article.categoryNameTe}
            </span>
            {article.isSponsored && (
              <span className="px-2 py-0.5 text-[11px] font-bold bg-[#D4A017] text-[#111315] rounded-[3px] font-telugu">
                స్పాన్సర్డ్
              </span>
            )}
          </div>

          <h1 className="text-[22px] sm:text-[26px] font-bold leading-[1.4] font-telugu">
            {article.title}
          </h1>

          <div className="flex items-center gap-3">
            <span
              className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 font-telugu ${
                dark ? 'bg-[#3A1219] text-[#FF8A9B]' : 'bg-[#FDECEF] text-[#C8102E]'
              }`}
            >
              {article.reporterName.trim().charAt(0) || 'ఆ'}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold font-telugu">{article.reporterName}</p>
              <p
                className={`flex items-center gap-1 text-xs font-telugu ${
                  dark ? 'text-slate-400' : 'text-neutral-500'
                }`}
              >
                <MapPin className="w-3.5 h-3.5 text-[#C8102E] shrink-0" />
                <span>
                  {article.locationLabel} · {article.publishedLabel}
                </span>
              </p>
            </div>
          </div>

          {article.videoUrl ? (
            <div className="w-full aspect-video rounded-lg overflow-hidden bg-black border border-neutral-800/40">
              <HlsVideoPlayer
                url={article.videoUrl}
                title={article.title}
                poster={article.imageUrls[0]}
                active
                muted
                playing={false}
                controls={classifyVideoUrl(article.videoUrl) !== 'youtube'}
                fit="contain"
                className="w-full h-full"
              />
            </div>
          ) : (
            <FallbackImage
              src={article.imageUrls[0]}
              alt={article.title}
              className="w-full aspect-[16/10] rounded-lg object-cover"
              fallbackClassName="w-full aspect-[16/10] rounded-lg object-contain p-10 bg-black"
            />
          )}

          <div
            className={`newsroom-prose font-telugu ${scale.bodyCls} ${
              dark ? 'text-slate-200' : 'text-neutral-800'
            }`}
            onErrorCapture={(e) => {
              const target = e.target as HTMLElement | null;
              if (target && target.tagName === 'IMG') {
                target.classList.add('hidden');
              }
            }}
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />

          {article.imageUrls.length > 1 && (
            <div className="space-y-3 pt-2">
              {article.imageUrls.slice(1).map((url) => (
                <FallbackImage
                  key={url}
                  src={url}
                  alt={article.title}
                  loading="lazy"
                  fallbackSrc=""
                  className="w-full aspect-[16/10] object-cover rounded-lg"
                  fallbackClassName="w-full aspect-[16/10] rounded-lg"
                />
              ))}
            </div>
          )}

          <div
            className={`pt-5 border-t flex items-center gap-3 ${
              dark ? 'border-[#23384F]' : 'border-neutral-200'
            }`}
          >
            <button
              type="button"
              onClick={onToggleLike}
              className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-[4px] text-sm font-semibold transition-colors font-telugu ${
                isLiked
                  ? 'bg-[#C8102E] text-white'
                  : dark
                    ? 'bg-[#132436] text-slate-100'
                    : 'bg-neutral-100 text-neutral-900'
              }`}
            >
              <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
              <span>లైక్ ({displayLikes})</span>
            </button>
            <button
              type="button"
              onClick={onShare}
              className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-[4px] border text-sm font-semibold text-[#C8102E] font-telugu ${
                dark ? 'border-[#23384F]' : 'border-neutral-300'
              }`}
            >
              <Share2 className="w-4 h-4" />
              <span>షేర్ చేయండి</span>
            </button>
          </div>

          <div className="flex flex-col items-center gap-2 pt-1 pb-6">
            <button
              type="button"
              onClick={onReport}
              className={`inline-flex items-center gap-1.5 text-xs font-medium font-telugu ${
                isReported
                  ? 'text-[#C8102E]'
                  : dark
                    ? 'text-slate-400 hover:text-slate-200'
                    : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{isReported ? 'నివేదిక నమోదైంది' : 'తప్పుడు వార్తను నివేదించండి'}</span>
            </button>
            <p className={`text-[11px] ${dark ? 'text-slate-500' : 'text-neutral-400'}`}>
              {article.source} · {WEBSITE_HOST}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

const REPORT_REASONS = [
  'తప్పుడు సమాచారం',
  'శీర్షిక తప్పుదోవ పట్టిస్తోంది',
  'నకిలీ లేదా పాత వార్త',
  'అనుచితమైన చిత్రం లేదా కంటెంట్',
];

export function ReportModal({
  article,
  dark,
  onClose,
  onSubmit,
}: {
  article: ReaderArticle | null;
  dark: boolean;
  onClose: () => void;
  onSubmit: (articleId: string, reason: string) => void;
}) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  if (!article) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/55"
    >
      <div
        className={`w-full max-w-md rounded-lg border p-5 space-y-4 ${
          dark
            ? 'bg-[#0D1B2A] border-[#23384F] text-slate-100'
            : 'bg-white border-neutral-200 text-[#111315]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold font-telugu">వార్తను నివేదించండి</h3>
            <p
              className={`mt-1 text-xs line-clamp-2 font-telugu ${
                dark ? 'text-slate-400' : 'text-neutral-500'
              }`}
            >
              {article.title}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          {REPORT_REASONS.map((item) => (
            <label
              key={item}
              className="flex items-center gap-2.5 text-sm cursor-pointer font-telugu"
            >
              <input
                type="radio"
                name="report_reason"
                checked={reason === item}
                onChange={() => setReason(item)}
                className="accent-[#C8102E]"
              />
              <span>{item}</span>
            </label>
          ))}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold rounded-[4px] font-telugu"
          >
            రద్దు చేయండి
          </button>
          <button
            type="button"
            onClick={() => onSubmit(article.id, reason)}
            className="px-4 py-2 text-xs font-semibold bg-[#C8102E] text-white rounded-[4px] font-telugu"
          >
            సమర్పించండి
          </button>
        </div>
      </div>
    </div>
  );
}

export function BreakingNotificationsModal({
  open,
  dark,
  breakingArticles,
  liveChannels,
  prefs,
  onClose,
  onOpenArticle,
  onOpenLiveTv,
  onOpenSettings,
}: {
  open: boolean;
  dark: boolean;
  breakingArticles: ReaderArticle[];
  liveChannels: ReaderLiveChannel[];
  prefs: ReaderPrefs;
  onClose: () => void;
  onOpenArticle: (article: ReaderArticle) => void;
  onOpenLiveTv: () => void;
  onOpenSettings: () => void;
}) {
  if (!open) return null;

  const activeTopics = buildActiveFcmTopics(prefs);
  const primaryLive = liveChannels[0] || null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/55"
    >
      <div
        className={`w-full max-w-md max-h-[85vh] overflow-y-auto rounded-lg border p-5 space-y-4 ${
          dark
            ? 'bg-[#0D1B2A] border-[#23384F] text-slate-100'
            : 'bg-white border-neutral-200 text-[#111315]'
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-bold font-telugu">నోటిఫికేషన్లు & బ్రేకింగ్ అలర్ట్స్</h3>
          <button type="button" onClick={onClose} aria-label="మూసివేయి" className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        {primaryLive && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenLiveTv();
            }}
            className="w-full p-3 rounded-[6px] bg-[#0D1B2A] border border-[#C8102E] text-white flex items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-[#FF8A9B]">
                <Radio className="w-3 h-3 text-[#C8102E] animate-pulse" />
                LIVE NOW
              </span>
              <p className="text-sm font-bold truncate font-telugu mt-0.5">
                {primaryLive.channelName}
              </p>
              {primaryLive.tickerText && (
                <p className="text-[11px] text-white/75 line-clamp-1 font-telugu">
                  {primaryLive.tickerText}
                </p>
              )}
            </div>
            <span className="px-2.5 py-1 text-[11px] font-bold bg-[#C8102E] text-white rounded-[3px] shrink-0 font-telugu">
              చూడండి
            </span>
          </button>
        )}

        {breakingArticles.length === 0 ? (
          <p className={`text-sm font-telugu ${dark ? 'text-slate-400' : 'text-neutral-600'}`}>
            ప్రస్తుతం కొత్త బ్రేకింగ్ న్యూస్ అలర్ట్‌లు లేవు.
          </p>
        ) : (
          <ul className={`divide-y ${dark ? 'divide-[#23384F]' : 'divide-neutral-200'}`}>
            {breakingArticles.slice(0, 6).map((article) => (
              <li key={article.id}>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenArticle(article);
                  }}
                  className="w-full py-2.5 text-left"
                >
                  <p className="text-[11px] font-bold text-[#C8102E] font-telugu">
                    బ్రేకింగ్ · {article.publishedLabel}
                  </p>
                  <p className="text-sm font-semibold line-clamp-2 font-telugu mt-0.5">
                    {article.title}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div
          className={`pt-3 border-t space-y-2 ${
            dark ? 'border-[#23384F]' : 'border-neutral-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold font-telugu">మీ యాక్టివ్ అలర్ట్ టాపిక్స్</p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="text-[11px] font-semibold text-[#C8102E] hover:underline font-telugu"
            >
              సెట్టింగ్స్ మార్చు
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeTopics.map((topic) => (
              <span
                key={topic.slug}
                title={topic.slug}
                className={`px-2 py-0.5 text-[11px] font-semibold rounded-[3px] border font-telugu ${
                  dark
                    ? 'bg-[#132436] border-[#23384F] text-slate-200'
                    : 'bg-neutral-100 border-neutral-200 text-neutral-800'
                }`}
              >
                {topic.labelTe}
              </span>
            ))}
          </div>
          <p className={`text-[11px] leading-relaxed font-telugu ${dark ? 'text-slate-400' : 'text-neutral-500'}`}>
            Android యాప్‌లో ఈ టాపిక్స్ Firebase (FCM) ద్వారా సింక్ అవుతాయి (లైవ్ పుష్ డెలివరీకి app/google-services.json మరియు సర్వర్ FCM డిస్పాచ్ అవసరం).
          </p>
        </div>
      </div>
    </div>
  );
}
