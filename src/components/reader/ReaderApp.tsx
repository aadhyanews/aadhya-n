import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  ChevronRight,
  Download,
  Home,
  LayoutGrid,
  LayoutList,
  MapPin,
  Menu,
  Moon,
  Newspaper,
  PlayCircle,
  Radio,
  RefreshCw,
  Rows2,
  Search,
  ShieldCheck,
  Sun,
  Tv,
  Type,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useBranding } from '../../contexts/BrandingContext';
import { useToast } from '../../contexts/ToastContext';
import {
  TELUGU_FONTS,
  isValidTeluguFontId,
  normalizeTeluguFontId,
} from '../../lib/teluguFonts';
import { BrandLogoImg } from '../ui/Primitives';
import { FeedModeView } from './FeedModeView';
import { LocalNewsTab } from './LocalNewsTab';
import { LocationPickerModal } from './LocationPicker';
import { OnboardingModal } from './OnboardingModal';
import {
  ArticleReaderModal,
  BreakingNotificationsModal,
  ReportModal,
} from './ReaderModals';
import {
  CategoriesTab,
  FeedSkeleton,
  ProfileTab,
  SwipeSkeleton,
  type SavedBookmarkItem,
} from './ReaderTabs';
import { SwipeModeView } from './SwipeModeView';
import { VideosLiveTab } from './VideosLiveTab';
import {
  REFERENCE_LOCATIONS,
  addCloudBookmark,
  fetchArticleById,
  fetchLocationDirectory,
  fetchUserBookmarks,
  formatLocationLabel,
  isSyncableArticleId,
  removeCloudBookmark,
  type CloudBookmark,
  type LocationDirectory,
  type NotificationPrefs,
} from './readerPhase2';
import {
  ANDROID_ZIP_FILENAME,
  ANDROID_ZIP_URL,
  DEFAULT_CATEGORIES,
  FONT_SIZE_OPTIONS,
  WEBSITE_HOST,
  buildDevSampleArticles,
  fetchPublishedFeed,
  loadIdSet,
  loadReaderPrefs,
  saveIdSet,
  saveReaderPrefs,
  type ReaderArticle,
  type ReaderCategory,
  type ReaderPrefs,
  type ReaderTab,
  type ReadingMode,
} from './readerData';
import {
  fetchLiveTvChannels,
  fetchPublishedVideos,
  parseReaderDeepLink,
  type ReaderLiveChannel,
  type ReaderVideoNews,
  type VideosSubTab,
} from './readerPhase3';

const BOTTOM_TABS: Array<{
  id: ReaderTab;
  labelTe: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', labelTe: 'హోమ్', icon: Home },
  { id: 'local', labelTe: 'స్థానిక వార్తలు', icon: MapPin },
  { id: 'videos', labelTe: 'వీడియోలు', icon: PlayCircle },
  { id: 'categories', labelTe: 'విభాగాలు', icon: LayoutGrid },
  { id: 'profile', labelTe: 'ప్రొఫైల్', icon: User },
];

export function ReaderApp({ onOpenAdmin }: { onOpenAdmin: () => void }) {
  const {
    user,
    profile,
    role,
    signingIn,
    authError,
    signInWithGoogle,
    signOutUser,
  } = useAuth();
  const { branding, introVisible, replayIntro } = useBranding();
  const { notify } = useToast();

  const [prefs, setPrefs] = useState<ReaderPrefs>(() => loadReaderPrefs());
  const [activeTab, setActiveTab] = useState<ReaderTab>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [replayingOnboarding, setReplayingOnboarding] = useState(false);
  const [locationDir, setLocationDir] = useState<LocationDirectory>({
    ...REFERENCE_LOCATIONS,
    isReferenceFallback: true,
  });
  const [locationDirLoading, setLocationDirLoading] = useState(true);

  const [articles, setArticles] = useState<ReaderArticle[]>([]);
  const [categories, setCategories] = useState<ReaderCategory[]>(DEFAULT_CATEGORIES);
  const [selectedCategoryId, setSelectedCategoryId] = useState('latest');
  const [isDevSampleData, setIsDevSampleData] = useState(false);
  const [sampleDismissed, setSampleDismissed] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const limitRef = useRef(30);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set(loadIdSet('likes')));
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(
    () => new Set(loadIdSet('bookmarks'))
  );
  const [cloudBookmarks, setCloudBookmarks] = useState<CloudBookmark[]>([]);
  const [bookmarksSyncing, setBookmarksSyncing] = useState(false);
  const [reportedIds, setReportedIds] = useState<Set<string>>(() => new Set());

  const [selectedArticle, setSelectedArticle] = useState<ReaderArticle | null>(null);
  const [reportingArticle, setReportingArticle] = useState<ReaderArticle | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [speakingArticleId, setSpeakingArticleId] = useState<string | null>(null);

  const [videosSubTab, setVideosSubTab] = useState<VideosSubTab>('videos');
  const [videos, setVideos] = useState<ReaderVideoNews[]>([]);
  const [isVideosLoading, setIsVideosLoading] = useState(true);
  const [isVideosDevSample, setIsVideosDevSample] = useState(false);
  const [liveChannels, setLiveChannels] = useState<ReaderLiveChannel[]>([]);
  const [isLiveLoading, setIsLiveLoading] = useState(true);
  const deepLinkHandledRef = useRef(false);

  const dark = prefs.darkTheme;
  const effectiveFont =
    prefs.fontFamily === 'auto'
      ? normalizeTeluguFontId(branding.teluguFont)
      : prefs.fontFamily;
  const respectArticleFont = prefs.fontFamily === 'auto';

  const updatePrefs = useCallback((patch: Partial<ReaderPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveReaderPrefs(next);
      return next;
    });
  }, []);

  const loadFeed = useCallback(async (mode: 'initial' | 'refresh' | 'more') => {
    if (mode === 'initial') {
      limitRef.current = 30;
      setIsLoading(true);
      setErrorMessage(null);
    } else if (mode === 'refresh') {
      limitRef.current = 30;
      setIsRefreshing(true);
      setErrorMessage(null);
    } else {
      const nextLimit = Math.min(100, limitRef.current + 20);
      if (nextLimit === limitRef.current) {
        setHasMore(false);
        return;
      }
      limitRef.current = nextLimit;
      setIsLoadingMore(true);
    }

    try {
      const res = await fetchPublishedFeed(limitRef.current);
      setArticles(res.articles);
      setCategories(res.categories);
      setIsDevSampleData(res.isDevSampleData);
      setHasMore(!res.isDevSampleData && res.articles.length >= limitRef.current && limitRef.current < 100);
      setErrorMessage(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'వార్తలను లోడ్ చేయలేకపోయాము. దయచేసి మళ్లీ ప్రయత్నించండి.';
      setErrorMessage(msg);
      if (mode !== 'initial') {
        notify('error', 'నవీకరించడంలో సమస్య ఎదురైంది.');
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
      setIsLoadingMore(false);
    }
  }, [notify]);

  const loadMedia = useCallback(async () => {
    setIsVideosLoading(true);
    setIsLiveLoading(true);
    const [videosRes, liveRes] = await Promise.allSettled([
      fetchPublishedVideos(40),
      fetchLiveTvChannels(),
    ]);
    if (videosRes.status === 'fulfilled') {
      setVideos(videosRes.value.videos);
      setIsVideosDevSample(videosRes.value.isDevSample);
    }
    if (liveRes.status === 'fulfilled') {
      setLiveChannels(liveRes.value);
    }
    setIsVideosLoading(false);
    setIsLiveLoading(false);
  }, []);

  useEffect(() => {
    void loadFeed('initial');
    void loadMedia();
  }, [loadFeed, loadMedia]);

  useEffect(() => {
    let active = true;
    setLocationDirLoading(true);
    void fetchLocationDirectory()
      .then((dir) => {
        if (active) setLocationDir(dir);
      })
      .finally(() => {
        if (active) setLocationDirLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user || !user.emailVerified) {
      setCloudBookmarks([]);
      return;
    }
    let active = true;
    setBookmarksSyncing(true);
    void fetchUserBookmarks(user.uid)
      .then((list) => {
        if (!active) return;
        setCloudBookmarks(list);
        setBookmarkedIds((prev) => {
          const merged = new Set(prev);
          for (const item of list) merged.add(item.newsId);
          return merged;
        });
      })
      .catch(() => {
        if (active) notify('error', 'క్లౌడ్ బుక్‌మార్క్‌లను లోడ్ చేయలేకపోయాము.');
      })
      .finally(() => {
        if (active) setBookmarksSyncing(false);
      });
    return () => {
      active = false;
    };
  }, [user, notify]);

  useEffect(() => {
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [searchOpen]);

  const stopAudio = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingArticleId(null);
  }, []);

  useEffect(() => () => stopAudio(), [stopAudio]);

  const handleToggleAudio = useCallback(
    (article: ReaderArticle) => {
      if (speakingArticleId === article.id) {
        stopAudio();
        return;
      }
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        notify('info', 'ఈ బ్రౌజర్‌లో తెలుగు ఆడియో వార్తలు అందుబాటులో లేవు.');
        return;
      }
      window.speechSynthesis.cancel();
      const text = `${article.title}. ${article.shortDescription || article.fullPlainText}`.slice(
        0,
        1800
      );
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'te-IN';
      utterance.rate = 0.95;
      utterance.onstart = () => setSpeakingArticleId(article.id);
      utterance.onend = () => setSpeakingArticleId(null);
      utterance.onerror = () => setSpeakingArticleId(null);
      setSpeakingArticleId(article.id);
      window.speechSynthesis.speak(utterance);
    },
    [speakingArticleId, stopAudio, notify]
  );

  const handleShareText = useCallback(
    async (title: string, text: string) => {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({ title, text });
          return;
        } catch {
          // Fall through to clipboard when user cancels or iframe restricts Web Share
        }
      }
      try {
        await navigator.clipboard.writeText(text);
        notify('success', 'లింక్ కాపీ చేయబడింది');
      } catch {
        notify('info', 'షేర్ చేయలేకపోయాము.');
      }
    },
    [notify]
  );

  const handleShare = useCallback(
    async (article: ReaderArticle) => {
      const shareLink = isSyncableArticleId(article.id)
        ? `https://${WEBSITE_HOST}/news/${article.id}`
        : `https://${WEBSITE_HOST}`;
      const text = `${article.title}\n\n${article.shortDescription}\n\n— AADHYA NEWS (${shareLink})`;
      await handleShareText(article.title, text);
    },
    [handleShareText]
  );

  const handleToggleLike = useCallback((id: string) => {
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveIdSet('likes', Array.from(next));
      return next;
    });
  }, []);

  const handleToggleBookmark = useCallback(
    async (id: string) => {
      const wasBookmarked = bookmarkedIds.has(id);
      const nextAdded = !wasBookmarked;
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (nextAdded) next.add(id);
        else next.delete(id);
        saveIdSet('bookmarks', Array.from(next));
        return next;
      });

      const canSync = Boolean(user && user.emailVerified && isSyncableArticleId(id));
      if (canSync && user) {
        try {
          if (nextAdded) {
            const article = articles.find((a) => a.id === id) || (selectedArticle?.id === id ? selectedArticle : null);
            if (article) {
              const saved = await addCloudBookmark(user.uid, article);
              if (saved) {
                setCloudBookmarks((prev) => [saved, ...prev.filter((b) => b.newsId !== id)]);
              }
            }
          } else {
            const known = cloudBookmarks.find((b) => b.newsId === id);
            await removeCloudBookmark(user.uid, id, known?.docId);
            setCloudBookmarks((prev) => prev.filter((b) => b.newsId !== id));
          }
          notify(
            'success',
            nextAdded ? 'వార్త బుక్‌మార్క్ చేసి క్లౌడ్‌లో సేవ్ చేశాము' : 'బుక్‌మార్క్ తొలగించబడింది'
          );
        } catch {
          // Roll back optimistic toggle
          setBookmarkedIds((prev) => {
            const next = new Set(prev);
            if (wasBookmarked) next.add(id);
            else next.delete(id);
            saveIdSet('bookmarks', Array.from(next));
            return next;
          });
          notify('error', 'బుక్‌మార్క్ సింక్ విఫలమైంది. మళ్లీ ప్రయత్నించండి.');
        }
      } else {
        notify('info', nextAdded ? 'వార్త బుక్‌మార్క్ చేయబడింది' : 'బుక్‌మార్క్ తొలగించబడింది');
      }
    },
    [bookmarkedIds, user, articles, selectedArticle, cloudBookmarks, notify]
  );

  const handleOpenBookmark = useCallback(
    async (newsId: string) => {
      const loaded = articles.find((a) => a.id === newsId);
      if (loaded) {
        setSelectedArticle(loaded);
        return;
      }
      try {
        const fetched = await fetchArticleById(newsId);
        if (fetched) {
          setSelectedArticle(fetched);
        } else {
          notify('info', 'ఈ వార్త ప్రస్తుతం అందుబాటులో లేదు.');
        }
      } catch {
        notify('error', 'వార్తను తెరవడంలో సమస్య ఎదురైంది.');
      }
    },
    [articles, notify]
  );

  useEffect(() => {
    if (deepLinkHandledRef.current || typeof window === 'undefined') return;
    const link = parseReaderDeepLink(window.location.search, window.location.pathname);
    if (!link) return;
    deepLinkHandledRef.current = true;
    if (link.type === 'live') {
      setActiveTab('videos');
      setVideosSubTab('live');
    } else if (link.type === 'videos') {
      setActiveTab('videos');
      setVideosSubTab('videos');
    } else if (link.type === 'article') {
      void handleOpenBookmark(link.newsId);
    } else {
      setActiveTab(link.type);
    }
  }, [handleOpenBookmark]);

  const handleToggleNotification = useCallback(
    (key: keyof NotificationPrefs) => {
      updatePrefs({
        notifications: {
          ...prefs.notifications,
          [key]: !prefs.notifications[key],
        },
      });
    },
    [prefs.notifications, updatePrefs]
  );

  const handleStepFont = useCallback(
    (delta: -1 | 1) => {
      const idx = FONT_SIZE_OPTIONS.findIndex((f) => f.id === prefs.fontSize);
      const next = FONT_SIZE_OPTIONS[Math.max(0, Math.min(FONT_SIZE_OPTIONS.length - 1, idx + delta))];
      updatePrefs({ fontSize: next.id });
    },
    [prefs.fontSize, updatePrefs]
  );

  const handleSubmitReport = useCallback(
    (articleId: string, _reason: string) => {
      setReportedIds((prev) => new Set(prev).add(articleId));
      setReportingArticle(null);
      notify('success', 'ధన్యవాదాలు — ఫీడ్‌బ్యాక్ ఈ సెషన్‌లో నమోదైంది.');
    },
    [notify]
  );

  const handleSelectCategory = useCallback((id: string) => {
    setSelectedCategoryId(id);
    setActiveTab('home');
    setDrawerOpen(false);
  }, []);

  const visibleArticles = useMemo(() => {
    if (isDevSampleData && sampleDismissed) return [];
    return articles;
  }, [articles, isDevSampleData, sampleDismissed]);

  const selectedCategoryLabel =
    categories.find((c) => c.id === selectedCategoryId)?.nameTe || 'తాజా వార్తలు';

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleArticles.filter((article) => {
      let matchesCat = true;
      if (selectedCategoryId === 'breaking') matchesCat = article.isBreaking;
      else if (selectedCategoryId === 'video-news') {
        matchesCat = Boolean(article.videoUrl) || article.categoryId === 'video-news';
      } else if (selectedCategoryId && selectedCategoryId !== 'latest') {
        matchesCat =
          article.categoryId.toLowerCase() === selectedCategoryId.toLowerCase() ||
          article.categoryNameTe.toLowerCase() === selectedCategoryLabel.toLowerCase();
      }
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        article.title.toLowerCase().includes(q) ||
        article.shortDescription.toLowerCase().includes(q) ||
        article.locationLabel.toLowerCase().includes(q) ||
        article.categoryNameTe.toLowerCase().includes(q) ||
        article.reporterName.toLowerCase().includes(q)
      );
    });
  }, [visibleArticles, selectedCategoryId, selectedCategoryLabel, searchQuery]);

  const breakingArticles = useMemo(
    () => visibleArticles.filter((a) => a.isBreaking),
    [visibleArticles]
  );

  const savedBookmarks = useMemo<SavedBookmarkItem[]>(() => {
    const map = new Map<string, SavedBookmarkItem>();
    for (const cb of cloudBookmarks) {
      map.set(cb.newsId, {
        newsId: cb.newsId,
        headline: cb.headline || 'వార్త',
        categoryName: cb.categoryName || 'తాజా వార్తలు',
        syncedToCloud: true,
      });
    }
    for (const art of visibleArticles) {
      if (bookmarkedIds.has(art.id) && !map.has(art.id)) {
        map.set(art.id, {
          newsId: art.id,
          headline: art.title,
          categoryName: art.categoryNameTe,
          syncedToCloud: false,
        });
      }
    }
    return Array.from(map.values());
  }, [cloudBookmarks, visibleArticles, bookmarkedIds]);

  const handleNearEnd = useCallback(() => {
    if (!isLoading && !isRefreshing && !isLoadingMore && hasMore && !isDevSampleData) {
      void loadFeed('more');
    }
  }, [isLoading, isRefreshing, isLoadingMore, hasMore, isDevSampleData, loadFeed]);

  const handleShowDevSample = () => {
    setArticles(buildDevSampleArticles());
    setIsDevSampleData(true);
    setSampleDismissed(false);
  };

  return (
    <div
      data-telugu-font={effectiveFont}
      className={`h-dvh w-full flex flex-col overflow-hidden ${
        dark ? 'bg-[#07101A] text-slate-100' : 'bg-[#F5F5F3] text-[#111315]'
      }`}
    >
      {/* Top crimson editorial hairline + masthead */}
      <header
        className={`shrink-0 border-b z-20 ${
          dark ? 'bg-[#0D1B2A] border-[#23384F]' : 'bg-white border-neutral-200'
        }`}
      >
        <div className="h-[2.5px] w-full bg-[#C8102E]" aria-hidden="true" />
        <div className="h-14 max-w-[1120px] mx-auto px-2 sm:px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="మెనూ"
              className={`p-2 rounded-[4px] shrink-0 ${
                dark ? 'hover:bg-[#132436]' : 'hover:bg-neutral-100'
              }`}
            >
              <Menu className="w-5 h-5" />
            </button>

            {searchOpen ? (
              <div className="flex items-center gap-1.5 flex-1 max-w-md">
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="వార్తలు, ప్రాంతం, విభాగం వెతకండి..."
                  className={`w-full px-3 py-1.5 text-sm rounded-[4px] border focus:outline-none focus:border-[#C8102E] font-telugu ${
                    dark
                      ? 'bg-[#132436] border-[#23384F] text-slate-100 placeholder:text-slate-400'
                      : 'bg-neutral-100 border-neutral-200 text-neutral-900 placeholder:text-neutral-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  aria-label="వెతుకులాట మూసివేయి"
                  className="p-2 rounded-[4px] shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategoryId('latest');
                  setActiveTab('home');
                }}
                className="flex items-center gap-2.5 min-w-0 text-left px-1 py-1 rounded-[4px]"
              >
                <BrandLogoImg className="w-8 h-8" />
                <span className="flex flex-col leading-none min-w-0">
                  <span className="text-[14.5px] font-extrabold tracking-[0.06em] whitespace-nowrap">
                    AADHYA NEWS
                  </span>
                  <span className="text-[11px] font-semibold text-[#C8102E] font-telugu leading-tight">
                    ఆధ్య న్యూస్
                  </span>
                </span>
              </button>
            )}
          </div>

          {!searchOpen && (
            <div className="flex items-center gap-1 shrink-0">
              {liveChannels.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('videos');
                    setVideosSubTab('live');
                  }}
                  aria-label="లైవ్ టీవీ చూడండి"
                  className="inline-flex items-center gap-1.5 px-2 py-1 mr-0.5 text-[10.5px] font-extrabold tracking-wider bg-[#C8102E] hover:bg-[#9E0B23] text-white rounded-[3px] whitespace-nowrap"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" />
                  <span>LIVE</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setSearchOpen(true);
                  setActiveTab('home');
                }}
                aria-label="వెతకండి"
                className={`p-2 rounded-[4px] ${
                  dark ? 'hover:bg-[#132436]' : 'hover:bg-neutral-100'
                }`}
              >
                <Search className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => setNotificationsOpen(true)}
                aria-label="నోటిఫికేషన్లు"
                className={`relative p-2 rounded-[4px] ${
                  dark ? 'hover:bg-[#132436]' : 'hover:bg-neutral-100'
                }`}
              >
                <Bell className="w-5 h-5" />
                {(breakingArticles.length > 0 || liveChannels.length > 0) && (
                  <span
                    className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#C8102E]"
                    aria-hidden="true"
                  />
                )}
              </button>

              <a
                href={ANDROID_ZIP_URL}
                download={ANDROID_ZIP_FILENAME}
                className={`hidden md:inline-flex items-center gap-1.5 ml-1 px-2.5 py-1.5 text-xs font-semibold rounded-[4px] border whitespace-nowrap ${
                  dark
                    ? 'border-[#23384F] text-slate-200 hover:border-[#C8102E]'
                    : 'border-neutral-300 text-neutral-800 hover:bg-neutral-50'
                }`}
              >
                <Download className="w-3.5 h-3.5 text-[#C8102E]" />
                <span>Android .zip</span>
              </a>

              <button
                type="button"
                onClick={onOpenAdmin}
                className={`hidden sm:inline-flex items-center gap-1.5 ml-0.5 px-2.5 py-1.5 text-xs font-semibold rounded-[4px] border whitespace-nowrap ${
                  dark
                    ? 'border-[#23384F] text-slate-200 hover:border-[#C8102E]'
                    : 'border-neutral-300 text-neutral-800 hover:bg-neutral-50'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#C8102E]" />
                <span>Admin Desk</span>
              </button>
            </div>
          )}
        </div>

        {/* Category strip + Swipe/Feed toggle (Home only) */}
        {activeTab === 'home' && (
          <div className={`border-t ${dark ? 'border-[#23384F]' : 'border-neutral-200'}`}>
            <div className="h-11 max-w-[1120px] mx-auto flex items-center">
              <div className="flex-1 h-full flex items-center gap-4 overflow-x-auto scrollbar-none px-3 sm:px-4">
                {categories.map((cat) => {
                  const active = cat.id === selectedCategoryId;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className={`relative h-full inline-flex items-center text-[13px] whitespace-nowrap shrink-0 font-telugu transition-colors ${
                        active
                          ? 'text-[#C8102E] font-bold'
                          : dark
                            ? 'text-slate-400 hover:text-slate-100 font-medium'
                            : 'text-neutral-600 hover:text-neutral-950 font-medium'
                      }`}
                    >
                      {cat.nameTe}
                      {active && (
                        <span
                          className="absolute bottom-0 inset-x-0 h-[2.5px] bg-[#C8102E]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div
                className={`w-px h-5 shrink-0 ${dark ? 'bg-[#23384F]' : 'bg-neutral-200'}`}
                aria-hidden="true"
              />

              <div className="px-2 sm:px-3 shrink-0">
                <ReadingModeSwitcher
                  dark={dark}
                  mode={prefs.readingMode}
                  onChange={(mode) => updatePrefs({ readingMode: mode })}
                />
              </div>
            </div>
          </div>
        )}

        {/* Development sample notice */}
        {isDevSampleData && !sampleDismissed && (
          <div className="bg-[#0D1B2A] text-white border-t border-[#23384F]">
            <div className="max-w-[1120px] mx-auto px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-1.5 py-0.5 text-[10px] font-extrabold bg-[#D4A017] text-[#111315] rounded-[3px] shrink-0">
                  DEV SAMPLE
                </span>
                <span className="text-[11px] text-white/85 truncate font-telugu">
                  Firestore‌లో ప్రచురించిన వార్తలు లేవు — ప్రివ్యూ నమూనా కథనాలు చూపుతున్నాము.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="text-[11px] font-semibold text-[#D4A017] hover:underline whitespace-nowrap"
                >
                  Publish in Admin
                </button>
                <button
                  type="button"
                  onClick={() => setSampleDismissed(true)}
                  aria-label="Hide sample stories"
                  className="text-white/60 hover:text-white p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Main viewport */}
      <main className="flex-1 min-h-0 overflow-hidden">
        {activeTab === 'home' &&
          (isLoading ? (
            prefs.readingMode === 'swipe' ? (
              <SwipeSkeleton dark={dark} />
            ) : (
              <FeedSkeleton dark={dark} />
            )
          ) : errorMessage && visibleArticles.length === 0 ? (
            <EmptyHomeState
              dark={dark}
              title="వార్తలను లోడ్ చేయలేకపోయాము"
              subtitle={errorMessage}
              primaryLabel="మళ్లీ ప్రయత్నించండి"
              onPrimary={() => void loadFeed('initial')}
              secondaryLabel="DEV SAMPLE చూడండి"
              onSecondary={handleShowDevSample}
            />
          ) : filteredArticles.length === 0 ? (
            <EmptyHomeState
              dark={dark}
              title={
                selectedCategoryId !== 'latest' || searchQuery.trim()
                  ? 'ఈ ఎంపికలో వార్తలు లేవు'
                  : 'ప్రస్తుతం ప్రచురించిన వార్తలు లేవు'
              }
              subtitle={
                selectedCategoryId !== 'latest' || searchQuery.trim()
                  ? 'మరో విభాగాన్ని ఎంచుకోండి లేదా శోధన పదాన్ని మార్చండి.'
                  : 'అడ్మిన్ డెస్క్‌లో మొదటి వార్తను ప్రచురించండి లేదా ప్రివ్యూ కోసం నమూనా వార్తలను చూడండి.'
              }
              primaryLabel={
                selectedCategoryId !== 'latest' || searchQuery.trim()
                  ? 'అన్ని వార్తలు చూడు'
                  : 'Admin Desk తెరవండి'
              }
              onPrimary={() => {
                if (selectedCategoryId !== 'latest' || searchQuery.trim()) {
                  setSelectedCategoryId('latest');
                  setSearchQuery('');
                  setSearchOpen(false);
                } else {
                  onOpenAdmin();
                }
              }}
              secondaryLabel={
                selectedCategoryId === 'latest' && !searchQuery.trim()
                  ? 'DEV SAMPLE చూడండి'
                  : undefined
              }
              onSecondary={
                selectedCategoryId === 'latest' && !searchQuery.trim()
                  ? handleShowDevSample
                  : undefined
              }
            />
          ) : prefs.readingMode === 'swipe' ? (
            <SwipeModeView
              articles={filteredArticles}
              resetKey={`${selectedCategoryId}|${searchQuery}`}
              dark={dark}
              fontSize={prefs.fontSize}
              respectArticleFont={respectArticleFont}
              likedIds={likedIds}
              bookmarkedIds={bookmarkedIds}
              reportedIds={reportedIds}
              speakingArticleId={speakingArticleId}
              onReadFull={setSelectedArticle}
              onToggleLike={handleToggleLike}
              onToggleBookmark={handleToggleBookmark}
              onShare={(a) => void handleShare(a)}
              onToggleAudio={handleToggleAudio}
              onReport={setReportingArticle}
              onNearEnd={handleNearEnd}
            />
          ) : (
            <FeedModeView
              articles={filteredArticles}
              breakingArticles={breakingArticles}
              selectedCategoryId={selectedCategoryId}
              selectedCategoryLabel={selectedCategoryLabel}
              searchQuery={searchQuery}
              dark={dark}
              respectArticleFont={respectArticleFont}
              isRefreshing={isRefreshing}
              isLoadingMore={isLoadingMore}
              hasMore={hasMore}
              bookmarkedIds={bookmarkedIds}
              onRefresh={() => void loadFeed('refresh')}
              onLoadMore={() => void loadFeed('more')}
              onOpenArticle={setSelectedArticle}
              onToggleBookmark={handleToggleBookmark}
              onShare={(a) => void handleShare(a)}
            />
          ))}

        {activeTab === 'local' && (
          <LocalNewsTab
            articles={visibleArticles}
            location={prefs.location}
            dark={dark}
            respectArticleFont={respectArticleFont}
            bookmarkedIds={bookmarkedIds}
            onChangeLocation={() => setLocationPickerOpen(true)}
            onOpenArticle={setSelectedArticle}
            onToggleBookmark={(id) => void handleToggleBookmark(id)}
            onShare={(a) => void handleShare(a)}
            onOpenAdmin={onOpenAdmin}
          />
        )}

        {activeTab === 'videos' && (
          <VideosLiveTab
            videos={videos}
            isVideosLoading={isVideosLoading}
            isVideosDevSample={isVideosDevSample}
            liveChannels={liveChannels}
            isLiveLoading={isLiveLoading}
            subTab={videosSubTab}
            dark={dark}
            onChangeSubTab={setVideosSubTab}
            onRefresh={() => void loadMedia()}
            onShareText={(title, text) => void handleShareText(title, text)}
            onOpenAdmin={onOpenAdmin}
          />
        )}

        {activeTab === 'categories' && (
          <CategoriesTab
            categories={categories}
            selectedCategoryId={selectedCategoryId}
            dark={dark}
            onSelectCategory={handleSelectCategory}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileTab
            prefs={prefs}
            savedBookmarks={savedBookmarks}
            bookmarksSyncing={bookmarksSyncing}
            userDisplayName={profile?.displayName || user?.displayName || 'పాఠకుడు'}
            userEmail={profile?.email || user?.email || ''}
            userPhotoUrl={profile?.avatarUrl || user?.photoURL || ''}
            userRole={role}
            isSignedIn={Boolean(user)}
            signingIn={signingIn}
            authError={authError}
            dark={dark}
            onSignInGoogle={signInWithGoogle}
            onSignOut={async () => {
              await signOutUser();
              notify('info', 'సైన్ అవుట్ పూర్తయింది.');
            }}
            onChangeLocation={() => setLocationPickerOpen(true)}
            onToggleDark={() => updatePrefs({ darkTheme: !prefs.darkTheme })}
            onSetReadingMode={(mode) => updatePrefs({ readingMode: mode })}
            onSetFontSize={(fontSize) => updatePrefs({ fontSize })}
            onSetFontFamily={(fontFamily) => updatePrefs({ fontFamily })}
            onToggleNotification={handleToggleNotification}
            onOpenBookmark={(newsId) => void handleOpenBookmark(newsId)}
            onRemoveBookmark={(newsId) => void handleToggleBookmark(newsId)}
            onOpenAdmin={onOpenAdmin}
            onReplaySplash={() => replayIntro()}
            onReplayOnboarding={() => setReplayingOnboarding(true)}
          />
        )}
      </main>

      {/* Bottom 5-tab Telugu navigation */}
      <nav
        aria-label="Primary navigation"
        className={`shrink-0 border-t z-20 ${
          dark ? 'bg-[#0D1B2A] border-[#23384F]' : 'bg-white border-neutral-200'
        }`}
      >
        <div className="max-w-[560px] mx-auto grid grid-cols-5 h-15">
          {BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  active
                    ? 'text-[#C8102E]'
                    : dark
                      ? 'text-slate-400 hover:text-slate-100'
                      : 'text-neutral-600 hover:text-neutral-950'
                }`}
              >
                <span
                  className={`relative px-3 py-0.5 rounded-[4px] ${
                    active ? (dark ? 'bg-[#3A1219]' : 'bg-[#FDECEF]') : ''
                  }`}
                >
                  <Icon className="w-[19px] h-[19px]" />
                  {tab.id === 'videos' && liveChannels.length > 0 && (
                    <span
                      className="absolute top-0.5 right-2 w-2 h-2 rounded-full bg-[#C8102E]"
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span
                  className={`text-[10px] leading-tight truncate max-w-full font-telugu ${
                    active ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {tab.labelTe}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Slide-out navigation drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            className={`relative z-10 w-[300px] max-w-[84vw] h-full flex flex-col ${
              dark ? 'bg-[#0D1B2A] text-slate-100' : 'bg-white text-[#111315]'
            }`}
          >
            <div className="bg-[#0D1B2A] text-white px-4 py-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <BrandLogoImg className="w-11 h-11 ring-1 ring-[#D4A017]/60" />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold tracking-[0.08em]">AADHYA NEWS</p>
                  <p className="text-[11px] text-white/75 font-telugu truncate">
                    ఆధ్య న్యూస్ · నిజం నిక్కచ్చిగా
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="p-1.5 text-white/75 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="h-[2.5px] bg-[#C8102E]" aria-hidden="true" />

            <div
              className={`px-4 py-3 border-b space-y-3 ${
                dark ? 'border-[#23384F]' : 'border-neutral-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold font-telugu">
                  {dark ? (
                    <Moon className="w-4 h-4 text-[#C8102E]" />
                  ) : (
                    <Sun className="w-4 h-4 text-[#C8102E]" />
                  )}
                  డార్క్ మోడ్
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={dark}
                  onClick={() => updatePrefs({ darkTheme: !prefs.darkTheme })}
                  className={`w-10 h-5 rounded-[4px] p-0.5 flex items-center ${
                    dark ? 'bg-[#C8102E] justify-end' : 'bg-neutral-300 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-[2px] bg-white block" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setLocationPickerOpen(true);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[4px] border text-left text-xs font-telugu ${
                  dark
                    ? 'bg-[#132436] border-[#23384F] text-slate-200'
                    : 'bg-neutral-50 border-neutral-200 text-neutral-800'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0 font-semibold">
                  <MapPin className="w-3.5 h-3.5 text-[#C8102E] shrink-0" />
                  <span className="truncate">{formatLocationLabel(prefs.location)}</span>
                </span>
                <span className="text-[11px] font-bold text-[#C8102E] shrink-0">మార్చు</span>
              </button>
              <div className="grid grid-cols-3 gap-1.5">
                {FONT_SIZE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePrefs({ fontSize: opt.id })}
                    className={`py-1.5 text-[11px] font-semibold rounded-[4px] border font-telugu ${
                      prefs.fontSize === opt.id
                        ? 'bg-[#C8102E] border-[#C8102E] text-white'
                        : dark
                          ? 'border-[#23384F] text-slate-300'
                          : 'border-neutral-200 text-neutral-700'
                    }`}
                  >
                    {opt.labelTe}
                  </button>
                ))}
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="reader-drawer-telugu-font"
                  className={`flex items-center gap-1.5 text-[11px] font-semibold font-telugu ${
                    dark ? 'text-slate-400' : 'text-neutral-600'
                  }`}
                >
                  <Type className="w-3.5 h-3.5 text-[#C8102E]" />
                  <span>తెలుగు అక్షరాల శైలి</span>
                </label>
                <select
                  id="reader-drawer-telugu-font"
                  value={prefs.fontFamily}
                  onChange={(e) => {
                    const val = e.target.value;
                    updatePrefs({
                      fontFamily:
                        val === 'auto' ? 'auto' : isValidTeluguFontId(val) ? val : 'auto',
                    });
                  }}
                  className={`w-full px-2.5 py-1.5 text-xs font-semibold rounded-[4px] border font-telugu focus:outline-none focus:border-[#C8102E] ${
                    dark
                      ? 'bg-[#132436] border-[#23384F] text-slate-100'
                      : 'bg-neutral-50 border-neutral-200 text-neutral-800'
                  }`}
                >
                  <option value="auto">ఆటో (వార్త / డిఫాల్ట్)</option>
                  {TELUGU_FONTS.map((font) => (
                    <option key={font.id} value={font.id}>
                      {font.labelEn} — {font.labelTe}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-neutral-200/60">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setActiveTab('videos');
                  setVideosSubTab('live');
                }}
                className={`w-full px-4 py-2.5 flex items-center justify-between text-left ${
                  dark ? 'bg-[#132436] hover:bg-[#1A3048]' : 'bg-[#FDECEF]/70 hover:bg-[#FDECEF]'
                }`}
              >
                <span className="flex items-center gap-2 text-[13.5px] font-bold text-[#C8102E] font-telugu">
                  {liveChannels.length > 0 ? (
                    <Radio className="w-4 h-4 animate-pulse" />
                  ) : (
                    <Tv className="w-4 h-4" />
                  )}
                  <span>ఆధ్య న్యూస్ లైవ్ టీవీ</span>
                </span>
                {liveChannels.length > 0 && (
                  <span className="px-1.5 py-0.5 text-[9.5px] font-extrabold bg-[#C8102E] text-white rounded-[2px]">
                    LIVE
                  </span>
                )}
              </button>
              {categories.map((cat) => {
                const active = cat.id === selectedCategoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`w-full px-4 py-2.5 flex items-center justify-between text-left ${
                      active
                        ? dark
                          ? 'bg-[#3A1219] text-[#FF8A9B]'
                          : 'bg-[#FDECEF] text-[#C8102E]'
                        : dark
                          ? 'hover:bg-[#132436]'
                          : 'hover:bg-neutral-50'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold font-telugu">
                        {cat.nameTe}
                      </span>
                      <span
                        className={`block text-[10.5px] ${
                          dark ? 'text-slate-400' : 'text-neutral-500'
                        }`}
                      >
                        {cat.nameEn}
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 shrink-0 opacity-60" />
                  </button>
                );
              })}
            </div>

            <div
              className={`p-3 border-t space-y-2 ${
                dark ? 'border-[#23384F]' : 'border-neutral-200'
              }`}
            >
              <a
                href={ANDROID_ZIP_URL}
                download={ANDROID_ZIP_FILENAME}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold bg-[#C8102E] text-white rounded-[4px]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Android Project (.zip)</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenAdmin();
                }}
                className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded-[4px] border ${
                  dark ? 'border-[#23384F] text-slate-200' : 'border-neutral-300 text-neutral-800'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#C8102E]" />
                <span>Open Admin Desk</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Full-screen article reader, report & notifications modals */}
      <ArticleReaderModal
        article={selectedArticle}
        dark={dark}
        fontSize={prefs.fontSize}
        fontFamily={prefs.fontFamily}
        isLiked={selectedArticle ? likedIds.has(selectedArticle.id) : false}
        isBookmarked={selectedArticle ? bookmarkedIds.has(selectedArticle.id) : false}
        isReported={selectedArticle ? reportedIds.has(selectedArticle.id) : false}
        isSpeaking={selectedArticle ? speakingArticleId === selectedArticle.id : false}
        onClose={() => {
          if (selectedArticle && speakingArticleId === selectedArticle.id) stopAudio();
          setSelectedArticle(null);
        }}
        onStepFont={handleStepFont}
        onSetFontFamily={(fontFamily) => updatePrefs({ fontFamily })}
        onToggleLike={() => selectedArticle && handleToggleLike(selectedArticle.id)}
        onToggleBookmark={() => selectedArticle && handleToggleBookmark(selectedArticle.id)}
        onShare={() => selectedArticle && void handleShare(selectedArticle)}
        onToggleAudio={() => selectedArticle && handleToggleAudio(selectedArticle)}
        onReport={() => selectedArticle && setReportingArticle(selectedArticle)}
      />

      <ReportModal
        article={reportingArticle}
        dark={dark}
        onClose={() => setReportingArticle(null)}
        onSubmit={handleSubmitReport}
      />

      <BreakingNotificationsModal
        open={notificationsOpen}
        dark={dark}
        breakingArticles={breakingArticles}
        liveChannels={liveChannels}
        prefs={prefs}
        onClose={() => setNotificationsOpen(false)}
        onOpenArticle={setSelectedArticle}
        onOpenLiveTv={() => {
          setActiveTab('videos');
          setVideosSubTab('live');
        }}
        onOpenSettings={() => setActiveTab('profile')}
      />

      <LocationPickerModal
        open={locationPickerOpen}
        directory={locationDir}
        loading={locationDirLoading}
        initialValue={prefs.location}
        dark={dark}
        language={prefs.language}
        onClose={() => setLocationPickerOpen(false)}
        onSave={(nextLoc) => {
          updatePrefs({ location: nextLoc });
          setLocationPickerOpen(false);
          notify('success', `ప్రాంతం అప్‌డేట్ చేయబడింది: ${formatLocationLabel(nextLoc)}`);
        }}
      />

      <OnboardingModal
        open={!introVisible && (!prefs.onboardingDone || replayingOnboarding)}
        dark={dark}
        directory={locationDir}
        directoryLoading={locationDirLoading}
        initialLanguage={prefs.language}
        initialLocation={prefs.location}
        initialNotifications={prefs.notifications}
        signedInEmail={user?.email || null}
        signingIn={signingIn}
        authError={authError}
        onSignInGoogle={signInWithGoogle}
        onComplete={({ language, location, notifications }) => {
          updatePrefs({
            language,
            location,
            notifications,
            onboardingDone: true,
          });
          setReplayingOnboarding(false);
        }}
      />
    </div>
  );
}

function ReadingModeSwitcher({
  dark,
  mode,
  onChange,
}: {
  dark: boolean;
  mode: ReadingMode;
  onChange: (mode: ReadingMode) => void;
}) {
  return (
    <div
      className={`inline-flex items-center p-0.5 rounded-[4px] border ${
        dark ? 'bg-[#132436] border-[#23384F]' : 'bg-neutral-100 border-neutral-200'
      }`}
    >
      <button
        type="button"
        onClick={() => onChange('swipe')}
        className={`inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-bold rounded-[3px] font-telugu transition-colors ${
          mode === 'swipe'
            ? 'bg-[#C8102E] text-white'
            : dark
              ? 'text-slate-400'
              : 'text-neutral-600'
        }`}
      >
        <Rows2 className="w-3 h-3" />
        <span>స్వైప్</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('feed')}
        className={`inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-bold rounded-[3px] font-telugu transition-colors ${
          mode === 'feed'
            ? 'bg-[#C8102E] text-white'
            : dark
              ? 'text-slate-400'
              : 'text-neutral-600'
        }`}
      >
        <LayoutList className="w-3 h-3" />
        <span>ఫీడ్</span>
      </button>
    </div>
  );
}

function EmptyHomeState({
  dark,
  title,
  subtitle,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
}: {
  dark: boolean;
  title: string;
  subtitle: string;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  return (
    <div className="h-full flex flex-col items-center justify-center px-8 text-center">
      <Newspaper
        className={`w-11 h-11 ${dark ? 'text-slate-500' : 'text-neutral-400'}`}
      />
      <h2 className="mt-3 text-base font-bold font-telugu">{title}</h2>
      <p
        className={`mt-1.5 text-sm max-w-md font-telugu ${
          dark ? 'text-slate-400' : 'text-neutral-600'
        }`}
      >
        {subtitle}
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={onPrimary}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#C8102E] text-white text-xs font-semibold rounded-[4px] font-telugu"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{primaryLabel}</span>
        </button>
        {secondaryLabel && onSecondary && (
          <button
            type="button"
            onClick={onSecondary}
            className={`px-4 py-2 text-xs font-semibold rounded-[4px] border font-telugu ${
              dark
                ? 'border-[#23384F] text-slate-200 hover:border-[#C8102E]'
                : 'border-neutral-300 text-neutral-800 bg-white hover:bg-neutral-50'
            }`}
          >
            {secondaryLabel}
          </button>
        )}
      </div>
    </div>
  );
}
