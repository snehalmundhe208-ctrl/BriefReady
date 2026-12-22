import { useId } from 'react';

const SIZES = {
  sm: {
    icon: 28,
    textClass: 'text-[19px] leading-6 tracking-[-0.2px]',
    gapClass: 'gap-2',
  },
  md: {
    icon: 32,
    textClass: 'text-[23px] leading-[28px] tracking-[-0.25px]',
    gapClass: 'gap-2.5',
  },
  lg: {
    icon: 36,
    textClass: 'text-[25px] leading-[30px] tracking-[-0.3px]',
    gapClass: 'gap-2.5',
  },
};

export function LogoMark({ size = 32, className = '' }) {
  const uid = useId().replace(/:/g, '');
  const bgId = `br-bg-${uid}`;
  const checkId = `br-chk-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 drop-shadow-[0_2px_6px_rgba(0,40,142,0.18)] ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#143BB8" />
          <stop offset="100%" stopColor="#001F70" />
        </linearGradient>
        <linearGradient id={checkId} x1="20" y1="20" x2="31" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2DD4BF" />
          <stop offset="100%" stopColor="#087F78" />
        </linearGradient>
      </defs>

      {/* Deep royal-navy rounded badge */}
      <rect width="40" height="40" rx="11" fill={`url(#${bgId})`} />

      {/* Folded brief sheet */}
      <path
        d="M10.5 9.5C10.5 8.11929 11.6193 7 13 7H22.2C22.9956 7 23.7587 7.31607 24.3213 7.87868L29.1213 12.6787C29.6839 13.2413 30 14.0044 30 14.8V21.5C30 20.1193 28.8807 19 27.5 19H23C19.6863 19 17 21.6863 17 25V29.5C17 30.8807 18.1193 32 19.5 32H13C11.6193 32 10.5 30.8807 10.5 29.5V9.5Z"
        fill="#FFFFFF"
      />
      {/* Corner fold */}
      <path
        d="M22.5 7.4V12.5C22.5 13.3284 23.1716 14 24 14H29.6L22.5 7.4Z"
        fill="#93C5FD"
      />

      {/* Structured brief lines */}
      <rect x="13.5" y="13.2" width="7.2" height="2.2" rx="1.1" fill="#00288E" />
      <rect x="13.5" y="17.2" width="10.2" height="2.2" rx="1.1" fill="#00288E" fillOpacity="0.28" />
      <rect x="13.5" y="21.2" width="4.4" height="2.2" rx="1.1" fill="#00288E" fillOpacity="0.22" />

      {/* "Ready" verified badge */}
      <circle cx="25.5" cy="26.5" r="6.8" fill={`url(#${checkId})`} stroke="#00288E" strokeWidth="1.6" />
      <path
        d="M22.7 26.6L24.7 28.6L28.5 24.6"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({
  collapsed = false,
  theme = 'dark',
  size = 'md',
  className = '',
}) {
  const isLightText = theme === 'light';
  const preset = SIZES[size] || SIZES.md;

  return (
    <span className={`inline-flex items-center select-none ${preset.gapClass} ${className}`}>
      <LogoMark size={preset.icon} />
      {!collapsed && (
        <span
          className={`font-semibold ${preset.textClass} ${
            isLightText ? 'text-white' : 'text-[#1A1B22]'
          }`}
          style={{ fontFamily: '"Afacad Flux", sans-serif' }}
        >
          Brief
          <span className={isLightText ? 'text-[#5EEAD4]' : 'text-[#00288E]'}>
            Ready
          </span>
        </span>
      )}
    </span>
  );
}
