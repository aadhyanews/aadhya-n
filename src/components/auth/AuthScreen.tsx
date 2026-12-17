import React from 'react';
import { LogOut, Newspaper, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { GENERATED_ASSETS } from '../../config/schema';
import { BrandLogoImg, BrandMark, BTN_PRIMARY, BTN_SECONDARY, SafeImage } from '../ui/Primitives';
import { PWAInstallButton } from '../ui/PWAInstallButton';

export function AuthScreen({ onOpenReader }: { onOpenReader?: () => void } = {}) {
  const {
    user,
    profile,
    authError,
    signingIn,
    signInWithGoogle,
    signOutUser,
    refreshProfile,
  } = useAuth();

  if (user && profile) {
    return (
      <div className="min-h-screen bg-[#F8F8F7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-neutral-200 rounded-lg p-7 space-y-5">
          <BrandMark />
          <div className="space-y-2 pt-2 border-t border-neutral-200">
            <h1 className="text-xl font-bold text-neutral-900">
              {profile.status === 'suspended' ? 'Account suspended' : 'Access awaiting approval'}
            </h1>
            <p className="text-sm text-neutral-600 leading-relaxed">
              Signed in as <span className="font-medium text-neutral-900">{profile.email}</span>.{' '}
              {profile.status === 'suspended'
                ? 'Your editorial dashboard access has been suspended by an administrator.'
                : 'Your account has been registered with pending viewer status. Ask an AADHYA NEWS administrator to assign your Reporter, Editor, or Admin role in User Management.'}
            </p>
          </div>
          <div className="text-xs text-neutral-500 flex items-center gap-2">
            <span>Role: {profile.role}</span>
            <span aria-hidden="true">·</span>
            <span>Status: {profile.status}</span>
          </div>
          <div className="flex items-center gap-2.5 pt-2">
            <button type="button" onClick={() => void refreshProfile()} className={BTN_SECONDARY}>
              <RefreshCw className="w-3.5 h-3.5" />
              Check again
            </button>
            <button type="button" onClick={() => void signOutUser()} className={BTN_PRIMARY}>
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white grid grid-cols-1 lg:grid-cols-12 items-stretch">
      <div className="lg:col-span-6 xl:col-span-7 relative min-h-[280px] lg:min-h-screen bg-neutral-950 overflow-hidden">
        <SafeImage
          src={GENERATED_ASSETS.authHero}
          alt="AADHYA NEWS editorial broadcast desk"
          className="w-full h-full object-cover"
          fallbackLabel="AADHYA NEWS"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15" />
        <div className="absolute inset-x-0 bottom-0 p-8 lg:p-12 text-white space-y-4 max-w-2xl">
          <BrandLogoImg className="w-16 h-16 sm:w-20 sm:h-20 ring-1 ring-white/25 shadow-xl" />
          <div className="space-y-2.5">
            <p className="font-telugu text-lg font-semibold text-white/90">ఆధ్య న్యూస్ ఎడిటోరియల్ డెస్క్</p>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight leading-tight">
              Central newsroom console for Telugu reporting, live broadcast, and mobile publishing.
            </h2>
          </div>
          <p className="text-sm text-white/80 leading-relaxed max-w-xl">
            Manage breaking bulletins, regional mandal-level coverage, reporter approvals, video streams, and app settings connected directly to Firebase Firestore.
          </p>
        </div>
      </div>

      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between p-8 sm:p-12 lg:p-14 bg-white">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <BrandMark />
          <div className="flex items-center gap-2">
            {onOpenReader && (
              <button type="button" onClick={onOpenReader} className={BTN_SECONDARY}>
                <Newspaper className="w-3.5 h-3.5" />
                Reader App
              </button>
            )}
            <PWAInstallButton variant="secondary" label="Install App" />
          </div>
        </div>

        <div className="my-auto py-12 max-w-sm w-full mx-auto space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
              Sign in to Admin Desk
            </h1>
            <p className="text-sm text-neutral-600 leading-relaxed">
              Use your verified Google account. Permissions are validated server-side and enforced by Firestore security rules.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-3.5 rounded-md border border-[#C4161C]/30 bg-[#FDF2F2] text-xs text-[#991015] leading-relaxed"
            >
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            disabled={signingIn}
            className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold text-white bg-[#C4161C] hover:bg-[#A11015] rounded-md transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.92 2.29-1.97 2.99v2.48h3.18c1.86-1.71 2.94-4.24 2.94-7.24 0-.69-.06-1.36-.24-1.21z"
              />
              <path
                fill="currentColor"
                d="M12.17 22c2.66 0 4.89-.88 6.52-2.45l-3.18-2.48c-.88.59-2.01.94-3.34.94-2.57 0-4.74-1.73-5.52-4.06H3.36v2.55C4.98 19.72 8.31 22 12.17 22z"
              />
              <path
                fill="currentColor"
                d="M6.65 13.95a5.88 5.88 0 0 1 0-3.9V7.5H3.36a9.99 9.99 0 0 0 0 9l3.29-2.55z"
              />
              <path
                fill="currentColor"
                d="M12.17 5.99c1.45 0 2.75.5 3.77 1.48l2.83-2.83C17.05 3.04 14.83 2 12.17 2 8.31 2 4.98 4.28 3.36 7.5l3.29 2.55c.78-2.33 2.95-4.06 5.52-4.06z"
              />
            </svg>
            {signingIn ? 'Signing in...' : 'Continue with Google'}
          </button>

          <div className="pt-5 border-t border-neutral-200 flex items-start gap-2.5 text-xs text-neutral-500 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-neutral-700 shrink-0 mt-0.5" />
            <span>
              Role-based access controls separate Field Reporters, Desk Editors, and Administrators. Every publish, edit, and delete action is recorded in the audit log.
            </span>
          </div>
        </div>

        <p className="text-xs text-neutral-400">
          AADHYA NEWS · Telugu Digital Newsroom
        </p>
      </div>
    </div>
  );
}
