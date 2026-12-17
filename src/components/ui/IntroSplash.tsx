import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { DEFAULT_LOGO_URL } from '../../config/schema';
import { useBranding, type EditableBranding } from '../../contexts/BrandingContext';
import { safeUrl } from '../../lib/sanitize';
import type { IntroTheme } from '../../types';

const THEME_STYLES: Record<
  IntroTheme,
  {
    bg: string;
    title: string;
    subtitle: string;
    rule: string;
    curtain: string;
    curtainEdge: string;
    track: string;
    fill: string;
    skipBtn: string;
    logoBorder: string;
  }
> = {
  black: {
    bg: 'bg-[#09090B]',
    title: 'text-white',
    subtitle: 'text-white/75',
    rule: 'bg-[#C4161C]',
    curtain: 'bg-[#C4161C]',
    curtainEdge: 'border-white/25',
    track: 'bg-white/15',
    fill: 'bg-[#C4161C]',
    skipBtn:
      'text-white/75 hover:text-white border-white/20 hover:border-white/40 bg-white/5 hover:bg-white/10',
    logoBorder: 'ring-1 ring-white/15 shadow-2xl shadow-black/70',
  },
  crimson: {
    bg: 'bg-[#B31217]',
    title: 'text-white',
    subtitle: 'text-white/85',
    rule: 'bg-white',
    curtain: 'bg-[#09090B]',
    curtainEdge: 'border-white/20',
    track: 'bg-black/25',
    fill: 'bg-white',
    skipBtn:
      'text-white/85 hover:text-white border-white/30 hover:border-white/60 bg-black/15 hover:bg-black/25',
    logoBorder: 'ring-1 ring-black/25 shadow-2xl shadow-black/40',
  },
  white: {
    bg: 'bg-white',
    title: 'text-[#111315]',
    subtitle: 'text-neutral-600',
    rule: 'bg-[#C4161C]',
    curtain: 'bg-[#C4161C]',
    curtainEdge: 'border-black/15',
    track: 'bg-neutral-200',
    fill: 'bg-[#C4161C]',
    skipBtn:
      'text-neutral-600 hover:text-neutral-900 border-neutral-300 hover:border-neutral-400 bg-neutral-50 hover:bg-neutral-100',
    logoBorder: 'ring-1 ring-black/10 shadow-xl shadow-black/10',
  },
};

export function IntroStage({
  config,
  runKey,
  compact = false,
  showSkip = false,
  isPreview = false,
  onSkip,
}: {
  config: EditableBranding;
  runKey: number;
  compact?: boolean;
  showSkip?: boolean;
  isPreview?: boolean;
  onSkip?: () => void;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const palette = THEME_STYLES[config.introTheme] || THEME_STYLES.black;
  const logoSrc = safeUrl(config.logoUrl) || DEFAULT_LOGO_URL;

  useEffect(() => {
    setImgFailed(false);
  }, [logoSrc]);

  useEffect(() => {
    if (stageRef.current) {
      stageRef.current.style.setProperty('--intro-duration', `${config.introDurationMs}ms`);
    }
  }, [config.introDurationMs, runKey]);

  const logoAnimClass =
    config.introStyle === 'broadcast'
      ? 'intro-broadcast-logo'
      : config.introStyle === 'zoom'
        ? 'intro-zoom-logo'
        : config.introStyle === 'curtain'
          ? 'intro-curtain-logo'
          : 'intro-minimal-logo';

  const shapeClass = config.logoShape === 'square' ? 'rounded-none' : compact ? 'rounded-lg' : 'rounded-xl';

  return (
    <div
      ref={stageRef}
      key={`${runKey}-${config.introStyle}-${config.introTheme}`}
      className={`relative w-full h-full overflow-hidden flex flex-col items-center justify-center select-none ${palette.bg} ${
        compact ? 'px-5 py-8' : 'px-6 py-10'
      }`}
    >
      {/* Broadcast horizontal hairlines */}
      {config.introStyle === 'broadcast' && (
        <>
          <div
            aria-hidden="true"
            className={`absolute inset-x-0 top-0 ${compact ? 'h-0.5' : 'h-1'} ${palette.rule} intro-broadcast-rule`}
          />
          <div
            aria-hidden="true"
            className={`absolute inset-x-0 bottom-0 ${compact ? 'h-0.5' : 'h-1'} ${palette.rule} intro-broadcast-rule`}
          />
        </>
      )}

      {/* Split curtain shutter panels */}
      {config.introStyle === 'curtain' && (
        <>
          <div
            aria-hidden="true"
            className={`absolute inset-y-0 left-0 w-1/2 z-20 border-r ${palette.curtain} ${palette.curtainEdge} intro-curtain-left pointer-events-none`}
          />
          <div
            aria-hidden="true"
            className={`absolute inset-y-0 right-0 w-1/2 z-20 border-l ${palette.curtain} ${palette.curtainEdge} intro-curtain-right pointer-events-none`}
          />
        </>
      )}

      {/* Top preview label / skip control */}
      {!compact && (isPreview || showSkip) && (
        <div className="absolute top-5 inset-x-6 z-30 flex items-center justify-between gap-4">
          <div>
            {isPreview && (
              <span className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${palette.subtitle}`}>
                Intro Preview
              </span>
            )}
          </div>
          {(showSkip || isPreview) && onSkip && (
            <button
              type="button"
              onClick={onSkip}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 ${palette.skipBtn}`}
            >
              {isPreview ? 'Close preview' : 'Skip'}
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Center brand lockup */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-lg">
        <div
          className={`relative overflow-hidden bg-black flex items-center justify-center ${shapeClass} ${palette.logoBorder} ${logoAnimClass} ${
            compact ? 'w-24 h-24 sm:w-28 sm:h-28' : 'w-36 h-36 sm:w-44 sm:h-44'
          }`}
        >
          {!imgFailed ? (
            <img
              src={logoSrc}
              alt={config.introTitle || 'AADHYA NEWS logo'}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-contain"
            />
          ) : (
            <span className="text-3xl font-extrabold text-white tracking-tight">A</span>
          )}
          {config.introStyle === 'broadcast' && (
            <div
              aria-hidden="true"
              className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent intro-broadcast-sheen pointer-events-none"
            />
          )}
        </div>

        {config.introTitle.trim() && (
          <h2
            className={`font-extrabold tracking-[0.22em] uppercase intro-text-title ${palette.title} ${
              compact ? 'mt-4 text-sm sm:text-base' : 'mt-6 text-xl sm:text-2xl'
            }`}
          >
            {config.introTitle}
          </h2>
        )}

        {config.introStyle !== 'minimal' && (
          <div
            aria-hidden="true"
            className={`intro-broadcast-rule ${palette.rule} ${
              compact ? 'w-10 h-0.5 mt-2.5' : 'w-14 h-[2px] mt-3.5'
            }`}
          />
        )}

        {config.introSubtitle.trim() && (
          <p
            className={`font-telugu font-medium intro-text-subtitle ${palette.subtitle} ${
              compact ? 'mt-2 text-xs' : 'mt-3 text-sm sm:text-base'
            }`}
          >
            {config.introSubtitle}
          </p>
        )}
      </div>

      {/* Bottom duration progress bar */}
      <div
        aria-hidden="true"
        className={`absolute z-10 overflow-hidden ${palette.track} ${
          compact ? 'bottom-5 w-28 h-[2px]' : 'bottom-8 w-44 sm:w-56 h-[2px]'
        }`}
      >
        <div className={`w-full h-full ${palette.fill} intro-progress-fill`} />
      </div>
    </div>
  );
}

export function IntroSplash() {
  const { introVisible, introRunId, isPreview, activeIntroConfig, closeIntro } = useBranding();
  const [exiting, setExiting] = useState(false);

  const handleDismiss = () => {
    setExiting((already) => {
      if (already) return true;
      window.setTimeout(() => {
        setExiting(false);
        closeIntro();
      }, 280);
      return true;
    });
  };

  useEffect(() => {
    if (!introVisible) {
      setExiting(false);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const holdMs = reducedMotion ? 650 : activeIntroConfig.introDurationMs;

    const fadeTimer = window.setTimeout(() => {
      setExiting(true);
    }, holdMs);

    const doneTimer = window.setTimeout(() => {
      setExiting(false);
      closeIntro();
    }, holdMs + (reducedMotion ? 80 : 300));

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (activeIntroConfig.introShowSkip || isPreview)) {
        window.clearTimeout(fadeTimer);
        window.clearTimeout(doneTimer);
        setExiting(false);
        closeIntro();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    introVisible,
    introRunId,
    activeIntroConfig.introDurationMs,
    activeIntroConfig.introShowSkip,
    isPreview,
    closeIntro,
  ]);

  if (!introVisible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AADHYA NEWS opening animation"
      className={`fixed inset-0 z-[70] transition-opacity duration-300 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <IntroStage
        config={activeIntroConfig}
        runKey={introRunId}
        showSkip={activeIntroConfig.introShowSkip}
        isPreview={isPreview}
        onSkip={handleDismiss}
      />
    </div>
  );
}
