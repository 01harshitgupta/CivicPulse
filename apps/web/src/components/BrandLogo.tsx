import Link from 'next/link';
import { cn } from '@/lib/utils';

export function BrandLogo({
  href = '/',
  className,
  subtitle = false,
}: {
  href?: string;
  className?: string;
  subtitle?: boolean;
}) {
  return (
    <Link href={href} className={cn('inline-flex items-center gap-2.5 group', className)}>
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-cyan-500 to-violet-600 shadow-lg shadow-blue-950/50 ring-1 ring-white/20">
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5 text-white"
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
        <span className="text-base font-bold tracking-tight text-white group-hover:text-cyan-200 transition">
          Civic<span className="text-cyan-400">Pulse</span>
        </span>
        {subtitle && (
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400 mt-1">
            Voice Intelligence
          </span>
        )}
      </span>
    </Link>
  );
}
