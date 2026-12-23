import { useId } from 'react';

/** Minimal geometric traffic-control mark: rotated rounded square + signal capsule. */
export default function Logo({ size = 32, className }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`gw-${id}`} x1="24" y1="4" x2="24" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FF5A5A" />
          <stop offset="0.5" stopColor="#FFB020" />
          <stop offset="1" stopColor="#22C55E" />
        </linearGradient>
      </defs>
      <rect
        x="9"
        y="9"
        width="30"
        height="30"
        rx="8"
        transform="rotate(45 24 24)"
        stroke={`url(#gw-${id})`}
        strokeWidth="2.5"
      />
      <path d="M8 24h6M34 24h6" stroke={`url(#gw-${id})`} strokeWidth="2.5" strokeLinecap="round" />
      <rect x="19" y="13" width="10" height="22" rx="5" fill="#0B0C10" stroke="rgba(255,255,255,0.35)" />
      <circle cx="24" cy="18.5" r="2.1" fill="#FF3B3B" />
      <circle cx="24" cy="24" r="2.1" fill="#FFB020" />
      <circle cx="24" cy="29.5" r="2.1" fill="#22C55E" />
    </svg>
  );
}
