import { ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showSubtitle?: boolean;
}

export function Logo({
  size = 'md',
  className,
  showSubtitle = false,
}: LogoProps) {
  const iconSizes = {
    sm: 'h-6 w-6',
    md: 'h-8 w-8',
    lg: 'h-10 w-10',
  };

  const textSizes = {
    sm: 'text-base',
    md: 'text-xl',
    lg: 'text-2xl',
  };

  return (
    <div className={cn('flex items-center gap-2.5 select-none', className)}>
      <div className="flex items-center justify-center rounded-lg bg-navy-900 p-1.5 text-white shadow-subtle">
        <ShieldCheck className={cn('text-accent', iconSizes[size])} />
      </div>
      <div className="flex flex-col">
        <div className="flex items-center tracking-tight">
          <span className={cn('font-bold text-foreground', textSizes[size])}>
            Trust
          </span>
          <span className={cn('font-bold text-accent', textSizes[size])}>
            Hire
          </span>
        </div>
        {showSubtitle && (
          <span className="text-[10px] font-medium tracking-wider uppercase text-muted-foreground -mt-0.5">
            Offer Verification
          </span>
        )}
      </div>
    </div>
  );
}
