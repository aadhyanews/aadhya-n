import React, { useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  Crop,
  Maximize2,
  Monitor,
  Play,
  RotateCcw,
  Smartphone,
  Type,
  Upload,
} from 'lucide-react';
import { COLLECTIONS, DEFAULT_BRANDING, DEFAULT_LOGO_URL } from '../../config/schema';
import { useAuth } from '../../contexts/AuthContext';
import {
  normalizeBranding,
  useBranding,
  type EditableBranding,
} from '../../contexts/BrandingContext';
import { useToast } from '../../contexts/ToastContext';
import { uploadMediaFile } from '../../lib/api';
import { recordAuditLog } from '../../lib/audit';
import { db, formatUserFriendlyError } from '../../lib/firebase';
import { safeUrl } from '../../lib/sanitize';
import { TELUGU_FONTS, normalizeTeluguFontId } from '../../lib/teluguFonts';
import { ImageCropperModal } from '../ui/ImageCropperModal';
import { IntroStage } from '../ui/IntroSplash';
import {
  BrandLogoImg,
  BTN_PRIMARY,
  BTN_SECONDARY,
  Field,
  INPUT_CLS,
} from '../ui/Primitives';
import type { IntroPlayback, IntroStyle, IntroTheme, LogoShape } from '../../types';

const STYLE_OPTIONS: { id: IntroStyle; label: string; desc: string }[] = [
  { id: 'broadcast', label: 'Broadcast Reveal', desc: 'Accent rules, light sweep & punch-in' },
  { id: 'zoom', label: 'Zoom & Fade', desc: 'Editorial scale-down settle' },
  { id: 'curtain', label: 'Split Curtain', desc: 'Dual shutter panels slide open' },
  { id: 'minimal', label: 'Minimal Fade', desc: 'Subtle rise and cross-fade' },
];

const THEME_OPTIONS: { id: IntroTheme; label: string; swatch: string; accent: string }[] = [
  { id: 'black', label: 'Black & Crimson', swatch: 'bg-[#09090B]', accent: 'bg-[#C4161C]' },
  { id: 'crimson', label: 'Editorial Crimson', swatch: 'bg-[#B31217]', accent: 'bg-white' },
  { id: 'white', label: 'Crisp White', swatch: 'bg-white border border-neutral-300', accent: 'bg-[#C4161C]' },
];

const PLAYBACK_OPTIONS: { id: IntroPlayback; label: string }[] = [
  { id: 'once_per_session', label: 'Once per session' },
  { id: 'every_open', label: 'Every app open' },
];

const SHAPE_OPTIONS: { id: LogoShape; label: string }[] = [
  { id: 'rounded', label: 'Rounded corners' },
  { id: 'square', label: 'Sharp square' },
];

const MAX_LOGO_BYTES = 6 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = ['image/png', 'image/webp', 'image/jpeg', 'image/gif'];

export function BrandingEditorPanel() {
  const { profile } = useAuth();
  const { branding, setBrandingLocal, replayIntro } = useBranding();
  const { notify } = useToast();

  const [draft, setDraft] = useState<EditableBranding>(() => ({ ...branding }));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [stageRunKey, setStageRunKey] = useState(1);
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');

  const directInputRef = useRef<HTMLInputElement | null>(null);
  const cropInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft({ ...branding });
  }, [branding]);

  const hasChanges = useMemo(() => {
    const keys: (keyof EditableBranding)[] = [
      'logoUrl',
      'logoShape',
      'introEnabled',
      'introStyle',
      'introTheme',
      'introDurationMs',
      'introTitle',
      'introSubtitle',
      'introShowSkip',
      'introPlayback',
      'teluguFont',
    ];
    return keys.some((k) => {
      if (k === 'teluguFont') {
        return normalizeTeluguFontId(draft.teluguFont) !== normalizeTeluguFontId(branding.teluguFont);
      }
      return draft[k] !== branding[k];
    });
  }, [draft, branding]);

  const updateDraft = <K extends keyof EditableBranding>(key: K, value: EditableBranding[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (key === 'introStyle' || key === 'introTheme' || key === 'introDurationMs') {
      setStageRunKey((n) => n + 1);
    }
  };

  const uploadAndRegisterLogo = async (filename: string, mimeType: string, dataBase64: string) => {
    setUploading(true);
    try {
      const uploaded = await uploadMediaFile({ filename, mimeType, dataBase64 });
      setDraft((prev) => ({ ...prev, logoUrl: uploaded.url }));
      setStageRunKey((n) => n + 1);

      if (profile) {
        try {
          await addDoc(collection(db, COLLECTIONS.media), {
            title: `Brand Logo: ${filename.slice(0, 100)}`,
            url: uploaded.url,
            mimeType: uploaded.mimeType,
            kind: 'image',
            sizeBytes: uploaded.sizeBytes,
            folder: 'branding',
            uploadedBy: profile.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-fatal: logo URL is already uploaded and ready to save in branding
        }
      }
      notify('success', 'Logo uploaded. Save changes to publish it across the app.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const validateFile = (file: File): boolean => {
    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      notify('error', 'Please choose a PNG, WebP, JPEG, or GIF image.');
      return false;
    }
    if (file.size > MAX_LOGO_BYTES) {
      notify('error', 'Logo file must be 6 MB or smaller.');
      return false;
    }
    return true;
  };

  const handleDirectUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !validateFile(file)) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl) {
        void uploadAndRegisterLogo(file.name, file.type, dataUrl);
      }
    };
    reader.onerror = () => notify('error', 'Could not read the selected file.');
    reader.readAsDataURL(file);
  };

  const handleCropPickChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !validateFile(file)) return;
    setCropFile(file);
  };

  const handleCroppedLogo = (dataUrl: string, filename: string) => {
    setCropFile(null);
    void uploadAndRegisterLogo(filename, 'image/jpeg', dataUrl);
  };

  const handleResetDefaults = () => {
    setDraft({ ...DEFAULT_BRANDING });
    setStageRunKey((n) => n + 1);
    notify('info', 'Reset to default logo and intro settings. Click Save to apply.');
  };

  const handleSave = async () => {
    if (!profile) return;
    const cleanLogo = safeUrl(draft.logoUrl);
    if (!cleanLogo) {
      notify('error', 'Enter a valid http(s) logo URL or upload an image file.');
      return;
    }
    const normalized = normalizeBranding({ ...draft, logoUrl: cleanLogo });
    setSaving(true);
    try {
      await setDoc(doc(db, COLLECTIONS.settings, 'branding'), {
        logoUrl: normalized.logoUrl.slice(0, 800),
        logoShape: normalized.logoShape,
        introEnabled: normalized.introEnabled,
        introStyle: normalized.introStyle,
        introTheme: normalized.introTheme,
        introDurationMs: normalized.introDurationMs,
        introTitle: normalized.introTitle.trim().slice(0, 80),
        introSubtitle: normalized.introSubtitle.trim().slice(0, 160),
        introShowSkip: normalized.introShowSkip,
        introPlayback: normalized.introPlayback,
        teluguFont: normalizeTeluguFontId(normalized.teluguFont),
        updatedAt: serverTimestamp(),
      });
      setBrandingLocal(normalized);
      await recordAuditLog({
        actor: profile,
        action: 'update_branding',
        module: 'settings',
        entityId: 'branding',
        entityTitle: 'Logo, Intro & Telugu Font',
        details: `Intro ${normalized.introEnabled ? 'enabled' : 'disabled'} (${normalized.introStyle}, ${normalized.introTheme}, ${normalized.introDurationMs}ms), font ${normalizeTeluguFontId(normalized.teluguFont)}.`,
      });
      notify('success', 'Logo, intro animation, and default Telugu font saved.');
    } catch (err) {
      notify('error', formatUserFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const activePreviewConfig = useMemo(() => normalizeBranding(draft), [draft]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-neutral-200 rounded-lg px-4 py-3">
        <div className="text-xs text-neutral-600">
          {hasChanges ? (
            <span className="font-semibold text-amber-700">Unsaved branding changes</span>
          ) : (
            <span>Logo and intro settings are synced with Firestore.</span>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={saving || uploading}
            className={BTN_SECONDARY}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={() => replayIntro(activePreviewConfig)}
            disabled={uploading}
            className={BTN_SECONDARY}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Full-Screen Preview
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || uploading}
            className={BTN_PRIMARY}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Branding'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Controls */}
        <div className="lg:col-span-7 space-y-6">
          {/* Logo section */}
          <section className="bg-white border border-neutral-200 rounded-lg p-5 space-y-5">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-neutral-900">Brand Logo</h2>
              <p className="text-xs text-neutral-500">
                Displayed in the admin sidebar, sign-in screen, browser favicon, news share cards, and the app opening animation.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="border border-neutral-200 rounded-md bg-white p-4 flex flex-col items-center justify-center gap-2">
                <BrandLogoImg
                  src={activePreviewConfig.logoUrl}
                  shape={draft.logoShape}
                  className="w-16 h-16"
                />
                <span className="text-[11px] font-medium text-neutral-500">On light</span>
              </div>
              <div className="border border-[#A11015] rounded-md bg-[#C4161C] p-4 flex flex-col items-center justify-center gap-2">
                <BrandLogoImg
                  src={activePreviewConfig.logoUrl}
                  shape={draft.logoShape}
                  className="w-16 h-16 ring-1 ring-black/20"
                />
                <span className="text-[11px] font-medium text-white/85">On crimson</span>
              </div>
              <div className="border border-neutral-800 rounded-md bg-[#09090B] p-4 flex flex-col items-center justify-center gap-2">
                <BrandLogoImg
                  src={activePreviewConfig.logoUrl}
                  shape={draft.logoShape}
                  className="w-16 h-16 ring-1 ring-white/15"
                />
                <span className="text-[11px] font-medium text-white/75">On dark</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <input
                ref={directInputRef}
                type="file"
                accept="image/png,image/webp,image/jpeg,image/gif"
                onChange={handleDirectUploadChange}
                className="hidden"
                aria-label="Upload original logo image"
              />
              <input
                ref={cropInputRef}
                type="file"
                accept="image/png,image/webp,image/jpeg"
                onChange={handleCropPickChange}
                className="hidden"
                aria-label="Upload and crop logo image"
              />
              <button
                type="button"
                onClick={() => directInputRef.current?.click()}
                disabled={uploading}
                className={BTN_SECONDARY}
              >
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Uploading...' : 'Upload Logo'}
              </button>
              <button
                type="button"
                onClick={() => cropInputRef.current?.click()}
                disabled={uploading}
                className={BTN_SECONDARY}
              >
                <Crop className="w-3.5 h-3.5" />
                Upload & Crop
              </button>
              {draft.logoUrl !== DEFAULT_LOGO_URL && (
                <button
                  type="button"
                  onClick={() => {
                    updateDraft('logoUrl', DEFAULT_LOGO_URL);
                    setStageRunKey((n) => n + 1);
                  }}
                  disabled={uploading}
                  className="text-xs font-medium text-[#C4161C] hover:underline px-2 py-1.5 whitespace-nowrap"
                >
                  Restore default logo
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-8">
                <Field
                  label="Logo Image URL"
                  required
                  hint="Supports PNG, WebP, JPEG, or GIF via upload or an https:// URL."
                  error={
                    draft.logoUrl.trim() && !safeUrl(draft.logoUrl)
                      ? 'URL must start with https://, http://, or be an uploaded asset.'
                      : undefined
                  }
                >
                  <input
                    type="text"
                    value={draft.logoUrl}
                    onChange={(e) => updateDraft('logoUrl', e.target.value)}
                    placeholder="https://..."
                    className={`${INPUT_CLS} font-mono text-xs`}
                  />
                </Field>
              </div>
              <div className="sm:col-span-4">
                <Field label="Frame Shape">
                  <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 rounded-md">
                    {SHAPE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateDraft('logoShape', opt.id)}
                        className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          draft.logoShape === opt.id
                            ? 'bg-white text-neutral-900 shadow-sm'
                            : 'text-neutral-600 hover:text-neutral-900'
                        }`}
                      >
                        {opt.id === 'rounded' ? 'Rounded' : 'Square'}
                      </button>
                    ))}
                  </div>
                </Field>
              </div>
            </div>
          </section>

          {/* Intro animation section */}
          <section className="bg-white border border-neutral-200 rounded-lg p-5 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-neutral-900">App Open Intro Animation</h2>
                <p className="text-xs text-neutral-500">
                  Configure the splash animation played when opening the dashboard and read by the Android app.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-800 cursor-pointer shrink-0 pt-0.5">
                <input
                  type="checkbox"
                  checked={draft.introEnabled}
                  onChange={(e) => updateDraft('introEnabled', e.target.checked)}
                  className="accent-[#C4161C]"
                />
                Enabled
              </label>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-neutral-800">Animation Style</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {STYLE_OPTIONS.map((opt) => {
                  const active = draft.introStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateDraft('introStyle', opt.id)}
                      className={`text-left p-3 rounded-md border transition-colors ${
                        active
                          ? 'border-[#C4161C] bg-[#FDF2F2]'
                          : 'border-neutral-200 bg-white hover:border-neutral-300'
                      }`}
                    >
                      <p
                        className={`text-xs font-bold ${
                          active ? 'text-[#C4161C]' : 'text-neutral-900'
                        }`}
                      >
                        {opt.label}
                      </p>
                      <p className="text-[11px] text-neutral-500 mt-0.5">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-neutral-800">Background Theme</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {THEME_OPTIONS.map((opt) => {
                  const active = draft.introTheme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateDraft('introTheme', opt.id)}
                      className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md border text-left transition-colors ${
                        active
                          ? 'border-[#C4161C] bg-[#FDF2F2]'
                          : 'border-neutral-200 bg-white hover:border-neutral-300'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-6 h-6 rounded shrink-0 flex items-end justify-center overflow-hidden ${opt.swatch}`}
                      >
                        <span className={`w-full h-1.5 ${opt.accent}`} />
                      </span>
                      <span
                        className={`text-xs font-semibold whitespace-nowrap ${
                          active ? 'text-[#C4161C]' : 'text-neutral-800'
                        }`}
                      >
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label={`Duration — ${(draft.introDurationMs / 1000).toFixed(1)}s`}>
                <div className="pt-1.5 space-y-1">
                  <input
                    type="range"
                    min={1000}
                    max={5000}
                    step={200}
                    value={draft.introDurationMs}
                    onChange={(e) => updateDraft('introDurationMs', Number(e.target.value))}
                    className="w-full accent-[#C4161C]"
                  />
                  <div className="flex justify-between text-[11px] font-mono tabular-nums text-neutral-400">
                    <span>1.0s</span>
                    <span>3.0s</span>
                    <span>5.0s</span>
                  </div>
                </div>
              </Field>

              <Field label="Playback Frequency">
                <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-100 rounded-md">
                  {PLAYBACK_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateDraft('introPlayback', opt.id)}
                      className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        draft.introPlayback === opt.id
                          ? 'bg-white text-neutral-900 shadow-sm'
                          : 'text-neutral-600 hover:text-neutral-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </Field>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Intro Title" hint="Shown below the logo (optional).">
                <input
                  type="text"
                  maxLength={80}
                  value={draft.introTitle}
                  onChange={(e) => updateDraft('introTitle', e.target.value)}
                  placeholder="AADHYA NEWS"
                  className={INPUT_CLS}
                />
              </Field>
              <Field label="Telugu Subtitle / Tagline" hint="Supports Telugu Unicode.">
                <input
                  type="text"
                  maxLength={160}
                  value={draft.introSubtitle}
                  onChange={(e) => updateDraft('introSubtitle', e.target.value)}
                  placeholder="ఆధ్య న్యూస్ · నిజం నిక్కచ్చిగా"
                  className={`${INPUT_CLS} font-telugu`}
                />
              </Field>
            </div>

            <label className="flex items-center gap-2.5 text-sm text-neutral-800 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={draft.introShowSkip}
                onChange={(e) => updateDraft('introShowSkip', e.target.checked)}
                className="accent-[#C4161C]"
              />
              Show Skip button while the intro animation plays
            </label>
          </section>

          {/* Default Telugu news font section */}
          <section className="bg-white border border-neutral-200 rounded-lg p-5 space-y-4">
            <div className="space-y-1">
              <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-900">
                <Type className="w-4 h-4 text-[#C4161C]" />
                Default Telugu News Font
              </h2>
              <p className="text-xs text-neutral-500">
                Sets the default Telugu typeface across headlines, summaries, and articles. Editors can still choose a different font per story, and readers can override it in their reading preferences.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {TELUGU_FONTS.map((font) => {
                const active = normalizeTeluguFontId(draft.teluguFont) === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() => updateDraft('teluguFont', font.id)}
                    aria-pressed={active}
                    className={`text-left p-3 rounded-md border transition-colors space-y-1.5 ${
                      active
                        ? 'border-[#C4161C] bg-[#FDF2F2] ring-1 ring-[#C4161C]/20'
                        : 'border-neutral-200 bg-white hover:border-neutral-300'
                    }`}
                  >
                    <p
                      className={`text-[15px] font-bold leading-snug text-neutral-900 truncate font-telugu ${font.cssClass}`}
                    >
                      {font.sampleTe}
                    </p>
                    <div className="space-y-0.5">
                      <p
                        className={`text-xs font-bold leading-tight truncate ${
                          active ? 'text-[#C4161C]' : 'text-neutral-900'
                        }`}
                      >
                        {font.labelEn}
                      </p>
                      <p className={`text-[11px] text-neutral-600 truncate font-telugu ${font.cssClass}`}>
                        {font.labelTe}
                      </p>
                      <p className="text-[10.5px] text-neutral-500 truncate">{font.styleNote}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right column: Live preview */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
          <div className="bg-white border border-neutral-200 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-neutral-900">Live Preview</h2>
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center gap-0.5 p-0.5 bg-neutral-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('mobile')}
                    aria-label="Mobile app preview"
                    className={`p-1.5 rounded transition-colors ${
                      previewDevice === 'mobile'
                        ? 'bg-white text-neutral-900 shadow-sm'
                        : 'text-neutral-500 hover:text-neutral-900'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    aria-label="Desktop web preview"
                    className={`p-1.5 rounded transition-colors ${
                      previewDevice === 'desktop'
                        ? 'bg-white text-neutral-900 shadow-sm'
                        : 'text-neutral-500 hover:text-neutral-900'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setStageRunKey((n) => n + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-800 bg-white border border-neutral-300 rounded-md hover:bg-neutral-50 transition-colors whitespace-nowrap"
                >
                  <Play className="w-3 h-3" />
                  Replay
                </button>
              </div>
            </div>

            <div
              data-telugu-font={normalizeTeluguFontId(draft.teluguFont)}
              className="bg-neutral-100 border border-neutral-200 rounded-lg p-4 flex items-center justify-center"
            >
              <div
                className={`overflow-hidden border border-neutral-900/20 shadow-lg bg-black ${
                  previewDevice === 'mobile'
                    ? 'w-full max-w-[260px] aspect-[9/16] rounded-[22px] ring-4 ring-neutral-900'
                    : 'w-full aspect-[16/10] rounded-lg ring-2 ring-neutral-900'
                }`}
              >
                <IntroStage
                  config={activePreviewConfig}
                  runKey={stageRunKey}
                  compact
                />
              </div>
            </div>

            {!draft.introEnabled && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                Intro animation is currently turned off. You can still preview and customize it before turning it on.
              </p>
            )}

            <div className="pt-3 border-t border-neutral-100 text-[11px] text-neutral-500 leading-relaxed space-y-1">
              <p>
                Stored in Firestore at <span className="font-mono text-neutral-800">app_settings/branding</span> (public read, admin-only write, separate from private contact info in <span className="font-mono text-neutral-800">app_settings/general</span>).
              </p>
              <p>
                Users with reduced motion enabled in their system settings automatically see a brief fade.
              </p>
            </div>
          </div>
        </aside>
      </div>

      <ImageCropperModal
        open={cropFile !== null}
        file={cropFile}
        defaultPresetIndex={2}
        title="Crop Brand Logo"
        subtitle="Frame your logo cleanly. 1:1 Square is recommended for the app icon and splash screen."
        onClose={() => setCropFile(null)}
        onCropped={handleCroppedLogo}
      />
    </div>
  );
}
