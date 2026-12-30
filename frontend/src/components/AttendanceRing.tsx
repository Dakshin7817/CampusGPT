import React from 'react';
import { useTheme } from '../context/ThemeContext';

interface AttendanceRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  inverted?: boolean;
  label?: string;
}

export const AttendanceRing: React.FC<AttendanceRingProps> = ({
  percent,
  size = 92,
  strokeWidth = 9,
  inverted = false,
  label,
}) => {
  const { theme } = useTheme();
  const isDark = inverted || theme === 'dark';
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const isHealthy = clamped >= 75;
  const isWarning = clamped >= 65 && clamped < 75;

  const strokeColor = inverted
    ? isHealthy
      ? '#6EE7B7'
      : isWarning
      ? '#FCD34D'
      : '#FDA4AF'
    : isHealthy
    ? '#10B981'
    : isWarning
    ? '#F59E0B'
    : '#EF4444';

  const trackColor = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(148, 163, 184, 0.24)';
  const textColor = inverted
    ? '#FFFFFF'
    : isDark
    ? isHealthy
      ? '#6EE7B7'
      : isWarning
      ? '#FCD34D'
      : '#FDA4AF'
    : isHealthy
    ? '#065F46'
    : isWarning
    ? '#92400E'
    : '#991B1B';
  const labelColor = inverted ? 'rgba(255,255,255,0.84)' : isDark ? '#CBD5E1' : '#64748B';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label ? label + ' ' : ''}${clamped.toFixed(1)}% attendance`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span
          className="font-mono font-bold tabular-nums"
          style={{
            color: textColor,
            fontSize: size >= 100 ? '1.35rem' : size >= 78 ? '1.0rem' : size >= 56 ? '0.8rem' : '0.68rem',
          }}
        >
          {Math.round(clamped)}%
        </span>
        {label && size >= 78 && (
          <span
            className="font-label mt-1 uppercase tracking-wide"
            style={{
              color: labelColor,
              fontSize: '0.58rem',
            }}
          >
            {label}
          </span>
        )}
      </div>
    </div>
  );
};
