import { Link } from 'react-router-dom';
import { Menu, RefreshCw, Sparkles } from 'lucide-react';
import { useApiHealth } from '../hooks/useApiHealth.js';

const statusMeta = {
  connected: {
    dot: 'bg-emerald-500',
    text: 'text-[#142131]',
    label: 'Connected',
  },
  degraded: {
    dot: 'bg-amber-500',
    text: 'text-amber-800',
    label: 'DB Disconnected',
  },
  offline: {
    dot: 'bg-red-500',
    text: 'text-red-700',
    label: 'API Offline',
  },
  checking: {
    dot: 'bg-slate-400 animate-pulse',
    text: 'text-[#55606E]',
    label: 'Checking…',
  },
};

export function DashboardHeader({ title = 'Projects', onOpenMobile }) {
  const { status, ai, message, refresh } = useApiHealth();
  const current = statusMeta[status] || statusMeta.checking;
  const aiTag =
    status === 'connected' && ai
      ? ai.activeProvider === 'gemini' && ai.configured
        ? 'Gemini'
        : ai.activeProvider === 'openai' && ai.configured
        ? 'OpenAI'
        : 'Basic'
      : null;

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#D9CBBF] bg-[#FAF5F0]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobile}
          className="inline-flex items-center justify-center rounded-[8px] border border-[#D9CBBF] bg-[#FFFDFB] p-1.5 text-[#1A1B22] transition-colors hover:bg-[#EDE2D6] lg:hidden"
          aria-label="Open navigation sidebar"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-sm">
          <span className="hidden text-xs font-medium text-[#757684] sm:inline">
            Workspace
          </span>
          <span className="hidden text-xs text-[#C8A992] sm:inline">/</span>
          <h1 className="font-['Afacad_Flux',sans-serif] text-[18px] font-semibold tracking-tight text-[#1A1B22]">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <Link
          to="/instant-brief"
          className="hidden items-center gap-1.5 rounded-[8px] border border-[#D9CBBF] bg-[#FFFDFB] px-3 py-1.5 text-xs font-semibold text-[#1A1B22] transition-colors hover:border-[#1D4ED8]/50 hover:bg-[#DDE1FF]/40 sm:inline-flex"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#1D4ED8]" />
          Instant Brief
        </Link>

        <button
          type="button"
          onClick={refresh}
          title={`${message} — click to refresh`}
          className={`inline-flex items-center gap-2 rounded-[8px] border border-[#D9CBBF] bg-[#FFFDFB] px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-[#F4ECE4] ${current.text}`}
        >
          <span className={`h-2 w-2 rounded-full ${current.dot}`} />
          <span className="hidden sm:inline">
            {current.label}
            {aiTag ? ` · ${aiTag}` : ''}
          </span>
          <RefreshCw
            className={`h-3 w-3 text-[#757684] ${status === 'checking' ? 'animate-spin' : ''}`}
          />
        </button>
      </div>
    </header>
  );
}
