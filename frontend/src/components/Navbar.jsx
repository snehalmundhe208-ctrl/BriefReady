import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

const navLinks = [
  { to: '/', label: 'Home' },
  { to: '/dashboard', label: 'Workspace' },
  { to: '/instant-brief', label: 'Instant Brief' },
  { to: '/help', label: 'Guide' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="relative z-20 w-full bg-[#F3E5DA]/75 backdrop-blur-sm border-b border-[#D9CBBF]/60">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-6 py-4 sm:px-8">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
          aria-label="BriefReady Home"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#00288E] text-white">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
              <path
                d="M6 4H14L19 9V20H6V4Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M14 4V9H19"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M9 13H15M9 16H13"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span
            className="text-[24px] font-semibold leading-[30px] tracking-[-0.2px] text-[#1A1B22]"
            style={{ fontFamily: '"Afacad Flux", sans-serif' }}
          >
            BriefReady
          </span>
        </Link>

        {/* Center links matching reference */}
        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `pb-1 text-sm font-semibold transition-colors duration-150 ${
                  isActive
                    ? 'border-b-2 border-[#00288E] text-[#00288E]'
                    : 'text-[#444653] hover:text-[#1A1B22]'
                }`
              }
              style={{ fontFamily: '"Instrument Sans", sans-serif' }}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-4 md:flex">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9CBBF] bg-[#F4ECE4] px-4 py-2 text-xs font-semibold text-[#1A1B22] transition-colors duration-150 hover:bg-[#EDE2D6]"
            style={{ fontFamily: '"Instrument Sans", sans-serif' }}
          >
            Open App
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg border border-[#D9CBBF] bg-[#FFFDFB] p-2 text-[#1A1B22] transition-colors hover:bg-[#F4ECE4] md:hidden"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-[#D9CBBF] bg-[#FFFDFB] px-6 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#DDE1FF] text-[#00288E]'
                      : 'text-[#444653] hover:bg-[#F4ECE4] hover:text-[#1A1B22]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
            <Link
              to="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex items-center justify-center rounded-lg bg-[#00288E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF]"
            >
              Open App
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
