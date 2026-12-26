import React, { useEffect } from 'react';
import { X, AlertCircle, CheckCircle2, FolderOpen } from 'lucide-react';
import { PreparationStatus, ReviewStatus } from '../../types/models';
import { PREP_STATUS_META, REVIEW_STATUS_META } from '../../lib/statusHelpers';

export const ONEUP_LOGO_URL = '/assets/aistudio/image_4466c37b.png';

export function OneupLogo({ className = 'h-8' }: { className?: string }) {
  return (
    <img
      src={ONEUP_LOGO_URL}
      alt="ONEUP Company Limited"
      className={`${className} w-auto object-contain select-none`}
      referrerPolicy="no-referrer"
    />
  );
}

/**
 * Clean unboxed typographic status text (Zero-pill discipline).
 */
export function ReviewStatusText({ status, showEn = false }: { status: ReviewStatus; showEn?: boolean }) {
  const meta = REVIEW_STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${meta.textClass}`}>
      <span>{meta.labelTh}</span>
      {showEn && <span className="text-[#A6A497] font-normal">/ {meta.labelEn}</span>}
    </span>
  );
}

export function PrepStatusText({ status }: { status: PreparationStatus }) {
  const meta = PREP_STATUS_META[status];
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${meta.textClass}`}>
      {meta.labelTh}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between pb-6 mb-6 hairline-b">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-xs font-medium text-[#6E6C62] mb-1.5 tracking-wide">
            {eyebrow}
          </p>
        )}
        <h1 className="font-[var(--font-display)] text-2xl md:text-3xl font-semibold tracking-tight text-[#141413] text-balance">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-[#57554E] mt-1.5 max-w-2xl leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      )}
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
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center bg-white hairline rounded-sm">
      <FolderOpen className="w-8 h-8 text-[#A6A497] mb-3" strokeWidth={1.5} />
      <h3 className="text-sm font-semibold text-[#141413]">{title}</h3>
      <p className="text-xs text-[#6E6C62] mt-1 max-w-sm leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const sizeClass = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-5xl',
  }[size];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#141413]/45 backdrop-blur-[2px] p-0 md:p-6"
      onClick={onClose}
    >
      <div
        className={`w-full ${sizeClass} bg-white md:rounded-sm rounded-t-xl max-h-[90vh] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 md:px-6 py-4 hairline-b shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#141413] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#6E6C62] mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="min-h-[36px] min-w-[36px] -mr-2 flex items-center justify-center text-[#6E6C62] hover:text-[#141413] hover:bg-[#EFECE5] rounded-sm transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 md:px-6 py-5 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function SlideDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/40 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 hairline-b shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#141413] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#6E6C62] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="min-h-[36px] min-w-[36px] -mr-2 flex items-center justify-center text-[#6E6C62] hover:text-[#141413] hover:bg-[#EFECE5] rounded-sm transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function Toast({
  message,
  type = 'success',
  onDismiss,
}: {
  message: string | null;
  type?: 'success' | 'error';
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onDismiss, 3200);
    return () => clearTimeout(t);
  }, [message, onDismiss]);

  if (!message) return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-[60] max-w-sm bg-[#141413] text-white px-4 py-3 rounded-sm flex items-center gap-3 text-sm">
      {type === 'success' ? (
        <CheckCircle2 className="w-4 h-4 text-[#9FD0B4] shrink-0" />
      ) : (
        <AlertCircle className="w-4 h-4 text-[#F3B0A8] shrink-0" />
      )}
      <span className="leading-snug">{message}</span>
    </div>
  );
}

export function SafeProjectImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden bg-[#EFECE5] ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
    </div>
  );
}
