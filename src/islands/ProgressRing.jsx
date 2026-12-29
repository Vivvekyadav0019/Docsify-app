import React from 'react';
import { motion } from 'motion/react';

export function ProgressRing({ phase, progress }) {
  const size = 44;
  const stroke = 4;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, progress ?? 0));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="progress-ring-wrap" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={clamped}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="progress-ring-meta">
        <span className="progress-ring-phase">{phase || 'Working…'}</span>
        <span className="progress-ring-pct">{Math.round(clamped)}%</span>
      </div>
    </div>
  );
}
