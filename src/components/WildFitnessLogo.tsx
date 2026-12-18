interface LogoProps {
  className?: string;
  compact?: boolean;
}

export function WildFitnessLogo({ className = '', compact = false }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="4" fill="#202020" />
        <path
          d="M7 11L11.8 25H14.8L18 15.6L21.2 25H24.2L29 11H25.7L22.6 20.6L19.5 11H16.5L13.4 20.6L10.3 11H7Z"
          fill="#FFFFFF"
        />
        <rect x="7" y="27.5" width="22" height="2.5" fill="#FF6B24" />
      </svg>
      {!compact && (
        <span className="font-display text-2xl font-bold tracking-[0.04em] text-white uppercase leading-none whitespace-nowrap">
          WILD <span className="text-[#FF6B24]">FITNESS</span>
        </span>
      )}
    </span>
  );
}
