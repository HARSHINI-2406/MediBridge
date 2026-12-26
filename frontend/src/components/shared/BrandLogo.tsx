import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';

export function BrandLogo({ className, showTagline = false }: { className?: string; showTagline?: boolean }) {
  return (
    <Link to="/" className={cn('inline-flex items-center gap-2.5 group', className)}>
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1F6E6C] text-white shadow-sm transition group-hover:bg-[#165251]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 5v14M5 12h14" />
          <path d="M4 18c4-3 12-3 16 0" strokeOpacity="0.55" strokeWidth="1.7" />
        </svg>
      </div>
      <div className="leading-tight">
        <span className="block font-display text-lg font-bold tracking-tight text-[#17211F]">
          Medi<span className="text-[#1F6E6C]">Bridge</span>
        </span>
        {showTagline && (
          <span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-[#52635F]">
            Care Without Distance
          </span>
        )}
      </div>
    </Link>
  );
}
