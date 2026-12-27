import Link from 'next/link';
import { cn } from '@/lib/utils';

export function BrandLogo({
  href = '/',
  className,
  subtitle = false,
  tone = 'dark',
}: {
  href?: string;
  className?: string;
  subtitle?: boolean;
  tone?: 'dark' | 'light';
}) {
  const isLight = tone === 'light';
  return (
    <Link href={href} className={cn('inline-flex items-center gap-2.5 group', className)}>
      <span
        className={cn(
          'flex h-8 w-8 items-center justify-center rounded-md border',
          isLight
            ? 'bg-white/10 border-white/15 text-white'
            : 'bg-ink-950 border-ink-950 text-white'
        )}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M2 12h3l2-6 4 12 3-8 2 4 2-2h4" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'text-[15px] font-semibold tracking-tight transition',
            isLight ? 'text-white group-hover:text-paper-200' : 'text-ink-950 group-hover:text-civic-600'
          )}
        >
          CivicPulse
        </span>
        {subtitle && (
          <span
            className={cn(
              'text-[9.5px] font-medium uppercase tracking-[0.14em] mt-1',
              isLight ? 'text-ink-400' : 'text-ink-500'
            )}
          >
            Municipal Dispatch
          </span>
        )}
      </span>
    </Link>
  );
}
