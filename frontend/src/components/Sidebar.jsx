import { Link, NavLink } from 'react-router-dom';
import {
  BookOpen,
  ChevronsLeft,
  ChevronsRight,
  FolderKanban,
  LayoutDashboard,
  ScanText,
  Settings,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';

const navSections = [
  {
    heading: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/projects', label: 'Projects', icon: FolderKanban, end: true },
      { to: '/analyzer', label: 'Q&A Analyzer', icon: ScanText, end: true },
      { to: '/instant-brief', label: 'Instant Brief Tool', icon: Sparkles, end: true },
    ],
  },
  {
    heading: 'Support',
    items: [
      { to: '/help', label: 'Help & Guide', icon: BookOpen, end: true },
    ],
  },
  {
    heading: 'Preferences',
    items: [
      { to: '/settings', label: 'Settings', icon: Settings, end: true },
    ],
  },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#1A1B22]/35 backdrop-blur-[2px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#D9CBBF] bg-[#F4ECE4] text-[#1A1B22] transition-all duration-200 ease-out lg:static lg:z-auto ${
          collapsed ? 'lg:w-[72px]' : 'lg:w-60'
        } ${mobileOpen ? 'w-60 translate-x-0' : 'w-60 -translate-x-full lg:translate-x-0'}`}
        aria-label="Dashboard sidebar"
      >
        {/* Top brand bar */}
        <div
          className={`flex h-16 items-center ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <Link
            to="/"
            onClick={onCloseMobile}
            className="flex items-center gap-2 rounded-[8px] px-1 py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
            aria-label="BriefReady Home"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#00288E] text-white">
              <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
                <path d="M6 4H14L19 9V20H6V4Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                <path d="M14 4V9H19" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                <path d="M9 13H15M9 16H13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
            {!collapsed && (
              <span className="font-['Afacad_Flux',sans-serif] text-[24px] font-semibold leading-[30px] tracking-[-0.2px] text-[#1A1B22]">
                BriefReady
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden rounded-[8px] p-1.5 text-[#444653] transition-colors hover:bg-[#EDE2D6] hover:text-[#1A1B22] lg:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronsRight className="h-4 w-4" />
            ) : (
              <ChevronsLeft className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-[8px] p-1.5 text-[#444653] transition-colors hover:bg-[#EDE2D6] hover:text-[#1A1B22] lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation sections */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3" aria-label="Dashboard navigation">
          {navSections.map((section) => (
            <div key={section.heading} className="space-y-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#757684]">
                  {section.heading}
                </p>
              )}
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={`${section.heading}-${item.to}`}
                    to={item.to}
                    end={item.end}
                    onClick={onCloseMobile}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      `group flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[14px] font-semibold transition-colors duration-150 ${
                        collapsed ? 'justify-center px-2' : ''
                      } ${
                        isActive
                          ? 'bg-[#DDE1FF] text-[#242E56]'
                          : 'text-[#444653] hover:bg-[#EDE2D6] hover:text-[#1A1B22]'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={`h-[18px] w-[18px] shrink-0 ${
                            isActive ? 'text-[#00288E]' : 'text-[#444653] group-hover:text-[#1A1B22]'
                          }`}
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-[#D9CBBF]/60 px-4 py-4">
          {!collapsed ? (
            <div className="flex flex-col items-start gap-1.5">
              <Zap className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
              <p className="text-[12px] font-medium leading-[16px] text-[#444653]">
                Turn vague ideas into clear project briefs.
              </p>
            </div>
          ) : (
            <div className="flex justify-center">
              <Zap className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
