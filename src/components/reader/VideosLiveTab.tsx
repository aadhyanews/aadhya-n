import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Captions,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  Maximize2,
  Pause,
  Play,
  PlayCircle,
  Radio,
  RefreshCw,
  Share2,
  ShieldCheck,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BrandLogoImg, FallbackImage } from '../ui/Primitives';
import { HlsVideoPlayer } from './HlsVideoPlayer';
import {
  buildYouTubeWatchUrl,
  classifyVideoUrl,
  extractYouTubeId,
  formatCompactViews,
  streamTypeLabel,
  type ReaderLiveChannel,
  type ReaderVideoNews,
  type VideosSubTab,
} from './readerPhase3';

const ALL_CATEGORY = 'అన్నీ';

export function VideosLiveTab({
  videos,
  isVideosLoading,
  isVideosDevSample,
  liveChannels,
  isLiveLoading,
  subTab,
  dark,
  onChangeSubTab,
  onRefresh,
  onShareText,
  onOpenAdmin,
}: {
  videos: ReaderVideoNews[];
  isVideosLoading: boolean;
  isVideosDevSample: boolean;
  liveChannels: ReaderLiveChannel[];
  isLiveLoading: boolean;
  subTab: VideosSubTab;
  dark: boolean;
  onChangeSubTab: (next: VideosSubTab) => void;
  onRefresh: () => void;
  onShareText: (title: string, text: string) => void;
  onOpenAdmin: () => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState(ALL_CATEGORY);
  const [muted, setMuted] = useState(true);
  const [pausedByUser, setPausedByUser] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [fullscreenVideo, setFullscreenVideo] = useState<ReaderVideoNews | null>(null);

  const [selectedChannelId, setSelectedChannelId] = useState<string>('');
  const [liveMuted, setLiveMuted] = useState(true);
  const [livePlaying, setLivePlaying] = useState(true);
  const [liveFullscreen, setLiveFullscreen] = useState(false);

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const v of videos) {
      if (v.categoryName.trim()) unique.add(v.categoryName.trim());
    }
    return [ALL_CATEGORY, ...Array.from(unique)];
  }, [videos]);

  useEffect(() => {
    if (!categories.includes(selectedCategory)) {
      setSelectedCategory(ALL_CATEGORY);
    }
  }, [categories, selectedCategory]);

  const filteredVideos = useMemo(() => {
    if (selectedCategory === ALL_CATEGORY) return videos;
    return videos.filter((v) => v.categoryName.trim() === selectedCategory);
  }, [videos, selectedCategory]);

  useEffect(() => {
    setActiveIndex(0);
    setPausedByUser(false);
    scrollerRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [selectedCategory, videos.length]);

  useEffect(() => {
    if (subTab !== 'videos') return;
    const root = scrollerRef.current;
    if (!root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idxAttr = entry.target.getAttribute('data-reel-index');
            const parsed = idxAttr ? Number.parseInt(idxAttr, 10) : NaN;
            if (!Number.isNaN(parsed)) {
              setActiveIndex(parsed);
              setPausedByUser(false);
            }
          }
        }
      },
      { root, threshold: [0.6] }
    );

    for (const node of slideRefs.current) {
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, [subTab, filteredVideos]);

  const scrollToIndex = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(filteredVideos.length - 1, nextIndex));
      const target = slideRefs.current[clamped];
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [filteredVideos.length]
  );

  useEffect(() => {
    if (subTab !== 'videos' || fullscreenVideo) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      } else if (e.key.toLowerCase() === 'm') {
        setMuted((m) => !m);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [subTab, fullscreenVideo, activeIndex, scrollToIndex]);

  useEffect(() => {
    if (!fullscreenVideo && !liveFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFullscreenVideo(null);
        setLiveFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreenVideo, liveFullscreen]);

  const activeChannel = useMemo(() => {
    if (liveChannels.length === 0) return null;
    return liveChannels.find((c) => c.id === selectedChannelId) || liveChannels[0];
  }, [liveChannels, selectedChannelId]);

  const shareOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://aadhyanews.shop';

  const handleShareVideo = (video: ReaderVideoNews) => {
    const link = video.videoUrl || `${shareOrigin}/?tab=videos`;
    const body = `${video.title}\n\n${video.description ? `${video.description}\n\n` : ''}${link}\n— AADHYA NEWS`;
    onShareText(video.title, body);
  };

  const handleShareLive = (channel: ReaderLiveChannel) => {
    const link = `${shareOrigin}/?tab=live`;
    const body = `${channel.channelName} — LIVE\n${channel.tickerText ? `${channel.tickerText}\n` : ''}${link}\n— AADHYA NEWS`;
    onShareText(`${channel.channelName} LIVE`, body);
  };

  const hasLive = liveChannels.length > 0;

  return (
    <div
      className={`h-full w-full flex flex-col overflow-hidden ${
        subTab === 'videos'
          ? 'bg-[#09090B] text-white'
          : dark
            ? 'bg-[#07101A] text-slate-100'
            : 'bg-[#F5F5F3] text-[#111315]'
      }`}
    >
      {/* Sub-tab header bar */}
      <div
        className={`shrink-0 border-b ${
          subTab === 'videos'
            ? 'bg-[#0D1B2A] border-[#23384F] text-white'
            : dark
              ? 'bg-[#0D1B2A] border-[#23384F] text-slate-100'
              : 'bg-white border-neutral-200 text-[#111315]'
        }`}
      >
        <div className="max-w-[960px] mx-auto px-3 sm:px-4 h-12 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-0.5 rounded-[4px] border border-[#23384F]/60 bg-black/15">
            <button
              type="button"
              onClick={() => onChangeSubTab('videos')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-[3px] font-telugu transition-colors ${
                subTab === 'videos'
                  ? 'bg-[#C8102E] text-white'
                  : dark
                    ? 'text-slate-300 hover:text-white'
                    : 'text-neutral-700 hover:text-neutral-950'
              }`}
            >
              <PlayCircle className="w-3.5 h-3.5" />
              <span>షార్ట్ వీడియోలు</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeSubTab('live')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-[3px] font-telugu transition-colors ${
                subTab === 'live'
                  ? 'bg-[#C8102E] text-white'
                  : subTab === 'videos' || dark
                    ? 'text-slate-300 hover:text-white'
                    : 'text-neutral-700 hover:text-neutral-950'
              }`}
            >
              <Tv className="w-3.5 h-3.5" />
              <span>లైవ్ టీవీ</span>
              {hasLive && (
                <span className="inline-flex items-center gap-1 ml-0.5 px-1.5 py-0.5 text-[9.5px] font-extrabold tracking-wider bg-[#C8102E] text-white rounded-[2px]">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  LIVE
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isVideosLoading || isLiveLoading}
            aria-label="రిఫ్రెష్"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-[4px] border disabled:opacity-50 font-telugu ${
              subTab === 'videos' || dark
                ? 'border-[#23384F] text-slate-200 hover:border-[#C8102E]'
                : 'border-neutral-300 text-neutral-800 hover:bg-neutral-50'
            }`}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isVideosLoading || isLiveLoading ? 'animate-spin' : ''}`}
            />
            <span className="hidden sm:inline">రిఫ్రెష్</span>
          </button>
        </div>

        {/* Video category filter strip */}
        {subTab === 'videos' && categories.length > 1 && (
          <div className="border-t border-[#23384F]/80 bg-[#0A141F]">
            <div className="max-w-[960px] mx-auto px-3 sm:px-4 h-10 flex items-center gap-2 overflow-x-auto scrollbar-none">
              {categories.map((cat) => {
                const active = cat === selectedCategory;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-[3px] whitespace-nowrap shrink-0 font-telugu transition-colors border ${
                      active
                        ? 'bg-[#C8102E] border-[#C8102E] text-white'
                        : 'bg-transparent border-[#23384F] text-slate-300 hover:text-white hover:border-slate-500'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* SHORT VIDEOS VIEW */}
      {subTab === 'videos' && (
        <div className="relative flex-1 min-h-0 flex justify-center">
          {isVideosLoading && videos.length === 0 ? (
            <div className="h-full w-full max-w-[468px] bg-[#111318] flex flex-col items-center justify-center gap-3 p-6">
              <div className="w-12 h-12 rounded-[6px] bg-white/10 animate-pulse" />
              <p className="text-xs text-white/65 font-telugu">వీడియో వార్తలు లోడ్ అవుతున్నాయి...</p>
            </div>
          ) : filteredVideos.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center px-6 text-center max-w-md gap-3">
              <div className="w-14 h-14 rounded-[6px] bg-[#132436] border border-[#23384F] flex items-center justify-center">
                <PlayCircle className="w-7 h-7 text-[#C8102E]" />
              </div>
              <h2 className="text-lg font-bold font-telugu">
                {selectedCategory !== ALL_CATEGORY
                  ? 'ఈ విభాగంలో వీడియోలు లేవు'
                  : 'ప్రస్తుతం ప్రచురించిన వీడియో వార్తలు లేవు'}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed font-telugu">
                Admin Desk లోని Video News విభాగంలో YouTube, MP4 లేదా HLS (.m3u8) వీడియోలను ప్రచురించండి.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {selectedCategory !== ALL_CATEGORY ? (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(ALL_CATEGORY)}
                    className="px-4 py-2 text-xs font-semibold bg-[#C8102E] text-white rounded-[4px] font-telugu"
                  >
                    అన్ని వీడియోలు చూడు
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#C8102E] text-white rounded-[4px]"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Open Admin Desk</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onRefresh}
                  className="px-3.5 py-2 text-xs font-semibold border border-[#23384F] text-slate-200 rounded-[4px] font-telugu"
                >
                  మళ్లీ ప్రయత్నించండి
                </button>
              </div>
            </div>
          ) : (
            <>
              <div
                ref={scrollerRef}
                className="h-full w-full max-w-[468px] overflow-y-auto snap-y snap-mandatory scrollbar-none bg-black sm:border-x sm:border-[#23384F]/60"
              >
                {filteredVideos.map((video, idx) => {
                  const isActive = idx === activeIndex && !fullscreenVideo;
                  const kind = video.videoUrl ? classifyVideoUrl(video.videoUrl) : 'direct';
                  const isYouTube = kind === 'youtube';
                  const ytId = isYouTube ? extractYouTubeId(video.videoUrl) : null;
                  const isPlaying = isActive && !pausedByUser;

                  return (
                    <div
                      key={video.id}
                      ref={(el) => {
                        slideRefs.current[idx] = el;
                      }}
                      data-reel-index={idx}
                      className="relative h-full w-full snap-start snap-always bg-black overflow-hidden"
                    >
                      {video.isPreviewOnly || !video.videoUrl ? (
                        <div className="relative w-full h-full">
                          <FallbackImage
                            src={video.thumbnailUrl}
                            alt={video.title}
                            className="w-full h-full object-cover opacity-80"
                            fallbackClassName="w-full h-full object-contain p-16 bg-black opacity-60"
                          />
                          <div className="absolute inset-0 flex items-center justify-center p-6">
                            <div className="bg-[#0D1B2A]/90 border border-[#D4A017]/50 rounded-[6px] p-4 max-w-xs text-center space-y-2">
                              <span className="inline-block px-2 py-0.5 text-[10px] font-extrabold bg-[#D4A017] text-[#111315] rounded-[2px]">
                                DEV SAMPLE
                              </span>
                              <p className="text-xs text-white/90 font-telugu leading-relaxed">
                                నమూనా ప్రివ్యూ కార్డ్ — లైవ్ వీడియో ప్లేబ్యాక్ కోసం Admin Desk › Video News లో YouTube, MP4 లేదా HLS లింక్ జోడించండి.
                              </p>
                              <button
                                type="button"
                                onClick={onOpenAdmin}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold bg-[#C8102E] text-white rounded-[4px]"
                              >
                                <ShieldCheck className="w-3 h-3" />
                                <span>Add in Admin Desk</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <>
                          <HlsVideoPlayer
                            url={video.videoUrl}
                            title={video.title}
                            poster={video.thumbnailUrl}
                            active={isActive}
                            muted={muted}
                            playing={isPlaying}
                            loop
                            fit={isYouTube ? 'contain' : 'cover'}
                            className="w-full h-full"
                          />
                          {!isYouTube && (
                            <button
                              type="button"
                              aria-label={isPlaying ? 'Pause video' : 'Play video'}
                              onClick={() => setPausedByUser((p) => !p)}
                              className="absolute inset-0 z-10 flex items-center justify-center bg-transparent focus:outline-none"
                            >
                              {pausedByUser && isActive && (
                                <span className="w-14 h-14 rounded-full bg-black/60 border border-white/25 flex items-center justify-center text-white">
                                  <Play className="w-6 h-6 ml-0.5 fill-current" />
                                </span>
                              )}
                            </button>
                          )}
                        </>
                      )}

                      {/* Top metadata bar */}
                      <div className="pointer-events-none absolute top-0 inset-x-0 z-20 p-3 flex items-center justify-between gap-2 bg-gradient-to-b from-black/75 to-transparent">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {isVideosDevSample && video.isPreviewOnly && (
                            <span className="px-1.5 py-0.5 text-[9.5px] font-extrabold bg-[#D4A017] text-[#111315] rounded-[2px]">
                              DEV SAMPLE
                            </span>
                          )}
                          {video.isFeatured && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#C8102E] text-white rounded-[2px] font-telugu">
                              ప్రత్యేకం
                            </span>
                          )}
                          <span className="px-2 py-0.5 text-[10.5px] font-semibold bg-[#0D1B2A]/85 border border-white/15 text-white rounded-[2px] font-telugu">
                            {video.categoryName}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-white/85 tabular-nums">
                          {video.duration && (
                            <span className="px-1.5 py-0.5 bg-black/65 rounded-[2px]">
                              {video.duration}
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 bg-black/65 rounded-[2px]">
                            {idx + 1} / {filteredVideos.length}
                          </span>
                        </div>
                      </div>

                      {/* Right vertical action rail */}
                      <div className="absolute right-3 bottom-28 z-20 flex flex-col items-center gap-2.5">
                        {!isYouTube && !video.isPreviewOnly && video.videoUrl && (
                          <button
                            type="button"
                            onClick={() => setPausedByUser((p) => !p)}
                            aria-label={isPlaying ? 'పాజ్' : 'ప్లే'}
                            className="w-10 h-10 rounded-[6px] bg-black/60 border border-white/20 text-white flex items-center justify-center hover:bg-black/80"
                          >
                            {isPlaying ? (
                              <Pause className="w-4 h-4" />
                            ) : (
                              <Play className="w-4 h-4 ml-0.5 fill-current" />
                            )}
                          </button>
                        )}
                        {!video.isPreviewOnly && video.videoUrl && (
                          <button
                            type="button"
                            onClick={() => setMuted((m) => !m)}
                            aria-label={muted ? 'శబ్దం ఆన్' : 'మ్యూట్'}
                            className="w-10 h-10 rounded-[6px] bg-black/60 border border-white/20 text-white flex items-center justify-center hover:bg-black/80"
                          >
                            {muted ? (
                              <VolumeX className="w-4 h-4" />
                            ) : (
                              <Volume2 className="w-4 h-4" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowCaptions((c) => !c)}
                          aria-label="వివరణ చూపు/దాచు"
                          className={`w-10 h-10 rounded-[6px] border flex items-center justify-center ${
                            showCaptions
                              ? 'bg-[#C8102E]/90 border-[#C8102E] text-white'
                              : 'bg-black/60 border-white/20 text-white'
                          }`}
                        >
                          <Captions className="w-4 h-4" />
                        </button>
                        {!video.isPreviewOnly && video.videoUrl && (
                          <button
                            type="button"
                            onClick={() => setFullscreenVideo(video)}
                            aria-label="ఫుల్ స్క్రీన్"
                            className="w-10 h-10 rounded-[6px] bg-black/60 border border-white/20 text-white flex items-center justify-center hover:bg-black/80"
                          >
                            <Maximize2 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleShareVideo(video)}
                          aria-label="షేర్"
                          className="w-10 h-10 rounded-[6px] bg-black/60 border border-white/20 text-white flex items-center justify-center hover:bg-black/80"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        {ytId && (
                          <a
                            href={buildYouTubeWatchUrl(ytId)}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open on YouTube"
                            className="w-10 h-10 rounded-[6px] bg-black/60 border border-white/20 text-white flex items-center justify-center hover:bg-[#C8102E]"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                      </div>

                      {/* Bottom editorial caption overlay */}
                      <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 p-4 pr-16 pt-16 bg-gradient-to-t from-black/95 via-black/70 to-transparent space-y-1.5">
                        <h3 className="text-[16px] font-bold leading-[1.4] text-white font-telugu line-clamp-2">
                          {video.title}
                        </h3>
                        {showCaptions && video.description && (
                          <p className="text-[12.5px] leading-[1.55] text-white/85 font-telugu line-clamp-2">
                            {video.description}
                          </p>
                        )}
                        <div className="flex items-center gap-2 text-[11px] text-white/70 font-telugu pt-0.5 flex-wrap">
                          <span className="font-semibold text-white/90">{video.reporterName}</span>
                          <span>·</span>
                          <span>{video.publishedLabel}</span>
                          {video.viewsCount > 0 && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Eye className="w-3 h-3" />
                                {formatCompactViews(video.viewsCount)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop stepper buttons */}
              {filteredVideos.length > 1 && (
                <div className="hidden md:flex flex-col gap-2 absolute right-6 top-1/2 -translate-y-1/2 z-20">
                  <button
                    type="button"
                    disabled={activeIndex === 0}
                    onClick={() => scrollToIndex(activeIndex - 1)}
                    aria-label="Previous video"
                    className="w-10 h-10 rounded-[6px] bg-[#0D1B2A] border border-[#23384F] text-white flex items-center justify-center hover:border-[#C8102E] disabled:opacity-35"
                  >
                    <ChevronUp className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    disabled={activeIndex >= filteredVideos.length - 1}
                    onClick={() => scrollToIndex(activeIndex + 1)}
                    aria-label="Next video"
                    className="w-10 h-10 rounded-[6px] bg-[#0D1B2A] border border-[#23384F] text-white flex items-center justify-center hover:border-[#C8102E] disabled:opacity-35"
                  >
                    <ChevronDown className="w-5 h-5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* LIVE TV VIEW */}
      {subTab === 'live' && (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="max-w-[960px] mx-auto px-4 py-4 space-y-4 pb-10">
            {isLiveLoading && liveChannels.length === 0 ? (
              <div className="w-full aspect-video rounded-lg bg-[#0D1B2A] border border-[#23384F] flex flex-col items-center justify-center gap-2 text-white">
                <Radio className="w-7 h-7 text-[#C8102E] animate-pulse" />
                <p className="text-xs text-white/75 font-telugu">లైవ్ టీవీ స్ట్రీమ్ తనిఖీ చేస్తోంది...</p>
              </div>
            ) : !activeChannel ? (
              <section className="bg-[#0D1B2A] text-white rounded-lg border border-[#23384F] p-8 flex flex-col items-center text-center gap-3.5">
                <BrandLogoImg className="w-16 h-16 ring-1 ring-[#D4A017]/60" />
                <span className="px-2 py-0.5 text-[10px] font-extrabold tracking-widest bg-white/10 text-white/80 rounded-[3px] uppercase">
                  OFF AIR
                </span>
                <h2 className="text-xl font-bold font-telugu">
                  ప్రస్తుతం లైవ్ ప్రసారం ఆఫ్‌లైన్‌లో ఉంది
                </h2>
                <p className="text-xs text-white/75 max-w-md leading-relaxed font-telugu">
                  ఆధ్య న్యూస్ ఎడిటోరియల్ డెస్క్ లైవ్ ఛానెల్‌ను ప్రారంభించిన వెంటనే ఇక్కడ ప్రత్యక్ష ప్రసారం కనిపిస్తుంది. అడ్మిన్‌లు Admin Desk › Live TV ద్వారా HLS (.m3u8) లేదా YouTube Live స్ట్రీమ్‌ను ఆన్ చేయవచ్చు.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onRefresh}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#C8102E] hover:bg-[#9E0B23] text-white rounded-[4px] font-telugu"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>మళ్లీ తనిఖీ చేయండి</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeSubTab('videos')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-white/25 text-white rounded-[4px] font-telugu"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>షార్ట్ వీడియోలు చూడండి</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#D4A017]/50 text-[#D4A017] rounded-[4px]"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Manage in Admin Desk</span>
                  </button>
                </div>
              </section>
            ) : (
              <>
                <div className="rounded-lg overflow-hidden border border-[#23384F] bg-black">
                  <div className="relative w-full aspect-video">
                    <HlsVideoPlayer
                      url={activeChannel.streamUrl}
                      title={activeChannel.channelName}
                      poster={activeChannel.thumbnailUrl}
                      streamType={activeChannel.streamType}
                      active={!liveFullscreen}
                      muted={liveMuted}
                      playing={livePlaying}
                      controls={classifyVideoUrl(activeChannel.streamUrl, activeChannel.streamType) !== 'youtube'}
                      isLive
                      fit="contain"
                      className="w-full h-full"
                      onPlayStateChange={setLivePlaying}
                    />
                    <div className="pointer-events-none absolute top-3 left-3 z-20 flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[10.5px] font-extrabold tracking-wider bg-[#C8102E] text-white rounded-[3px]">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        LIVE
                      </span>
                      <span className="px-2 py-0.5 text-[11px] font-semibold bg-black/70 text-white rounded-[3px] font-telugu">
                        {activeChannel.channelName}
                      </span>
                    </div>
                    <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setLiveMuted((m) => !m)}
                        aria-label={liveMuted ? 'శబ్దం ఆన్' : 'మ్యూట్'}
                        className="p-2 rounded-[4px] bg-black/70 border border-white/20 text-white hover:bg-black/90"
                      >
                        {liveMuted ? (
                          <VolumeX className="w-4 h-4" />
                        ) : (
                          <Volume2 className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setLiveFullscreen(true)}
                        aria-label="ఫుల్ స్క్రీన్"
                        className="p-2 rounded-[4px] bg-black/70 border border-white/20 text-white hover:bg-black/90"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {activeChannel.tickerText && (
                    <div className="bg-[#0D1B2A] text-white border-t border-[#23384F] flex items-stretch">
                      <span className="px-3 py-2 bg-[#C8102E] text-[10.5px] font-extrabold tracking-wider uppercase shrink-0 flex items-center">
                        LIVE TICKER
                      </span>
                      <p className="px-3 py-2 text-xs sm:text-[13px] font-semibold font-telugu leading-snug">
                        {activeChannel.tickerText}
                      </p>
                    </div>
                  )}
                </div>

                {/* Channel actions */}
                <div
                  className={`rounded-lg border p-4 flex flex-wrap items-center justify-between gap-3 ${
                    dark ? 'bg-[#0D1B2A] border-[#23384F]' : 'bg-white border-neutral-200'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base sm:text-lg font-bold font-telugu">
                        {activeChannel.channelName}
                      </h2>
                      <span
                        className={`px-2 py-0.5 text-[10.5px] font-bold rounded-[3px] ${
                          dark ? 'bg-[#132436] text-slate-300' : 'bg-neutral-100 text-neutral-700'
                        }`}
                      >
                        {streamTypeLabel(activeChannel.streamType)}
                      </span>
                    </div>
                    <p
                      className={`text-xs mt-0.5 font-telugu ${
                        dark ? 'text-slate-400' : 'text-neutral-500'
                      }`}
                    >
                      ఆధ్య న్యూస్ ప్రత్యక్ష వార్తా ప్రసారం · aadhyanews.shop
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleShareLive(activeChannel)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#C8102E] hover:bg-[#9E0B23] text-white rounded-[4px] font-telugu"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>షేర్ చేయండి</span>
                    </button>
                    {extractYouTubeId(activeChannel.streamUrl) && (
                      <a
                        href={buildYouTubeWatchUrl(extractYouTubeId(activeChannel.streamUrl)!)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[4px] border ${
                          dark
                            ? 'border-[#23384F] text-slate-200 hover:border-[#C8102E]'
                            : 'border-neutral-300 text-neutral-800 hover:bg-neutral-50'
                        }`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>YouTubeలో తెరవండి</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Channel switcher */}
                {liveChannels.length > 1 && (
                  <section className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#C8102E] font-telugu">
                      ఇతర లైవ్ ఛానెళ్లు ({liveChannels.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {liveChannels.map((ch) => {
                        const selected = ch.id === activeChannel.id;
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => {
                              setSelectedChannelId(ch.id);
                              setLivePlaying(true);
                            }}
                            className={`p-3 rounded-[6px] border flex items-center justify-between gap-3 text-left transition-colors ${
                              selected
                                ? dark
                                  ? 'bg-[#3A1219] border-[#C8102E]'
                                  : 'bg-[#FDECEF] border-[#C8102E]'
                                : dark
                                  ? 'bg-[#0D1B2A] border-[#23384F] hover:border-[#3A5675]'
                                  : 'bg-white border-neutral-200 hover:border-neutral-300'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-bold truncate font-telugu">
                                {ch.channelName}
                              </p>
                              <p
                                className={`text-[11px] truncate ${
                                  dark ? 'text-slate-400' : 'text-neutral-500'
                                }`}
                              >
                                {streamTypeLabel(ch.streamType)}
                                {ch.isPrimary ? ' · Primary' : ''}
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-extrabold bg-[#C8102E] text-white rounded-[2px] shrink-0">
                              LIVE
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Broadcast info (no fabricated show schedules) */}
                <section
                  className={`rounded-lg border p-4 space-y-1.5 ${
                    dark ? 'bg-[#0D1B2A] border-[#23384F]' : 'bg-white border-neutral-200'
                  }`}
                >
                  <h3 className="text-xs font-bold text-[#C8102E] font-telugu">
                    ప్రసార వివరాలు & షెడ్యూల్
                  </h3>
                  <p
                    className={`text-xs leading-relaxed font-telugu ${
                      dark ? 'text-slate-300' : 'text-neutral-600'
                    }`}
                  >
                    ఈ లైవ్ ప్రసారాన్ని ఆధ్య న్యూస్ Admin Desk › Live TV ద్వారా నేరుగా నియంత్రిస్తారు. ప్రత్యేక కార్యక్రమాల సమయాలు మరియు బ్రేకింగ్ బులెటిన్‌లు ఎడిటోరియల్ డెస్క్ ద్వారా లైవ్ టిక్కర్ మరియు నోటిఫికేషన్లలో ప్రకటించబడతాయి.
                  </p>
                </section>
              </>
            )}
          </div>
        </div>
      )}

      {/* Fullscreen modal for short video */}
      {fullscreenVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={fullscreenVideo.title}
          className="fixed inset-0 z-[70] bg-black flex flex-col"
        >
          <div className="h-12 px-3 flex items-center justify-between gap-2 bg-black/90 border-b border-white/10 text-white shrink-0">
            <p className="text-xs font-bold truncate font-telugu">{fullscreenVideo.title}</p>
            <button
              type="button"
              onClick={() => setFullscreenVideo(null)}
              aria-label="మూసివేయి"
              className="p-2 rounded-[4px] hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 min-h-0">
            <HlsVideoPlayer
              url={fullscreenVideo.videoUrl}
              title={fullscreenVideo.title}
              poster={fullscreenVideo.thumbnailUrl}
              active
              muted={muted}
              playing
              controls={classifyVideoUrl(fullscreenVideo.videoUrl) !== 'youtube'}
              fit="contain"
              className="w-full h-full"
            />
          </div>
        </div>
      )}

      {/* Fullscreen modal for Live TV */}
      {liveFullscreen && activeChannel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeChannel.channelName}
          className="fixed inset-0 z-[70] bg-black flex flex-col"
        >
          <div className="h-12 px-3 flex items-center justify-between gap-2 bg-black/90 border-b border-white/10 text-white shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-1.5 py-0.5 text-[10px] font-extrabold bg-[#C8102E] text-white rounded-[2px]">
                LIVE
              </span>
              <p className="text-xs font-bold truncate font-telugu">{activeChannel.channelName}</p>
            </div>
            <button
              type="button"
              onClick={() => setLiveFullscreen(false)}
              aria-label="మూసివేయి"
              className="p-2 rounded-[4px] hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 min-h-0">
            <HlsVideoPlayer
              url={activeChannel.streamUrl}
              title={activeChannel.channelName}
              poster={activeChannel.thumbnailUrl}
              streamType={activeChannel.streamType}
              active
              muted={liveMuted}
              playing
              controls={classifyVideoUrl(activeChannel.streamUrl, activeChannel.streamType) !== 'youtube'}
              isLive
              fit="contain"
              className="w-full h-full"
            />
          </div>
        </div>
      )}
    </div>
  );
}
