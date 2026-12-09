import React from 'react';

interface ErrorAlertBannerProps {
  variant?: 'error' | 'warning' | 'info';
  children: React.ReactNode;
  className?: string;
  role?: 'alert' | 'status';
}

export const ErrorAlertBanner: React.FC<ErrorAlertBannerProps> = ({
  variant = 'error',
  children,
  className = '',
  role,
}) => {
  const variantClasses =
    variant === 'error'
      ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
      : variant === 'warning'
        ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
        : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200';

  const resolvedRole = role ?? (variant === 'error' ? 'alert' : 'status');

  return (
    <div
      role={resolvedRole}
      className={`rounded border px-4 py-3 text-xs ${variantClasses} ${className}`}
    >
      {children}
    </div>
  );
};
