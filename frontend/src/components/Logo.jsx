export function Logo({ collapsed = false, theme = 'dark', className = '' }) {
  const isLightText = theme === 'light';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          fill={isLightText ? '#087F78' : '#142131'}
        />
        <path
          d="M9 9.5C9 8.94772 9.44772 8.5 10 8.5H18.5L23 13V22.5C23 23.0523 22.5523 23.5 22 23.5H10C9.44772 23.5 9 23.0523 9 22.5V9.5Z"
          fill="#FFFFFF"
        />
        <path d="M18.5 8.5V13H23L18.5 8.5Z" fill={isLightText ? '#C5E6E3' : '#087F78'} />
        <rect x="12" y="15" width="8" height="1.6" rx="0.8" fill="#142131" />
        <rect x="12" y="18.2" width="5.5" height="1.6" rx="0.8" fill="#087F78" />
      </svg>

      {!collapsed && (
        <span
          className={`font-display text-lg font-bold tracking-tight ${
            isLightText ? 'text-white' : 'text-[#142131]'
          }`}
        >
          Brief<span className={isLightText ? 'text-[#7fd3cd]' : 'text-[#087F78]'}>Ready</span>
        </span>
      )}
    </span>
  );
}
