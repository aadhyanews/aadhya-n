import React, { useState } from 'react';
import { Check, Copy, Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import { BrandLogoImg, BTN_PRIMARY, BTN_SECONDARY, Modal } from './Primitives';

export function PWAInstallButton({
  variant = 'secondary',
  label = 'Install App',
  className = '',
}: {
  variant?: 'secondary' | 'primary' | 'compact';
  label?: string;
  className?: string;
}) {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInIframe, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [installing, setInstalling] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      setInstalling(true);
      try {
        await install();
      } finally {
        setInstalling(false);
      }
      return;
    }
    setGuideOpen(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be unavailable inside restricted contexts
    }
  };

  const btnCls =
    variant === 'primary'
      ? BTN_PRIMARY
      : variant === 'compact'
        ? 'inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-neutral-800 bg-white border border-neutral-300 rounded-md hover:bg-neutral-50 transition-colors whitespace-nowrap shrink-0'
        : BTN_SECONDARY;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={installing}
        className={`${btnCls} ${className}`}
        aria-label={label}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={variant === 'compact' ? 'hidden md:inline' : ''}>
          {installing ? 'Installing...' : label}
        </span>
      </button>

      <Modal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="Install AADHYA NEWS App"
        subtitle="Add the admin console to your home screen or desktop for one-tap access."
        maxWidth="max-w-md"
        footer={
          <button type="button" onClick={() => setGuideOpen(false)} className={BTN_PRIMARY}>
            Done
          </button>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3.5 p-3.5 bg-neutral-50 border border-neutral-200 rounded-md">
            <BrandLogoImg className="w-12 h-12" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-neutral-900">AADHYA NEWS Admin</p>
              <p className="text-xs text-neutral-500 font-telugu">ఆధ్య న్యూస్ · Standalone Web App</p>
            </div>
          </div>

          {isInIframe && (
            <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2 leading-relaxed">
              <p>
                You are currently viewing inside an embedded preview. Copy the app link below and open it directly in Chrome, Edge, or Safari to install it on your device.
              </p>
              {currentOrigin && (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={currentOrigin}
                    aria-label="App install URL"
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] font-mono bg-white border border-amber-300 rounded text-neutral-800"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-white border border-amber-300 rounded text-neutral-800 hover:bg-amber-100 whitespace-nowrap shrink-0"
                  >
                    {copied ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}
            </div>
          )}

          {isIOS ? (
            <ol className="space-y-2 text-sm text-neutral-700 list-decimal pl-5 leading-relaxed">
              <li>
                Open this app in <strong>Safari</strong> on your iPhone or iPad.
              </li>
              <li>
                Tap the <strong>Share</strong> icon in the browser toolbar.
              </li>
              <li>
                Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
              </li>
            </ol>
          ) : isAndroid ? (
            <ol className="space-y-2 text-sm text-neutral-700 list-decimal pl-5 leading-relaxed">
              <li>
                Open this app in <strong>Google Chrome</strong> on your Android phone.
              </li>
              <li>
                Tap the three-dot menu (<strong>⋮</strong>) in the top-right corner.
              </li>
              <li>
                Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>, then confirm.
              </li>
            </ol>
          ) : (
            <ol className="space-y-2 text-sm text-neutral-700 list-decimal pl-5 leading-relaxed">
              <li>
                Open this app in <strong>Chrome</strong> or <strong>Microsoft Edge</strong>.
              </li>
              <li>
                Click the <strong>Install</strong> icon inside the right side of the address bar (or open the browser menu).
              </li>
              <li>
                Choose <strong>Install AADHYA NEWS Admin</strong> to launch it in its own window.
              </li>
            </ol>
          )}
        </div>
      </Modal>
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-md border border-amber-700 bg-neutral-900 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Offline — showing cached app shell until connection returns.</span>
    </div>
  );
}
