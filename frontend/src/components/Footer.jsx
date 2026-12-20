import { Link } from 'react-router-dom';
import { Logo } from './Logo.jsx';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#E4DFD5] bg-[#F5F2EB]">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex flex-col items-center gap-1.5 sm:items-start">
          <Link to="/" aria-label="BriefReady Home">
            <Logo />
          </Link>
          <p className="text-xs text-[#55606E]">
            Clarity from the first client conversation.
          </p>
        </div>

        <nav className="flex items-center gap-6 text-sm text-[#55606E]" aria-label="Footer">
          <Link to="/" className="transition-colors hover:text-[#142131]">
            Home
          </Link>
          <Link to="/dashboard" className="transition-colors hover:text-[#142131]">
            Dashboard
          </Link>
          <span className="text-xs text-[#7B8490]">&copy; {year} BriefReady</span>
        </nav>
      </div>
    </footer>
  );
}
