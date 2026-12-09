import React, { useEffect } from 'react';
import { X, AlertTriangle } from 'lucide-react';

export function PageHeader({ title, subtitle, badge, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6 pb-4 border-b border-slate-200/70">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl sm:text-2xl font-bold text-[#1E293B] tracking-tight">{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="text-sm text-[#64748B] mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, tone = 'green', trend }) {
  const toneStyles = {
    green: 'bg-emerald-50 text-[#166534] ring-1 ring-emerald-200/70',
    emerald: 'bg-teal-50 text-[#059669] ring-1 ring-teal-200/70',
    lime: 'bg-lime-50 text-lime-700 ring-1 ring-lime-200/80',
    amber: 'bg-amber-50 text-[#F59E0B] ring-1 ring-amber-200/80',
    red: 'bg-red-50 text-[#DC2626] ring-1 ring-red-200/80',
    slate: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
  };

  const accentBorder = {
    green: 'border-l-[#166534]',
    emerald: 'border-l-[#059669]',
    lime: 'border-l-[#84CC16]',
    amber: 'border-l-[#F59E0B]',
    red: 'border-l-[#DC2626]',
    slate: 'border-l-slate-400',
  };

  return (
    <div
      className={`bg-white rounded-xl border border-slate-200/90 border-l-4 ${
        accentBorder[tone] || accentBorder.green
      } p-4 shadow-card hover:shadow-soft transition-all duration-150`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] truncate">{title}</p>
          <p className="text-2xl font-bold text-[#1E293B] mt-1 tabular-nums tracking-tight">{value}</p>
          {subtitle && <p className="text-xs text-[#64748B] mt-1 truncate">{subtitle}</p>}
          {trend && <div className="mt-1.5">{trend}</div>}
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-xl shrink-0 ${toneStyles[tone] || toneStyles.green}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}

export function ProgressBar({ value = 0, max = 100, tone = 'emerald', height = 'h-2' }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const barColors = {
    green: 'bg-[#166534]',
    emerald: 'bg-[#059669]',
    lime: 'bg-[#84CC16]',
    amber: 'bg-[#F59E0B]',
    red: 'bg-[#DC2626]',
    sky: 'bg-sky-600',
  };
  return (
    <div className={`w-full ${height} bg-slate-100 rounded-full overflow-hidden`}>
      <div
        className={`h-full rounded-full transition-all duration-300 ${barColors[tone] || barColors.emerald}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function SectionCard({ title, subtitle, icon: Icon, action, children, className = '' }) {
  return (
    <div className={`bg-white rounded-xl border border-slate-200/90 shadow-card overflow-hidden ${className}`}>
      {(title || action) && (
        <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {Icon && (
              <div className="p-1.5 rounded-lg bg-emerald-50 text-[#166534]">
                <Icon className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0">
              {title && <h2 className="text-sm sm:text-base font-semibold text-[#1E293B] truncate">{title}</h2>}
              {subtitle && <p className="text-xs text-[#64748B] mt-0.5 truncate">{subtitle}</p>}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </div>
  );
}

export function Badge({ children, variant = 'neutral', className = '' }) {
  const variants = {
    success: 'bg-emerald-50 text-[#166534] border-emerald-200',
    warning: 'bg-amber-50 text-amber-700 border-amber-200',
    danger: 'bg-red-50 text-[#DC2626] border-red-200',
    info: 'bg-sky-50 text-sky-700 border-sky-200',
    simulated: 'bg-violet-50 text-violet-700 border-violet-200',
    neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
        variants[variant] || variants.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
}

export function DataSourceBadge({ source }) {
  const map = {
    IOT: { label: 'LIVE IOT', variant: 'success' },
    SIMULATED: { label: 'SIMULATED', variant: 'simulated' },
    MANUAL: { label: 'MANUAL', variant: 'info' },
    SEEDED: { label: 'BASELINE SEED', variant: 'neutral' },
  };
  const cfg = map[source] || { label: source || 'UNKNOWN', variant: 'neutral' };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function Button({ children, variant = 'primary', size = 'md', loading = false, className = '', ...props }) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]/40 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99]';
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };
  const variants = {
    primary: 'bg-[#166534] hover:bg-[#14532d] text-white shadow-sm',
    secondary: 'bg-[#059669] hover:bg-[#047857] text-white shadow-sm',
    outline: 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 hover:border-slate-400',
    danger: 'bg-[#DC2626] hover:bg-red-700 text-white shadow-sm',
    ghost: 'text-slate-600 hover:bg-slate-100',
  };
  return (
    <button
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />}
      {children}
    </button>
  );
}

export function SkeletonGrid({ count = 4 }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 animate-pulse">
            <div className="h-3 bg-slate-200 rounded w-1/2 mb-3" />
            <div className="h-7 bg-slate-200 rounded w-1/3 mb-2" />
            <div className="h-2.5 bg-slate-100 rounded w-2/3" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5 h-64 animate-pulse">
          <div className="h-4 bg-slate-200 rounded w-1/3 mb-4" />
          <div className="h-44 bg-slate-100 rounded-lg" />
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 h-64 animate-pulse">
          <div className="h-4 bg-slate-200 rounded w-1/3 mb-4" />
          <div className="h-44 bg-slate-100 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="text-center py-12 px-4 bg-white rounded-xl border border-dashed border-slate-300">
      {Icon && (
        <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-50 text-[#166534] flex items-center justify-center mb-3 ring-1 ring-emerald-200/70">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-[#1E293B]">{title}</h3>
      {description && <p className="text-xs text-[#64748B] mt-1 max-w-md mx-auto leading-relaxed">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className={`bg-white rounded-2xl shadow-xl w-full ${maxWidth} border border-slate-200 overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#1E293B]">{title}</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirm', loading = false }) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="flex items-start gap-3">
        <div className="p-2.5 rounded-xl bg-red-50 text-[#DC2626] shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <p className="text-sm text-[#64748B] leading-relaxed">{message}</p>
      </div>
      <div className="flex justify-end gap-2 mt-6">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button variant="danger" loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}
