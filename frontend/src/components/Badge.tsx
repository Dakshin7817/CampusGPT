import React from 'react';

type BadgeVariant = 'primary' | 'secondary' | 'tertiary' | 'success' | 'warning' | 'error' | 'neutral';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  primary: 'bg-light-primary-container text-light-on-primary-container',
  secondary: 'bg-light-secondary-container text-light-on-secondary-container',
  tertiary: 'bg-light-tertiary-container text-light-on-tertiary-container',
  success: 'bg-light-success-container text-light-on-success-container',
  warning: 'bg-light-warning-container text-light-on-warning-container',
  error: 'bg-light-error-container text-light-on-error-container',
  neutral: 'bg-light-surface-container text-light-on-surface-variant',
};

export const Badge: React.FC<{ variant?: BadgeVariant; children: React.ReactNode; className?: string }> = ({
  variant = 'neutral',
  children,
  className = '',
}) => (
  <span
    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
  >
    {children}
  </span>
);
