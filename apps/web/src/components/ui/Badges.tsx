'use client';

import {
  CATEGORY_META,
  PRIORITY_META,
  STATUS_META,
  type ComplaintCategory,
  type ComplaintPriority,
  type ComplaintStatus,
} from '@civicpulse/shared';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export function StatusBadge({ status, className }: { status: ComplaintStatus; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        meta.bgClass,
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
      {meta.label}
    </span>
  );
}

export function PriorityBadge({ priority, className }: { priority: ComplaintPriority; className?: string }) {
  const meta = PRIORITY_META[priority];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap font-mono',
        meta.bgClass,
        className
      )}
    >
      {meta.label}
    </span>
  );
}

export function CategoryBadge({ category, className }: { category: ComplaintCategory; className?: string }) {
  const meta = CATEGORY_META[category];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        meta.bgClass,
        className
      )}
    >
      <span className="h-2 w-2 rounded-sm shrink-0" style={{ backgroundColor: meta.color }} />
      {meta.label}
    </span>
  );
}

export function DemoNoticeBanner({ message }: { message?: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-md border border-amber-300/80 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
      <Info className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
      <span>
        <strong className="font-semibold">Demo dataset:</strong>{' '}
        {message ||
          'Showing clearly labelled sample records because no live PostgreSQL or Twilio production account is connected yet.'}
      </span>
    </div>
  );
}
