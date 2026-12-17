import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { COLLECTIONS, DEFAULT_BRANDING, DEFAULT_LOGO_URL } from '../config/schema';
import { db, isFirebasePlaceholder } from '../lib/firebase';
import { safeUrl } from '../lib/sanitize';
import { applyTeluguFontToDocument, normalizeTeluguFontId } from '../lib/teluguFonts';
import type { BrandingSettings, IntroPlayback, IntroStyle, IntroTheme, LogoShape } from '../types';

const CACHE_KEY = 'aadhya_branding_cache_v1';
const SESSION_SEEN_KEY = 'aadhya_intro_seen_v1';

const VALID_STYLES: IntroStyle[] = ['broadcast', 'zoom', 'curtain', 'minimal'];
const VALID_THEMES: IntroTheme[] = ['black', 'crimson', 'white'];
const VALID_PLAYBACK: IntroPlayback[] = ['once_per_session', 'every_open'];
const VALID_SHAPES: LogoShape[] = ['square', 'rounded'];

export type EditableBranding = Omit<BrandingSettings, 'updatedAt'>;

export function normalizeBranding(raw?: Partial<BrandingSettings> | null): EditableBranding {
  const logoCandidate = safeUrl(raw?.logoUrl);
  const duration = Number(raw?.introDurationMs);
  return {
    logoUrl: logoCandidate || DEFAULT_LOGO_URL,
    logoShape: VALID_SHAPES.includes(raw?.logoShape as LogoShape)
      ? (raw?.logoShape as LogoShape)
      : DEFAULT_BRANDING.logoShape,
    introEnabled:
      typeof raw?.introEnabled === 'boolean' ? raw.introEnabled : DEFAULT_BRANDING.introEnabled,
    introStyle: VALID_STYLES.includes(raw?.introStyle as IntroStyle)
      ? (raw?.introStyle as IntroStyle)
      : DEFAULT_BRANDING.introStyle,
    introTheme: VALID_THEMES.includes(raw?.introTheme as IntroTheme)
      ? (raw?.introTheme as IntroTheme)
      : DEFAULT_BRANDING.introTheme,
    introDurationMs: Number.isFinite(duration)
      ? Math.min(6000, Math.max(800, Math.round(duration)))
      : DEFAULT_BRANDING.introDurationMs,
    introTitle:
      typeof raw?.introTitle === 'string'
        ? raw.introTitle.slice(0, 80)
        : DEFAULT_BRANDING.introTitle,
    introSubtitle:
      typeof raw?.introSubtitle === 'string'
        ? raw.introSubtitle.slice(0, 160)
        : DEFAULT_BRANDING.introSubtitle,
    introShowSkip:
      typeof raw?.introShowSkip === 'boolean'
        ? raw.introShowSkip
        : DEFAULT_BRANDING.introShowSkip,
    introPlayback: VALID_PLAYBACK.includes(raw?.introPlayback as IntroPlayback)
      ? (raw?.introPlayback as IntroPlayback)
      : DEFAULT_BRANDING.introPlayback,
    teluguFont: normalizeTeluguFontId(raw?.teluguFont),
  };
}

function readCachedBranding(): EditableBranding {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return { ...DEFAULT_BRANDING };
    return normalizeBranding(JSON.parse(raw) as Partial<BrandingSettings>);
  } catch {
    return { ...DEFAULT_BRANDING };
  }
}

function writeCachedBranding(config: EditableBranding): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function shouldPlayOnBoot(config: EditableBranding): boolean {
  if (!config.introEnabled) return false;
  if (config.introPlayback === 'every_open') return true;
  try {
    return window.sessionStorage.getItem(SESSION_SEEN_KEY) !== '1';
  } catch {
    return true;
  }
}

function markSessionSeen(): void {
  try {
    window.sessionStorage.setItem(SESSION_SEEN_KEY, '1');
  } catch {
    // Ignore private browsing errors
  }
}

interface BrandingContextValue {
  branding: EditableBranding;
  loaded: boolean;
  introVisible: boolean;
  introRunId: number;
  isPreview: boolean;
  activeIntroConfig: EditableBranding;
  setBrandingLocal: (next: EditableBranding) => void;
  refreshBranding: () => Promise<void>;
  replayIntro: (draft?: EditableBranding) => void;
  closeIntro: () => void;
}

const DEFAULT_CONTEXT: BrandingContextValue = {
  branding: { ...DEFAULT_BRANDING },
  loaded: true,
  introVisible: false,
  introRunId: 0,
  isPreview: false,
  activeIntroConfig: { ...DEFAULT_BRANDING },
  setBrandingLocal: () => undefined,
  refreshBranding: async () => undefined,
  replayIntro: () => undefined,
  closeIntro: () => undefined,
};

const BrandingContext = createContext<BrandingContextValue>(DEFAULT_CONTEXT);

export function BrandingProvider({ children }: { children: React.ReactNode }) {
  const [branding, setBranding] = useState<EditableBranding>(() => readCachedBranding());
  const [loaded, setLoaded] = useState(false);
  const [introVisible, setIntroVisible] = useState<boolean>(() =>
    shouldPlayOnBoot(readCachedBranding())
  );
  const [introRunId, setIntroRunId] = useState(1);
  const [previewDraft, setPreviewDraft] = useState<EditableBranding | null>(null);
  const previewActiveRef = useRef(false);

  const setBrandingLocal = useCallback((next: EditableBranding) => {
    const normalized = normalizeBranding(next);
    setBranding(normalized);
    writeCachedBranding(normalized);
  }, []);

  const refreshBranding = useCallback(async () => {
    if (isFirebasePlaceholder) {
      setLoaded(true);
      return;
    }
    try {
      const snap = await getDoc(doc(db, COLLECTIONS.settings, 'branding'));
      if (snap.exists()) {
        const normalized = normalizeBranding(snap.data() as Partial<BrandingSettings>);
        setBranding(normalized);
        writeCachedBranding(normalized);
        if (!normalized.introEnabled && !previewActiveRef.current) {
          setIntroVisible(false);
        }
      }
    } catch {
      // Keep cached or bundled default branding if offline or not yet created
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refreshBranding();
  }, [refreshBranding]);

  // Keep browser favicon aligned with active brand logo
  useEffect(() => {
    const href = safeUrl(branding.logoUrl) || DEFAULT_LOGO_URL;
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    if (link.getAttribute('href') !== href) {
      link.setAttribute('href', href);
    }
  }, [branding.logoUrl]);

  // Apply site-wide default Telugu news font (reader root can still override locally)
  useEffect(() => {
    applyTeluguFontToDocument(branding.teluguFont);
  }, [branding.teluguFont]);

  const replayIntro = useCallback((draft?: EditableBranding) => {
    const nextDraft = draft ? normalizeBranding(draft) : null;
    previewActiveRef.current = nextDraft !== null;
    setPreviewDraft(nextDraft);
    setIntroRunId((n) => n + 1);
    setIntroVisible(true);
  }, []);

  const closeIntro = useCallback(() => {
    setIntroVisible(false);
    const wasPreview = previewActiveRef.current;
    previewActiveRef.current = false;
    setPreviewDraft(null);
    if (!wasPreview) {
      markSessionSeen();
    }
  }, []);

  const activeIntroConfig = previewDraft || branding;

  return (
    <BrandingContext.Provider
      value={{
        branding,
        loaded,
        introVisible,
        introRunId,
        isPreview: previewDraft !== null,
        activeIntroConfig,
        setBrandingLocal,
        refreshBranding,
        replayIntro,
        closeIntro,
      }}
    >
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding(): BrandingContextValue {
  return useContext(BrandingContext);
}
