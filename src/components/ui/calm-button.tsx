import type { ButtonHTMLAttributes } from 'react';

type CalmButtonVariant = 'primary' | 'secondary' | 'quiet';

export interface CalmButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: CalmButtonVariant;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<CalmButtonVariant, string> = {
  primary: 'border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)] hover:bg-[#454740]',
  secondary: 'border-[var(--ink)] bg-[var(--surface)] text-[var(--ink)] hover:bg-white/55',
  quiet: 'border-transparent bg-transparent text-[var(--ink-muted)] hover:bg-white/35',
};

export function CalmButton({
  variant = 'primary',
  fullWidth = false,
  className = '',
  type = 'button',
  ...props
}: CalmButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center rounded-[var(--radius-sm)] border-2 px-5 py-3 text-base font-semibold transition-colors duration-[var(--motion-fast)] disabled:cursor-not-allowed disabled:opacity-45 ${VARIANT_CLASSES[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    />
  );
}
