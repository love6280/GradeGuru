import { useId } from 'react';
import { motion } from 'framer-motion';

interface ScoreRingProps {
  value: number;
  maxValue: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  displayValue?: string;
  gradient?: [string, string, string?];
  className?: string;
}

export function ScoreRing({
  value,
  maxValue,
  size = 148,
  strokeWidth = 12,
  label,
  sublabel,
  displayValue,
  gradient = ['#6366f1', '#a855f7', '#ec4899'],
  className = '',
}: ScoreRingProps) {
  const gradId = useId();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = maxValue > 0 ? Math.min(1, Math.max(0, value / maxValue)) : 0;
  const dashOffset = circumference * (1 - clamped);

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 drop-shadow-md">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={gradient[0]} />
            <stop offset="55%" stopColor={gradient[1]} />
            <stop offset="100%" stopColor={gradient[2] ?? gradient[1]} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--ring-track)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span
          className="font-extrabold tracking-tight leading-none text-slate-900 dark:text-white"
          style={{ fontSize: size >= 150 ? '1.9rem' : size >= 115 ? '1.45rem' : '1.05rem' }}
        >
          {displayValue ?? value.toFixed(2)}
        </span>
        {label && (
          <span
            className="mt-1 font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300"
            style={{ fontSize: size >= 130 ? '0.68rem' : '0.6rem' }}
          >
            {label}
          </span>
        )}
        {sublabel && (
          <span className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}
