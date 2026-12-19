interface BrandMarkProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

export function BrandMark({ size = 28, animated = false, className = '' }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Minimalist outer civic shield */}
      <path
        d="M24 4L8 10.2V22.4C8 32.8 14.9 41.2 24 44C33.1 41.2 40 32.8 40 22.4V10.2L24 4Z"
        stroke="var(--accent)"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={animated ? 'logo-draw-shield' : undefined}
      />
      {/* Intertwined precision ledger line */}
      <path
        d="M16 18.5H26.5"
        stroke="currentColor"
        strokeOpacity="0.45"
        strokeWidth="2.4"
        strokeLinecap="round"
        className={animated ? 'logo-draw-line' : undefined}
      />
      {/* Precision verification checkmark */}
      <path
        d="M16.5 26.2L22 31.6L32.8 19.6"
        stroke="var(--accent)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={animated ? 'logo-draw-check' : undefined}
      />
    </svg>
  );
}
