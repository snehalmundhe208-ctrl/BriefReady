import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar.jsx';
import { DashboardHeader } from '../components/DashboardHeader.jsx';

export function DashboardLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const { pathname } = useLocation();

  const headerTitle = pathname.startsWith('/projects')
    ? 'Projects'
    : pathname.startsWith('/instant-brief')
    ? 'Instant Brief Tool'
    : pathname.startsWith('/analyzer')
    ? 'Q&A Analyzer'
    : pathname.startsWith('/help')
    ? 'Help & Guide'
    : pathname.startsWith('/settings')
    ? 'Settings'
    : 'Dashboard';

  return (
    <div className="flex min-h-screen bg-[#FAF5F0] text-[#1A1B22] font-['Instrument_Sans',sans-serif]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader
          title={headerTitle}
          onOpenMobile={() => setMobileSidebarOpen(true)}
        />

        <main className="relative flex-1 overflow-x-clip bg-gradient-to-br from-[#F3E5DA] via-[#F4ECE4] to-[#E8D5C4] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div
              className="absolute inset-0 opacity-35"
              style={{
                backgroundImage: 'radial-gradient(#C8A992 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            />
            <svg viewBox="0 0 1200 1024" preserveAspectRatio="none" fill="none" className="h-full w-full">
              <circle cx="1060" cy="120" r="280" fill="#E8D5C4" opacity="0.85" />
              <circle cx="940" cy="210" r="150" fill="#DDE1FF" opacity="0.55" />
              <circle cx="160" cy="860" r="260" fill="#C8A992" opacity="0.3" />
              <path
                d="M0 720C280 610 560 800 880 680C1040 620 1130 650 1200 690V1024H0V720Z"
                fill="#E8D5C4"
                opacity="0.45"
              />
              <path d="M860 0C930 150 1050 230 1200 265V0H860Z" fill="#1E40AF" opacity="0.12" />
            </svg>
          </div>

          <div className="relative z-10 w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
