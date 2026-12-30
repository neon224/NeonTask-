import React, { useEffect } from "react";
import { X } from "lucide-react";

interface ProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
}

export const ProgressRing: React.FC<ProgressRingProps> = ({
  percent,
  size = 56,
  strokeWidth = 5,
  color = "#60A5FA",
  label,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const [displayed, setDisplayed] = React.useState(0);

  useEffect(() => {
    const id = requestAnimationFrame(() => setDisplayed(clamped));
    return () => cancelAnimationFrame(id);
  }, [clamped]);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - displayed / 100);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-label={label ?? `${clamped}% progress`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255, 255, 255, 0.1)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <span className="absolute text-xs font-mono font-medium tabular-nums text-white">
        {clamped}%
      </span>
    </div>
  );
};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = "max-w-lg",
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#101218]/95 backdrop-blur-2xl border border-white/[0.11] shadow-[0_24px_70px_rgba(0,0,0,0.65)] overflow-hidden animate-view-in`}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5" />
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-white/[0.08]">
          <div className="min-w-0">
            <h3 id="modal-heading" className="text-lg font-semibold text-white truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full border border-white/[0.16] text-white/80 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
};

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  destructive = false,
}) => (
  <Modal open={open} onClose={onClose} title={title} maxWidthClass="max-w-md">
    <p className="text-sm text-zinc-300 leading-relaxed">{description}</p>
    <div className="flex items-center justify-end gap-2.5 mt-6">
      <button
        type="button"
        onClick={onClose}
        className="btn-glass px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0"
      >
        Cancel
      </button>
      <button
        type="button"
        onClick={() => {
          onConfirm();
          onClose();
        }}
        className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
          destructive
            ? "bg-rose-500 text-white hover:bg-rose-400"
            : "btn-royal"
        }`}
      >
        {confirmLabel}
      </button>
    </div>
  </Modal>
);

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}) => (
  <div className="glass-card rounded-3xl px-6 py-10 text-center flex flex-col items-center">
    {icon && (
      <div className="w-12 h-12 rounded-2xl bg-blue-500/15 border border-blue-400/20 text-blue-300 flex items-center justify-center mb-3">
        {icon}
      </div>
    )}
    <h4 className="text-base font-semibold text-white">{title}</h4>
    <p className="text-sm text-zinc-400 mt-1.5 max-w-md leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="btn-royal mt-5 px-5 py-2.5 text-sm whitespace-nowrap shrink-0"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const ToastBanner: React.FC<{
  message: string | null;
  tone?: "info" | "error" | "success";
  onDismiss: () => void;
}> = ({ message, tone = "info", onDismiss }) => {
  if (!message) return null;
  const toneClass =
    tone === "error"
      ? "bg-rose-950/95 border-rose-500/40 text-rose-100"
      : tone === "success"
      ? "bg-[#111726]/95 border-blue-400/40 text-white"
      : "bg-[#111319]/95 border-white/15 text-white";
  return (
    <div
      role="status"
      className={`animate-toast-in fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:max-w-md z-50 flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border shadow-2xl backdrop-blur-xl text-sm ${toneClass}`}
    >
      <span className="leading-snug">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="p-1 rounded-full opacity-80 hover:opacity-100 shrink-0"
        aria-label="Dismiss notification"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
