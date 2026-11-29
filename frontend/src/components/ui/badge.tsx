/* eslint-disable react-refresh/only-export-components */
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 select-none border',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-primary text-primary-foreground hover:bg-primary-hover',
        secondary:
          'border-border bg-secondary text-secondary-foreground hover:bg-secondary-hover',
        accent:
          'border-transparent bg-accent/10 text-accent hover:bg-accent/20 border-accent/20',
        destructive:
          'border-transparent bg-destructive/10 text-destructive border-destructive/20',
        success:
          'border-transparent bg-emerald-50 text-emerald-700 border-emerald-200',
        warning:
          'border-transparent bg-amber-50 text-amber-700 border-amber-200',
        info:
          'border-transparent bg-blue-50 text-blue-700 border-blue-200',
        outline:
          'border-border text-foreground hover:bg-secondary',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({
  className,
  variant,
  dot = false,
  children,
  ...props
}: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && (
        <span
          className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current"
          aria-hidden="true"
        />
      )}
      {children}
    </div>
  );
}
