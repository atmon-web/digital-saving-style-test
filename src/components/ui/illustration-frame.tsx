import type { ReactNode } from 'react';

export interface IllustrationFrameProps {
  children?: ReactNode;
  label?: string;
  decorative?: boolean;
  className?: string;
}

export function IllustrationFrame({
  children,
  label,
  decorative = false,
  className = '',
}: IllustrationFrameProps) {
  return (
    <div
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : label}
      className={`relative isolate min-h-64 overflow-hidden rounded-[var(--radius-lg)] border-2 border-[var(--ink)] bg-[var(--mist-blue)] p-8 shadow-[8px_8px_0_var(--ink)] ${className}`}
    >
      <span className="absolute -left-8 -top-10 h-40 w-40 rounded-full border-2 border-[var(--ink)] bg-[var(--soft-yellow)]" />
      <span className="absolute -bottom-16 -right-8 h-48 w-48 rounded-full border-2 border-[var(--ink)] bg-[var(--sage)]" />
      <span className="absolute left-1/2 top-1/2 h-24 w-36 -translate-x-1/2 -translate-y-1/2 rotate-[-6deg] rounded-[var(--radius-md)] border-2 border-[var(--ink)] bg-[var(--surface)]" />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
