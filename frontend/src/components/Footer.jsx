import { Link } from 'react-router-dom';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#D9CBBF] bg-[#FAF5F0]">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-7 sm:flex-row sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#00288E] text-white">
            <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
              <path d="M6 4H14L19 9V20H6V4Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <path d="M14 4V9H19" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <path d="M9 13H15M9 16H13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
          <span
            className="text-lg font-semibold text-[#1A1B22]"
            style={{ fontFamily: '"Afacad Flux", sans-serif' }}
          >
            BriefReady
          </span>
          <span className="hidden text-xs text-[#444653] sm:inline">
            &mdash; Turn vague client ideas into clear project briefs.
          </span>
        </div>

        <nav className="flex flex-wrap items-center justify-center gap-5 text-xs font-semibold text-[#444653]" aria-label="Footer">
          <Link to="/" className="transition-colors hover:text-[#00288E]">
            Home
          </Link>
          <Link to="/dashboard" className="transition-colors hover:text-[#00288E]">
            Workspace
          </Link>
          <Link to="/instant-brief" className="transition-colors hover:text-[#00288E]">
            Instant Brief
          </Link>
          <Link to="/help" className="transition-colors hover:text-[#00288E]">
            Guide
          </Link>
          <span className="font-normal text-[#757684]">&copy; {year} BriefReady</span>
        </nav>
      </div>
    </footer>
  );
}
