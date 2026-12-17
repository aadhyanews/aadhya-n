import React from 'react';
import {
  Bell,
  Bookmark,
  ChevronRight,
  Cloud,
  Download,
  LogOut,
  MapPin,
  Moon,
  Play,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  Type,
} from 'lucide-react';
import { TELUGU_FONTS } from '../../lib/teluguFonts';
import { BrandLogoImg } from '../ui/Primitives';
import { PWAInstallButton } from '../ui/PWAInstallButton';
import { SectionHeading } from './FeedModeView';
import {
  ANDROID_ZIP_FILENAME,
  ANDROID_ZIP_URL,
  FONT_SIZE_OPTIONS,
  WEBSITE_HOST,
  type ReaderCategory,
  type ReaderPrefs,
  type ReaderTeluguFontPref,
  type ReadingMode,
  type TeluguFontSize,
} from './readerData';
import {
  formatLocationBreadcrumb,
  type NotificationPrefs,
} from './readerPhase2';
import { buildActiveFcmTopics } from './readerPhase3';

export interface SavedBookmarkItem {
  newsId: string;
  headline: string;
  categoryName: string;
  syncedToCloud: boolean;
}

export function CategoriesTab({
  categories,
  selectedCategoryId,
  dark,
  onSelectCategory,
}: {
  categories: ReaderCategory[];
  selectedCategoryId: string;
  dark: boolean;
  onSelectCategory: (id: string) => void;
}) {
  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-[960px] mx-auto px-4 py-4 space-y-4 pb-8">
        <SectionHeading dark={dark} title="వార్తా విభాగాలు" trailing={String(categories.length)} />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
          {categories.map((cat) => {
            const active = cat.id === selectedCategoryId;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`flex items-center gap-2.5 px-3 py-3.5 rounded-[6px] border text-left transition-colors ${
                  active
                    ? dark
                      ? 'bg-[#3A1219] border-[#C8102E]'
                      : 'bg-[#FDECEF] border-[#C8102E]'
                    : dark
                      ? 'bg-[#0D1B2A] border-[#23384F] hover:border-[#3A5675]'
                      : 'bg-white border-neutral-200 hover:border-neutral-300'
                }`}
              >
                <span
                  className={`w-[3px] h-7 shrink-0 ${active ? 'bg-[#C8102E]' : 'bg-[#0D1B2A]'}`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p
                    className={`text-sm font-bold truncate font-telugu ${
                      active
                        ? 'text-[#C8102E]'
                        : dark
                          ? 'text-slate-100'
                          : 'text-[#111315]'
                    }`}
                  >
                    {cat.nameTe}
                  </p>
                  {cat.nameEn && cat.nameEn !== cat.nameTe && (
                    <p
                      className={`text-[11px] truncate ${
                        dark ? 'text-slate-400' : 'text-neutral-500'
                      }`}
                    >
                      {cat.nameEn}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const NOTIF_ROWS: Array<{ key: keyof NotificationPrefs; labelTe: string }> = [
  { key: 'breaking', labelTe: 'బ్రేకింగ్ న్యూస్ అలర్ట్స్' },
  { key: 'local', labelTe: 'స్థానిక వార్తలు' },
  { key: 'topStories', labelTe: 'ప్రధాన కథనాలు' },
  { key: 'jobsEducation', labelTe: 'ఉద్యోగాలు & విద్య' },
];

export function ProfileTab({
  prefs,
  savedBookmarks,
  bookmarksSyncing,
  userDisplayName,
  userEmail,
  userPhotoUrl,
  userRole,
  isSignedIn,
  signingIn,
  authError,
  dark,
  onSignInGoogle,
  onSignOut,
  onChangeLocation,
  onToggleDark,
  onSetReadingMode,
  onSetFontSize,
  onSetFontFamily,
  onToggleNotification,
  onOpenBookmark,
  onRemoveBookmark,
  onOpenAdmin,
  onReplaySplash,
  onReplayOnboarding,
}: {
  prefs: ReaderPrefs;
  savedBookmarks: SavedBookmarkItem[];
  bookmarksSyncing: boolean;
  userDisplayName: string;
  userEmail: string;
  userPhotoUrl: string;
  userRole: string;
  isSignedIn: boolean;
  signingIn: boolean;
  authError: string | null;
  dark: boolean;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onChangeLocation: () => void;
  onToggleDark: () => void;
  onSetReadingMode: (mode: ReadingMode) => void;
  onSetFontSize: (size: TeluguFontSize) => void;
  onSetFontFamily: (font: ReaderTeluguFontPref) => void;
  onToggleNotification: (key: keyof NotificationPrefs) => void;
  onOpenBookmark: (newsId: string) => void;
  onRemoveBookmark: (newsId: string) => void;
  onOpenAdmin: () => void;
  onReplaySplash: () => void;
  onReplayOnboarding: () => void;
}) {
  const locationBreadcrumb = formatLocationBreadcrumb(prefs.location);

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-[680px] mx-auto px-4 py-4 space-y-4 pb-10">
        {/* Account / Guest banner */}
        <section className="bg-[#0D1B2A] text-white rounded-lg p-4 border border-[#23384F] space-y-3">
          <div className="flex items-center gap-3.5">
            {isSignedIn && userPhotoUrl ? (
              <img
                src={userPhotoUrl}
                alt={userDisplayName}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-lg object-cover ring-1 ring-[#D4A017]/60 shrink-0"
              />
            ) : (
              <BrandLogoImg className="w-14 h-14 ring-1 ring-[#D4A017]/60" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold truncate font-telugu">
                  {isSignedIn ? userDisplayName : 'అతిథి పాఠకుడు'}
                </h2>
                {isSignedIn && userRole !== 'viewer' && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase bg-[#C8102E] text-white rounded-[3px]">
                    {userRole}
                  </span>
                )}
              </div>
              <p className="text-xs text-white/80 truncate">
                {isSignedIn ? userEmail : locationBreadcrumb || 'తెలంగాణ · ఆంధ్రప్రదేశ్'}
              </p>
              <p className="text-[11px] text-white/65 mt-1 font-telugu">
                {isSignedIn
                  ? 'బుక్‌మార్క్‌లు మీ Firebase ఖాతాతో సింక్ చేయబడతాయి.'
                  : 'బుక్‌మార్క్‌లను అన్ని పరికరాల్లో సేవ్ చేయడానికి Google తో సైన్ ఇన్ చేయండి.'}
              </p>
            </div>
          </div>

          {authError && (
            <p className="text-xs text-[#FF9EA8] bg-[#3A1219] border border-[#C8102E]/40 rounded-[4px] px-3 py-2">
              {authError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {isSignedIn ? (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-white/25 hover:border-white/50 text-white rounded-[4px] font-telugu"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>సైన్ అవుట్</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void onSignInGoogle()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#C8102E] hover:bg-[#9E0B23] text-white rounded-[4px] disabled:opacity-60 font-telugu"
              >
                <span>{signingIn ? 'సైన్ ఇన్ అవుతోంది...' : 'Google తో సైన్ ఇన్ చేయండి'}</span>
              </button>
            )}
          </div>
        </section>

        {/* My Location card */}
        <section
          className={`rounded-lg border p-4 flex items-center justify-between gap-3 ${
            dark ? 'bg-[#0D1B2A] border-[#23384F]' : 'bg-white border-neutral-200'
          }`}
        >
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#C8102E] font-telugu">
              <MapPin className="w-3.5 h-3.5" />
              <span>నా ప్రాంతం</span>
            </p>
            <p className="text-sm font-semibold mt-1 truncate font-telugu">
              {locationBreadcrumb || 'తెలంగాణ · ఆంధ్రప్రదేశ్ (అన్నీ)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onChangeLocation}
            className={`px-3 py-1.5 text-xs font-semibold rounded-[4px] border shrink-0 font-telugu ${
              dark
                ? 'border-[#23384F] text-slate-200 hover:border-[#C8102E]'
                : 'border-neutral-300 text-neutral-800 hover:bg-neutral-50'
            }`}
          >
            మార్చు
          </button>
        </section>

        {/* Display settings */}
        <section
          className={`rounded-lg border p-4 space-y-4 ${
            dark ? 'bg-[#0D1B2A] border-[#23384F]' : 'bg-white border-neutral-200'
          }`}
        >
          <h3 className="text-sm font-bold text-[#C8102E] font-telugu">చదివే సెట్టింగ్స్</h3>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {dark ? (
                <Moon className="w-4 h-4 text-[#C8102E]" />
              ) : (
                <Sun className="w-4 h-4 text-[#C8102E]" />
              )}
              <span className="text-sm font-semibold font-telugu">డార్క్ థీమ్</span>
            </div>
            <ToggleSwitch checked={dark} onToggle={onToggleDark} />
          </div>

          <div className={`border-t pt-3.5 ${dark ? 'border-[#23384F]' : 'border-neutral-200'}`}>
            <p
              className={`text-xs font-semibold mb-2 font-telugu ${
                dark ? 'text-slate-400' : 'text-neutral-500'
              }`}
            >
              వార్తలు చూసే విధానం
            </p>
            <div className="grid grid-cols-2 gap-2">
              <ChoiceBtn
                dark={dark}
                active={prefs.readingMode === 'swipe'}
                label="స్వైప్ మోడ్"
                onClick={() => onSetReadingMode('swipe')}
              />
              <ChoiceBtn
                dark={dark}
                active={prefs.readingMode === 'feed'}
                label="ఫీడ్ మోడ్"
                onClick={() => onSetReadingMode('feed')}
              />
            </div>
          </div>

          <div className={`border-t pt-3.5 ${dark ? 'border-[#23384F]' : 'border-neutral-200'}`}>
            <p
              className={`flex items-center gap-1.5 text-xs font-semibold mb-2 font-telugu ${
                dark ? 'text-slate-400' : 'text-neutral-500'
              }`}
            >
              <Type className="w-3.5 h-3.5 text-[#C8102E]" />
              <span>తెలుగు అక్షరాల పరిమాణం</span>
            </p>
            <div className="grid grid-cols-3 gap-2">
              {FONT_SIZE_OPTIONS.map((opt) => (
                <ChoiceBtn
                  key={opt.id}
                  dark={dark}
                  active={prefs.fontSize === opt.id}
                  label={opt.labelTe}
                  onClick={() => onSetFontSize(opt.id)}
                />
              ))}
            </div>
          </div>

          <div className={`border-t pt-3.5 ${dark ? 'border-[#23384F]' : 'border-neutral-200'}`}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <p
                className={`flex items-center gap-1.5 text-xs font-semibold font-telugu ${
                  dark ? 'text-slate-400' : 'text-neutral-500'
                }`}
              >
                <Type className="w-3.5 h-3.5 text-[#C8102E]" />
                <span>తెలుగు అక్షరాల శైలి (Telugu Font)</span>
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onSetFontFamily('auto')}
                aria-pressed={prefs.fontFamily === 'auto'}
                className={`w-full py-2 px-3 rounded-[4px] border text-left flex items-center justify-between gap-2 transition-colors ${
                  prefs.fontFamily === 'auto'
                    ? 'bg-[#C8102E] border-[#C8102E] text-white'
                    : dark
                      ? 'bg-[#132436] border-[#23384F] text-slate-200 hover:border-[#3A5675]'
                      : 'bg-neutral-50 border-neutral-200 text-neutral-800 hover:border-neutral-300'
                }`}
              >
                <span className="text-xs font-bold font-telugu">ఆటో (వార్త / డిఫాల్ట్)</span>
                <span
                  className={`text-[10.5px] ${
                    prefs.fontFamily === 'auto'
                      ? 'text-white/85'
                      : dark
                        ? 'text-slate-400'
                        : 'text-neutral-500'
                  }`}
                >
                  Auto
                </span>
              </button>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {TELUGU_FONTS.map((font) => {
                  const active = prefs.fontFamily === font.id;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => onSetFontFamily(font.id)}
                      aria-pressed={active}
                      className={`p-2 rounded-[4px] border text-left transition-colors min-w-0 ${
                        active
                          ? dark
                            ? 'bg-[#3A1219] border-[#C8102E] text-white'
                            : 'bg-[#FDECEF] border-[#C8102E] text-[#111315]'
                          : dark
                            ? 'bg-[#132436] border-[#23384F] text-slate-200 hover:border-[#3A5675]'
                            : 'bg-neutral-50 border-neutral-200 text-neutral-800 hover:border-neutral-300'
                      }`}
                    >
                      <p className={`text-[13px] font-bold leading-snug truncate font-telugu ${font.cssClass}`}>
                        ఆధ్య న్యూస్
                      </p>
                      <p
                        className={`text-[10.5px] font-semibold truncate mt-0.5 ${
                          active
                            ? 'text-[#C8102E]'
                            : dark
                              ? 'text-slate-300'
                              : 'text-neutral-700'
                        }`}
                      >
                        {font.labelEn}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Notification preferences */}
        <section
          className={`rounded-lg border p-4 space-y-3 ${
            dark ? 'bg-[#0D1B2A] border-[#23384F]' : 'bg-white border-neutral-200'
          }`}
        >
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#C8102E] font-telugu">
            <Bell className="w-4 h-4" />
            <span>నోటిఫికేషన్ ఎంపికలు</span>
          </h3>
          <div className={`divide-y ${dark ? 'divide-[#23384F]' : 'divide-neutral-200'}`}>
            {NOTIF_ROWS.map((row) => (
              <div key={row.key} className="py-2.5 flex items-center justify-between gap-3">
                <span className="text-sm font-medium font-telugu">{row.labelTe}</span>
                <ToggleSwitch
                  checked={prefs.notifications[row.key]}
                  onToggle={() => onToggleNotification(row.key)}
                />
              </div>
            ))}
          </div>
          <div className={`pt-2.5 border-t space-y-1.5 ${dark ? 'border-[#23384F]' : 'border-neutral-200'}`}>
            <p className={`text-[11px] font-semibold font-telugu ${dark ? 'text-slate-400' : 'text-neutral-500'}`}>
              Android FCM టాపిక్ సబ్‌స్క్రిప్షన్లు
            </p>
            <div className="flex flex-wrap gap-1.5">
              {buildActiveFcmTopics(prefs).map((topic) => (
                <span
                  key={topic.slug}
                  className={`px-2 py-0.5 text-[10.5px] font-mono rounded-[3px] border ${
                    dark
                      ? 'bg-[#132436] border-[#23384F] text-slate-300'
                      : 'bg-neutral-50 border-neutral-200 text-neutral-700'
                  }`}
                >
                  {topic.slug}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Saved bookmarks */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-bold font-telugu">
              <Bookmark className="w-4 h-4 text-[#C8102E]" />
              <span>సేవ్ చేసిన వార్తలు ({savedBookmarks.length})</span>
            </h3>
            {isSignedIn && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                  dark ? 'text-slate-400' : 'text-neutral-500'
                }`}
              >
                <Cloud className="w-3.5 h-3.5 text-[#C8102E]" />
                {bookmarksSyncing ? 'Syncing...' : 'Firebase synced'}
              </span>
            )}
          </div>
          {savedBookmarks.length === 0 ? (
            <div
              className={`rounded-lg border p-4 text-xs font-telugu ${
                dark
                  ? 'bg-[#0D1B2A] border-[#23384F] text-slate-400'
                  : 'bg-white border-neutral-200 text-neutral-500'
              }`}
            >
              మీరు ఇంకా ఏ వార్తను బుక్‌మార్క్ చేయలేదు. హోమ్ స్క్రీన్‌లో &lsquo;సేవ్&rsquo; బటన్ నొక్కండి.
            </div>
          ) : (
            <div className="space-y-2">
              {savedBookmarks.map((item) => (
                <div
                  key={`bm_${item.newsId}`}
                  className={`w-full rounded-[6px] border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                    dark
                      ? 'bg-[#0D1B2A] border-[#23384F]'
                      : 'bg-white border-neutral-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenBookmark(item.newsId)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="text-[11px] font-bold text-[#C8102E] font-telugu">
                      {item.categoryName || 'తాజా వార్తలు'}
                      {item.syncedToCloud ? ' · క్లౌడ్' : ''}
                    </p>
                    <p className="text-sm font-semibold line-clamp-2 font-telugu">
                      {item.headline}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(item.newsId)}
                    aria-label="Remove bookmark"
                    className={`p-1.5 rounded-[4px] shrink-0 ${
                      dark
                        ? 'text-slate-400 hover:text-[#C8102E]'
                        : 'text-neutral-400 hover:text-[#C8102E]'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenBookmark(item.newsId)}
                    aria-label="Open saved article"
                    className="p-1 shrink-0 opacity-60"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Android Studio Phase 3 source & app tools */}
        <section
          className={`rounded-lg border p-4 space-y-3 ${
            dark ? 'bg-[#0D1B2A] border-[#23384F]' : 'bg-white border-neutral-200'
          }`}
        >
          <div>
            <h3 className="text-sm font-bold">Android Studio Project — Phase 3</h3>
            <p className={`text-xs mt-1 leading-relaxed ${dark ? 'text-slate-400' : 'text-neutral-600'}`}>
              Native Kotlin + Jetpack Compose source (<span className="font-mono">com.aadhyanews.telugu</span>) with Media3 short-video reels, Live TV (HLS &amp; YouTube Live), FCM topic sync &amp; deep links, 5-level hyperlocal news, onboarding, and Firebase bookmarks. Open in Android Studio to compile and add <span className="font-mono">app/google-services.json</span>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={ANDROID_ZIP_URL}
              download={ANDROID_ZIP_FILENAME}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#C8102E] hover:bg-[#9E0B23] text-white rounded-[4px] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Android (.zip)</span>
            </a>
            <PWAInstallButton variant="secondary" label="Install App" />
            <button
              type="button"
              onClick={onReplayOnboarding}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-[4px] border ${
                dark
                  ? 'border-[#23384F] text-slate-200 hover:border-[#C8102E]'
                  : 'border-neutral-300 text-neutral-800 hover:bg-neutral-50'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Onboarding</span>
            </button>
            <button
              type="button"
              onClick={onReplaySplash}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-[4px] border ${
                dark
                  ? 'border-[#23384F] text-slate-200 hover:border-[#C8102E]'
                  : 'border-neutral-300 text-neutral-800 hover:bg-neutral-50'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>Splash</span>
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-[4px] border ${
                dark
                  ? 'border-[#23384F] text-slate-200 hover:border-[#C8102E]'
                  : 'border-neutral-300 text-neutral-800 hover:bg-neutral-50'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#C8102E]" />
              <span>Admin Desk</span>
            </button>
          </div>
        </section>

        <p className={`text-center text-xs pt-2 ${dark ? 'text-slate-500' : 'text-neutral-400'}`}>
          AADHYA NEWS · {WEBSITE_HOST} · Phase 3
        </p>
      </div>
    </div>
  );
}

function ToggleSwitch({ checked, onToggle }: { checked: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`w-11 h-6 rounded-[4px] p-0.5 transition-colors flex items-center shrink-0 ${
        checked ? 'bg-[#C8102E] justify-end' : 'bg-neutral-300 justify-start'
      }`}
    >
      <span className="w-5 h-5 rounded-[3px] bg-white shadow-sm block" />
    </button>
  );
}

function ChoiceBtn({
  dark,
  active,
  label,
  onClick,
}: {
  dark: boolean;
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`py-2 px-2 text-xs font-semibold rounded-[4px] border transition-colors font-telugu ${
        active
          ? 'bg-[#C8102E] border-[#C8102E] text-white'
          : dark
            ? 'bg-[#132436] border-[#23384F] text-slate-200'
            : 'bg-neutral-50 border-neutral-200 text-neutral-800'
      }`}
    >
      {label}
    </button>
  );
}

export function SwipeSkeleton({ dark }: { dark: boolean }) {
  const pulse = dark ? 'bg-[#132436]' : 'bg-neutral-200/80';
  return (
    <div className="h-full w-full flex justify-center">
      <div
        className={`h-full w-full max-w-[468px] p-4 flex flex-col gap-3.5 ${
          dark ? 'bg-[#0D1B2A]' : 'bg-white'
        }`}
      >
        <div className={`h-[39%] rounded-lg animate-pulse ${pulse}`} />
        <div className={`h-4 w-28 rounded animate-pulse ${pulse}`} />
        <div className={`h-6 w-full rounded animate-pulse ${pulse}`} />
        <div className={`h-6 w-4/5 rounded animate-pulse ${pulse}`} />
        <div className={`h-4 w-full rounded animate-pulse mt-1 ${pulse}`} />
        <div className={`h-4 w-full rounded animate-pulse ${pulse}`} />
        <div className={`h-4 w-3/4 rounded animate-pulse ${pulse}`} />
        <div className={`mt-auto h-10 w-full rounded animate-pulse ${pulse}`} />
      </div>
    </div>
  );
}

export function FeedSkeleton({ dark }: { dark: boolean }) {
  const pulse = dark ? 'bg-[#132436]' : 'bg-neutral-200/80';
  return (
    <div className="max-w-[960px] mx-auto p-4 space-y-4">
      <div className={`h-48 w-full rounded-lg animate-pulse ${pulse}`} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex gap-3">
            <div className={`w-28 h-20 rounded-md shrink-0 animate-pulse ${pulse}`} />
            <div className="flex-1 space-y-2 py-1">
              <div className={`h-3 w-20 rounded animate-pulse ${pulse}`} />
              <div className={`h-4 w-full rounded animate-pulse ${pulse}`} />
              <div className={`h-4 w-3/4 rounded animate-pulse ${pulse}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
