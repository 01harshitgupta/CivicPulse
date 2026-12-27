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
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        meta.bgClass,
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
      {meta.label}
    </span>
  );
}

export function PriorityBadge({ priority, className }: { priority: ComplaintPriority; className?: string }) {
  const meta = PRIORITY_META[priority];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap',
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
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        meta.bgClass,
        className
      )}
    >
      <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
      {meta.label}
    </span>
  );
}

export function DemoNoticeBanner({ message }: { message?: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-3.5 py-2.5 text-xs text-cyan-200">
      <Info className="h-4 w-4 shrink-0 text-cyan-400 mt-0.5" />
      <span>
        <strong className="font-semibold text-cyan-100">Demonstration Mode:</strong>{' '}
        {message ||
          'Showing clearly labelled sample records because no live PostgreSQL / Twilio production data is connected yet.'}
      </span>
    </div>
  );
}
