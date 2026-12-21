import { Link, NavLink } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Home,
  LayoutDashboard,
  ScanText,
  X,
} from 'lucide-react';
import { Logo } from './Logo.jsx';

const sidebarItems = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    end: true,
  },
  {
    to: '/analyzer',
    label: 'Analyzer',
    icon: ScanText,
    end: true,
  },
  {
    to: '/',
    label: 'Home',
    icon: Home,
    end: true,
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
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#142131]/40 backdrop-blur-[1px] lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#1F3147] bg-[#142131] text-white transition-all duration-200 ease-out lg:static lg:z-auto ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        } ${mobileOpen ? 'w-64 translate-x-0' : 'w-64 -translate-x-full lg:translate-x-0'}`}
        aria-label="Dashboard sidebar"
      >
        {/* Brand header */}
        <div
          className={`flex h-16 items-center border-b border-white/10 ${
            collapsed ? 'justify-center px-3' : 'justify-between px-5'
          }`}
        >
          <Link
            to="/"
            onClick={onCloseMobile}
            className="rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]"
            aria-label="BriefReady Home"
          >
            <Logo collapsed={collapsed} theme="light" />
          </Link>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 space-y-1.5 p-3" aria-label="Dashboard navigation">
          {!collapsed && (
            <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Navigation
            </p>
          )}
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onCloseMobile}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                    collapsed ? 'justify-center' : ''
                  } ${
                    isActive
                      ? 'bg-[#087F78] text-white shadow-sm'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer / Collapse control */}
        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            className={`hidden w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/8 hover:text-white lg:flex ${
              collapsed ? 'justify-center' : 'justify-between'
            }`}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {!collapsed && <span>Collapse sidebar</span>}
            {collapsed ? (
              <ChevronRight className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronLeft className="h-4 w-4 shrink-0" />
            )}
          </button>

          {!collapsed && (
            <p className="mt-2 px-3 text-[11px] text-slate-400">
              BriefReady &middot; Workspace Foundation
            </p>
          )}
        </div>
      </aside>
    </>
  );
}
