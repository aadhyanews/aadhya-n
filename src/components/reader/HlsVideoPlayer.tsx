import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import { AlertCircle, ExternalLink, RefreshCw } from 'lucide-react';
import { FallbackImage } from '../ui/Primitives';
import {
  buildYouTubeEmbedUrl,
  buildYouTubeWatchUrl,
  classifyVideoUrl,
  extractYouTubeId,
} from './readerPhase3';

export interface HlsVideoPlayerProps {
  url: string;
  title: string;
  poster?: string;
  streamType?: string;
  active?: boolean;
  muted?: boolean;
  playing?: boolean;
  loop?: boolean;
  controls?: boolean;
  isLive?: boolean;
  fit?: 'cover' | 'contain';
  className?: string;
  onPlayStateChange?: (playing: boolean) => void;
  onError?: (message: string) => void;
}

export function HlsVideoPlayer({
  url,
  title,
  poster,
  streamType,
  active = true,
  muted = true,
  playing = true,
  loop = false,
  controls = false,
  isLive = false,
  fit = 'contain',
  className = '',
  onPlayStateChange,
  onError,
}: HlsVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const kind = useMemo(() => classifyVideoUrl(url, streamType), [url, streamType]);
  const youtubeId = useMemo(() => (kind === 'youtube' ? extractYouTubeId(url) : null), [kind, url]);

  useEffect(() => {
    setErrorText(null);
  }, [url, retryKey]);

  // Attach HLS.js or direct media source to <video>
  useEffect(() => {
    if (kind === 'youtube' || !url) return;
    const video = videoRef.current;
    if (!video) return;

    let hlsInstance: Hls | null = null;
    let cancelled = false;

    const reportError = (msg: string) => {
      if (cancelled) return;
      setErrorText(msg);
      onError?.(msg);
    };

    if (kind === 'hls') {
      if (Hls.isSupported()) {
        hlsInstance = new Hls({
          enableWorker: true,
          lowLatencyMode: isLive,
          backBufferLength: isLive ? 15 : 30,
        });
        hlsInstance.loadSource(url);
        hlsInstance.attachMedia(video);
        hlsInstance.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hlsInstance?.startLoad();
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hlsInstance?.recoverMediaError();
          } else {
            reportError('ఈ లైవ్/HLS స్ట్రీమ్‌ను ప్లే చేయలేకపోయాము.');
            hlsInstance?.destroy();
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = url;
      } else {
        reportError('ఈ బ్రౌజర్‌లో HLS స్ట్రీమింగ్ సపోర్ట్ లేదు.');
      }
    } else {
      video.src = url;
    }

    return () => {
      cancelled = true;
      if (hlsInstance) {
        hlsInstance.destroy();
        hlsInstance = null;
      }
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [kind, url, isLive, retryKey, onError]);

  // Sync muted and play/pause state
  useEffect(() => {
    if (kind === 'youtube' || !url) return;
    const video = videoRef.current;
    if (!video) return;
    video.muted = muted;

    if (active && playing && !errorText) {
      const attempt = video.play();
      if (attempt && typeof attempt.catch === 'function') {
        attempt.catch(() => {
          // Autoplay with sound can be blocked by the browser until tapped
          if (!muted) {
            video.muted = true;
            video.play().catch(() => {
              onPlayStateChange?.(false);
            });
          } else {
            onPlayStateChange?.(false);
          }
        });
      }
    } else {
      video.pause();
    }
  }, [kind, url, active, playing, muted, errorText, retryKey, onPlayStateChange]);

  if (!url) {
    return (
      <div className={`relative w-full h-full bg-black flex items-center justify-center ${className}`}>
        <FallbackImage
          src={poster}
          alt={title}
          className={`w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
          fallbackClassName="w-28 h-28 object-contain opacity-80"
        />
      </div>
    );
  }

  if (kind === 'youtube') {
    if (!youtubeId) {
      return (
        <div
          className={`relative w-full h-full bg-[#09090B] text-white flex flex-col items-center justify-center p-6 text-center gap-3 ${className}`}
        >
          <AlertCircle className="w-8 h-8 text-[#C8102E]" />
          <p className="text-xs text-white/80 font-telugu">
            సరైన YouTube వీడియో లింక్ అందుబాటులో లేదు.
          </p>
        </div>
      );
    }

    if (!active) {
      return (
        <div className={`relative w-full h-full bg-black ${className}`}>
          <FallbackImage
            src={poster}
            fallbackSrc={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
            alt={title}
            loading="lazy"
            className={`w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
            fallbackClassName={`w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
          />
        </div>
      );
    }

    const embedSrc = buildYouTubeEmbedUrl(youtubeId, {
      autoplay: playing,
      muted,
      loop,
    });

    return (
      <div className={`relative w-full h-full bg-black ${className}`}>
        <iframe
          key={`${youtubeId}_${retryKey}_${muted ? 'm' : 'u'}`}
          src={embedSrc}
          title={title}
          referrerPolicy="strict-origin-when-cross-origin"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="w-full h-full border-0"
        />
        <a
          href={buildYouTubeWatchUrl(youtubeId)}
          target="_blank"
          rel="noopener noreferrer"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-20 focus:px-2.5 focus:py-1 focus:bg-black/80 focus:text-white focus:text-xs focus:rounded"
        >
          Watch on YouTube
        </a>
      </div>
    );
  }

  if (errorText) {
    return (
      <div
        className={`relative w-full h-full bg-[#09090B] text-white flex flex-col items-center justify-center p-6 text-center gap-3 ${className}`}
      >
        {poster && (
          <img
            src={poster}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={(e) => e.currentTarget.classList.add('hidden')}
            className="absolute inset-0 w-full h-full object-cover opacity-20"
          />
        )}
        <div className="relative z-10 flex flex-col items-center gap-2.5 max-w-xs">
          <AlertCircle className="w-8 h-8 text-[#C8102E]" />
          <p className="text-xs text-white/90 font-telugu leading-relaxed">{errorText}</p>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setRetryKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#C8102E] hover:bg-[#9E0B23] text-white rounded-[4px] font-telugu"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>మళ్లీ ప్రయత్నించండి</span>
            </button>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-white/30 text-white rounded-[4px]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full bg-black ${className}`}>
      <video
        ref={videoRef}
        poster={poster || undefined}
        playsInline
        muted={muted}
        loop={loop && !isLive}
        controls={controls}
        preload={active ? 'auto' : 'metadata'}
        onPlay={() => onPlayStateChange?.(true)}
        onPause={() => onPlayStateChange?.(false)}
        onError={() => {
          const msg = isLive
            ? 'లైవ్ స్ట్రీమ్ ప్రస్తుతం అందుబాటులో లేదు.'
            : 'వీడియోను లోడ్ చేయలేకపోయాము.';
          setErrorText(msg);
          onError?.(msg);
        }}
        className={`w-full h-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
      />
    </div>
  );
}
