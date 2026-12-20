import { Menu, RefreshCw } from 'lucide-react';
import { useApiHealth } from '../hooks/useApiHealth.js';

const statusStyles = {
  connected: {
    dot: 'bg-[#087F78]',
    wrapper: 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]',
    label: 'API Connected',
  },
  degraded: {
    dot: 'bg-amber-500',
    wrapper: 'border-amber-200 bg-amber-50 text-amber-800',
    label: 'DB Disconnected',
  },
  offline: {
    dot: 'bg-rose-500',
    wrapper: 'border-rose-200 bg-rose-50 text-rose-700',
    label: 'API Offline',
  },
  checking: {
    dot: 'bg-slate-400 animate-pulse',
    wrapper: 'border-[#E4DFD5] bg-[#F5F2EB] text-[#55606E]',
    label: 'Checking API…',
  },
};

export function DashboardHeader({ title = 'Dashboard', onOpenMobile }) {
  const { status, message, refresh } = useApiHealth();
  const currentStyle = statusStyles[status] || statusStyles.checking;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E4DFD5] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          className="inline-flex items-center justify-center rounded-lg border border-[#E4DFD5] bg-white p-2 text-[#142131] transition-colors hover:bg-[#F5F2EB] lg:hidden"
          aria-label="Open navigation sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div>
          <h1 className="font-display text-lg font-bold tracking-tight text-[#142131]">
            {title}
          </h1>
        </div>
      </div>

      {/* Live backend API health indicator */}
      <button
        type="button"
        onClick={refresh}
        title={`${message} — click to re-check`}
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-opacity hover:opacity-85 ${currentStyle.wrapper}`}
      >
        <span className={`h-2 w-2 rounded-full ${currentStyle.dot}`} />
        <span className="hidden sm:inline">{currentStyle.label}</span>
        <RefreshCw
          className={`h-3 w-3 opacity-70 ${status === 'checking' ? 'animate-spin' : ''}`}
        />
      </button>
    </header>
  );
}
