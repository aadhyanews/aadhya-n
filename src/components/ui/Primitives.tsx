import React, { useEffect, useState } from 'react';
import { X, ImageOff, AlertTriangle } from 'lucide-react';
import { DEFAULT_LOGO_URL } from '../../config/schema';
import { useBranding } from '../../contexts/BrandingContext';
import { safeUrl } from '../../lib/sanitize';
import type { LogoShape } from '../../types';

export function BrandLogoImg({
  src,
  shape,
  alt = 'AADHYA NEWS logo',
  className = 'w-8 h-8',
}: {
  src?: string | null;
  shape?: LogoShape;
  alt?: string;
  className?: string;
}) {
  const { branding } = useBranding();
  const resolvedSrc = safeUrl(src ?? branding.logoUrl) || DEFAULT_LOGO_URL;
  const resolvedShape = shape ?? branding.logoShape;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  const radiusCls = resolvedShape === 'square' ? 'rounded-none' : 'rounded';

  if (failed) {
    return (
      <svg
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label={alt}
        className={`shrink-0 ${radiusCls} ${className}`}
      >
        <rect width="32" height="32" rx={resolvedShape === 'square' ? 0 : 6} fill="#C4161C" />
        <path
          d="M16 7L24 25H20.2L18.6 21.1H13.4L11.8 25H8L16 7ZM17.4 18.1L16 14.4L14.6 18.1H17.4Z"
          fill="#FFFFFF"
        />
        <rect x="8" y="26.5" width="16" height="1.8" fill="#FFFFFF" fillOpacity="0.85" />
      </svg>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden bg-black shrink-0 ${radiusCls} ${className}`}
    >
      <img
        src={resolvedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
    </span>
  );
}

export function BrandMark({
  compact = false,
  size = 'md',
}: {
  compact?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const boxCls =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-8 h-8';
  const textCls =
    size === 'sm' ? 'text-[14px]' : size === 'lg' ? 'text-[18px]' : 'text-[15px]';

  return (
    <span className="inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap">
      <BrandLogoImg className={boxCls} />
      {!compact && (
        <span className={`${textCls} font-extrabold tracking-tight text-[#111315] whitespace-nowrap`}>
          AADHYA <span className="text-[#C4161C]">NEWS</span>
        </span>
      )}
    </span>
  );
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel = 'No media',
}: {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}) {
  const [failed, setFailed] = useState(false);
  const valid = safeUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [valid]);

  if (!valid || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-neutral-100 text-neutral-400 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="w-5 h-5 mb-1" />
        <span className="text-[11px] font-medium px-2 text-center truncate max-w-full">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={valid}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function FallbackImage({
  src,
  fallbackSrc = DEFAULT_LOGO_URL,
  alt,
  className = '',
  fallbackClassName = '',
  loading,
  ariaHidden,
}: {
  src?: string | null;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  fallbackClassName?: string;
  loading?: 'lazy' | 'eager';
  ariaHidden?: boolean;
}) {
  const valid = safeUrl(src);
  const [stage, setStage] = useState<'primary' | 'fallback' | 'empty'>(valid ? 'primary' : 'fallback');

  useEffect(() => {
    setStage(valid ? 'primary' : fallbackSrc ? 'fallback' : 'empty');
  }, [valid, fallbackSrc]);

  if (stage === 'empty' || (!valid && !fallbackSrc)) {
    return (
      <div
        aria-hidden={ariaHidden}
        className={`flex items-center justify-center bg-neutral-900 text-neutral-500 ${fallbackClassName || className}`}
      >
        <ImageOff className="w-5 h-5 opacity-70" />
      </div>
    );
  }

  const activeSrc = stage === 'primary' && valid ? valid : fallbackSrc;
  const activeCls = stage === 'primary' && valid ? className : fallbackClassName || className;

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading={loading}
      aria-hidden={ariaHidden}
      referrerPolicy="no-referrer"
      onError={() => {
        setStage((prev) => (prev === 'primary' && fallbackSrc ? 'fallback' : 'empty'));
      }}
      className={activeCls}
    />
  );
}

const STATUS_STYLE: Record<string, { label: string; tone: string }> = {
  published: { label: 'Published', tone: 'text-emerald-700' },
  approved: { label: 'Approved', tone: 'text-emerald-700' },
  active: { label: 'Active', tone: 'text-emerald-700' },
  sent: { label: 'Sent', tone: 'text-emerald-700' },
  live: { label: 'Live', tone: 'text-[#C4161C]' },
  pending: { label: 'Pending Review', tone: 'text-amber-700' },
  editor_reviewed: { label: 'Editor Reviewed', tone: 'text-sky-700' },
  scheduled: { label: 'Scheduled', tone: 'text-amber-700' },
  queued: { label: 'Queued', tone: 'text-amber-700' },
  paused: { label: 'Paused', tone: 'text-amber-700' },
  converted: { label: 'Converted to News', tone: 'text-emerald-700' },
  rejected: { label: 'Rejected', tone: 'text-[#C4161C]' },
  suspended: { label: 'Suspended', tone: 'text-[#C4161C]' },
  failed: { label: 'Failed', tone: 'text-[#C4161C]' },
  draft: { label: 'Draft', tone: 'text-neutral-600' },
  unpublished: { label: 'Unpublished', tone: 'text-neutral-600' },
  inactive: { label: 'Inactive', tone: 'text-neutral-500' },
  closed: { label: 'Closed', tone: 'text-neutral-500' },
  ended: { label: 'Ended', tone: 'text-neutral-500' },
  offline: { label: 'Offline', tone: 'text-neutral-500' },
};

export function StatusText({ status, className = '' }: { status: string; className?: string }) {
  const entry = STATUS_STYLE[status] || { label: status, tone: 'text-neutral-700' };
  return (
    <span className={`text-xs font-semibold whitespace-nowrap ${entry.tone} ${className}`}>
      {entry.label}
    </span>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-neutral-200">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">{title}</h1>
        {description && (
          <p className="mt-1 text-sm text-neutral-600 max-w-2xl leading-relaxed">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2.5 shrink-0 flex-wrap">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-neutral-200 rounded-lg py-14 px-6 text-center">
      <h3 className="text-base font-semibold text-neutral-900">{title}</h3>
      <p className="mt-1.5 text-sm text-neutral-600 max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
      <div className="divide-y divide-neutral-200">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="grid gap-4 px-4 py-3.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: cols }).map((__, cIdx) => (
              <div key={cIdx} className="h-4 bg-neutral-100 rounded animate-pulse" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} bg-white border border-neutral-200 rounded-lg shadow-xl flex flex-col max-h-[90vh]`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-neutral-200 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-neutral-900">{title}</h2>
            {subtitle && <p className="text-xs text-neutral-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1 text-neutral-500 hover:text-neutral-900 rounded-md hover:bg-neutral-100 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-neutral-200 bg-neutral-50 rounded-b-lg shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      maxWidth="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-md hover:bg-neutral-50 transition-colors whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-4 py-2 text-sm font-medium text-white rounded-md transition-colors whitespace-nowrap disabled:opacity-60 ${
              destructive ? 'bg-[#C4161C] hover:bg-[#A11015]' : 'bg-neutral-900 hover:bg-neutral-800'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-3">
        {destructive && <AlertTriangle className="w-5 h-5 text-[#C4161C] shrink-0 mt-0.5" />}
        <p className="text-sm text-neutral-700 leading-relaxed">{message}</p>
      </div>
    </Modal>
  );
}

export function Field({
  label,
  required,
  hint,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-neutral-800">
        {label}
        {required && <span className="text-[#C4161C] ml-0.5">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-neutral-500">{hint}</p>}
      {error && <p className="text-[11px] text-[#C4161C] font-medium">{error}</p>}
    </div>
  );
}

export const INPUT_CLS =
  'w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#C4161C]/20 focus:border-[#C4161C] transition-colors';

export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#C4161C] rounded-md hover:bg-[#A11015] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4161C]/40 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60';

export const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium text-neutral-800 bg-white border border-neutral-300 rounded-md hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400/30 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60';

export const BTN_GHOST =
  'inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-neutral-700 rounded-md hover:bg-neutral-100 hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50';
