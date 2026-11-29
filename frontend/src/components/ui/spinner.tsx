import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  label?: string;
}

const sizeClasses = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
  xl: 'h-12 w-12',
};

export function Spinner({ size = 'md', className, label = 'Loading...' }: SpinnerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center justify-center text-accent"
    >
      <Loader2
        className={cn('animate-spin text-accent', sizeClasses[size], className)}
      />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function PageLoader({ text = 'Loading TrustHire workspace...' }: { text?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center p-8 text-center">
      <Spinner size="lg" />
      <p className="mt-4 text-sm font-medium text-muted-foreground">{text}</p>
    </div>
  );
}
