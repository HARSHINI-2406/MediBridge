import { cn, getInitials } from '@/utils/cn';
import type { ReactNode } from 'react';

export function Avatar({ name, size = 'md', className }: { name?: string | null; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-base',
    xl: 'h-20 w-20 text-xl',
  };
  return (
    <div
      aria-label={name || 'User avatar'}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-[#E8F1EC] font-display font-bold text-[#165251] ring-1 ring-[#DCE4E0]',
        sizes[size],
        className,
      )}
    >
      {getInitials(name)}
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  APPROVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  COMPLETED: 'bg-teal-50 text-teal-800 border-teal-200',
  RESOLVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  SENT: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  PENDING_VERIFICATION: 'bg-amber-50 text-amber-800 border-amber-200',
  UNDER_REVIEW: 'bg-sky-50 text-sky-800 border-sky-200',
  IN_PROGRESS: 'bg-sky-50 text-sky-800 border-sky-200',
  IN_REVIEW: 'bg-sky-50 text-sky-800 border-sky-200',
  SUBMITTED: 'bg-sky-50 text-sky-800 border-sky-200',
  OPEN: 'bg-amber-50 text-amber-800 border-amber-200',
  CANCELLED: 'bg-slate-100 text-slate-700 border-slate-200',
  DISMISSED: 'bg-slate-100 text-slate-700 border-slate-200',
  NO_SHOW: 'bg-slate-100 text-slate-700 border-slate-200',
  REJECTED: 'bg-rose-50 text-rose-800 border-rose-200',
  SUSPENDED: 'bg-rose-50 text-rose-800 border-rose-200',
  FAILED: 'bg-rose-50 text-rose-800 border-rose-200',
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide',
        style,
        className,
      )}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-card flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F1EC] text-[#1F6E6C]">
        {icon}
      </div>
      <h3 className="font-display text-base font-semibold text-[#17211F]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#52635F]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadingSpinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-sm text-[#52635F]">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#DCE4E0] border-t-[#1F6E6C]" />
      <span>{label}</span>
    </div>
  );
}
