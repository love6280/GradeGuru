import type { ReactNode } from 'react';

interface GlassCardProps {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
  strong?: boolean;
  onClick?: () => void;
}

export function GlassCard({
  children,
  className = '',
  interactive = false,
  strong = false,
  onClick,
}: GlassCardProps) {
  return (
    <div
      onClick={onClick}
      className={[
        'rounded-3xl',
        strong ? 'glass-card-strong' : 'glass-card',
        interactive ? 'glass-card-interactive cursor-pointer' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  );
}
