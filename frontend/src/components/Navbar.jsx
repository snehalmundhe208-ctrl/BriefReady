import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';
import { Logo } from './Logo.jsx';

const navLinks = [
  { to: '/', label: 'Home' },
  { to: '/dashboard', label: 'Dashboard' },
];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E4DFD5]/80 bg-[#F5F2EB]/90 backdrop-blur-md">
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]"
          aria-label="BriefReady Home"
        >
          <Logo />
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 ${
                  isActive
                    ? 'bg-white text-[#142131] shadow-[0_1px_2px_rgba(20,33,49,0.06)] ring-1 ring-[#E4DFD5]'
                    : 'text-[#55606E] hover:bg-white/60 hover:text-[#142131]'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center md:flex">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 rounded-lg bg-[#142131] px-4 py-2 text-sm font-medium text-white shadow-sm transition-all duration-150 hover:bg-[#087F78] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F5F2EB]"
          >
            Go to Dashboard
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg border border-[#E4DFD5] bg-white p-2 text-[#142131] transition-colors hover:bg-[#EBE6DC] md:hidden"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E4DFD5] bg-[#FFFFFF] px-4 py-4 shadow-sm md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#E6F2F1] text-[#087F78]'
                      : 'text-[#55606E] hover:bg-[#F5F2EB] hover:text-[#142131]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
            <Link
              to="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-lg bg-[#142131] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#087F78]"
            >
              Go to Dashboard
              <ArrowRight className="h-4 w-4" />
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
