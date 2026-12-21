import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  ClipboardList,
  FileText,
  HelpCircle,
  Layers,
  LocateFixed,
  MessageSquareText,
  Quote,
} from 'lucide-react';

const RIGHT_TABS = [
  { id: 'review', label: 'Review', icon: ClipboardList },
  { id: 'brief', label: 'Brief', icon: FileText },
  { id: 'checklist', label: 'Checklist', icon: Layers },
  { id: 'questions', label: 'Questions', icon: MessageSquareText },
];

// Single consistent colour system: green = Confirmed, amber = Unclear, red = Missing
const STATUS_STYLES = {
  CONFIRMED: {
    label: 'Confirmed',
    icon: CheckCircle2,
    chipActive: 'border-green-600 bg-green-600 text-white shadow-sm',
    chipIdle: 'border-green-200 bg-green-50 text-green-800 hover:bg-green-100',
    badge: 'border-green-200 bg-green-50 text-green-800',
    cardBorder: 'border-l-green-600',
    groupHeader: 'text-green-800',
    highlight:
      'border-b-2 border-solid border-green-600 bg-green-100/75 text-[#142131] hover:bg-green-200/80',
    flashClass: 'flash-confirmed',
  },
  UNCLEAR: {
    label: 'Unclear',
    icon: HelpCircle,
    chipActive: 'border-amber-500 bg-amber-500 text-white shadow-sm',
    chipIdle: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
    cardBorder: 'border-l-amber-500',
    groupHeader: 'text-amber-800',
    highlight:
      'border-b-2 border-dashed border-amber-500 bg-amber-100/75 text-[#142131] hover:bg-amber-200/80',
    flashClass: 'flash-unclear',
  },
  MISSING: {
    label: 'Missing',
    icon: AlertCircle,
    chipActive: 'border-red-600 bg-red-600 text-white shadow-sm',
    chipIdle: 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100',
    badge: 'border-red-200 bg-red-50 text-red-700',
    cardBorder: 'border-l-red-600',
    groupHeader: 'text-red-700',
    highlight: '',
    flashClass: '',
  },
};

const PRIORITY_BADGES = {
  HIGH: 'border-red-200 bg-red-50 text-red-700',
  MEDIUM: 'border-amber-200 bg-amber-50 text-amber-800',
  LOW: 'border-green-200 bg-green-50 text-green-800',
};

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findQuoteRange(source, quote, takenRanges = []) {
  if (!source || !quote) return null;
  const cleaned = String(quote)
    .trim()
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .trim();
  if (!cleaned) return null;

  const overlaps = (start, end) =>
    takenRanges.some((r) => start < r.end && end > r.start);

  const tokens = cleaned.split(/\s+/).filter(Boolean).map(escapeRegExp);
  if (tokens.length === 0) return null;

  const regex = new RegExp(tokens.join('\\s+'), 'gi');
  let firstMatch = null;
  let match;
  while ((match = regex.exec(source)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (!firstMatch) {
      firstMatch = { start, end };
    }
    if (!overlaps(start, end)) {
      return { start, end };
    }
    if (match[0].length === 0) {
      regex.lastIndex += 1;
    }
  }

  return null;
}

function buildTextSegments(originalText, requirements) {
  const candidates = [];
  const taken = [];
  const verifiedIds = new Set();

  for (const req of requirements) {
    if (req.category !== 'CONFIRMED' && req.category !== 'UNCLEAR') continue;
    if (!req.originalQuote) continue;

    const range = findQuoteRange(originalText, req.originalQuote, taken);
    if (range) {
      taken.push(range);
      candidates.push({
        reqId: req.id,
        category: req.category,
        start: range.start,
        end: range.end,
      });
      verifiedIds.add(req.id);
    } else if (findQuoteRange(originalText, req.originalQuote, [])) {
      // Exact quote exists in message even if overlapped by another highlight span
      verifiedIds.add(req.id);
    }
  }

  candidates.sort((a, b) => a.start - b.start);

  const segments = [];
  let cursor = 0;
  for (const item of candidates) {
    if (item.start < cursor) continue;
    if (item.start > cursor) {
      segments.push({
        type: 'text',
        key: `t-${cursor}`,
        content: originalText.slice(cursor, item.start),
      });
    }
    segments.push({
      type: 'highlight',
      key: `h-${item.reqId}`,
      reqId: item.reqId,
      category: item.category,
      start: item.start,
      end: item.end,
      content: originalText.slice(item.start, item.end),
    });
    cursor = item.end;
  }

  if (cursor < originalText.length) {
    segments.push({
      type: 'text',
      key: `t-${cursor}`,
      content: originalText.slice(cursor),
    });
  }

  return { segments, verifiedIds };
}

function fallbackMissingMeta(req) {
  return {
    title:
      req.title ||
      String(req.text || 'Missing detail')
        .replace(/\s+(are|is)\s+(not (clearly )?(defined|specified)|missing)\.?$/i, '')
        .replace(/\.$/, '')
        .trim(),
    reason:
      req.reason ||
      req.text ||
      'This important project detail was not included in the client message.',
    priority: req.priority || 'HIGH',
  };
}

export function AnalysisResultView({ result, analyzedText }) {
  const [activeTab, setActiveTab] = useState('review');
  const [statusFilter, setStatusFilter] = useState(null); // null | 'CONFIRMED' | 'UNCLEAR' | 'MISSING'
  const [items, setItems] = useState(() =>
    (result?.requirements || []).map((req) => ({
      ...req,
      briefText: req.text,
    }))
  );
  const [checkedDeliverables, setCheckedDeliverables] = useState({});
  const [flashedCardId, setFlashedCardId] = useState(null);
  const [flashedQuoteId, setFlashedQuoteId] = useState(null);

  const cardRefs = useRef({});
  const highlightRefs = useRef({});
  const cardTimerRef = useRef(null);
  const quoteTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (cardTimerRef.current) clearTimeout(cardTimerRef.current);
      if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
    };
  }, []);

  const originalText = analyzedText || '';
  const deliverables = result?.deliverables || [];
  const questions = result?.questions || [];

  const { segments, verifiedIds } = useMemo(
    () => buildTextSegments(originalText, items),
    [originalText, items]
  );

  const grouped = useMemo(
    () => ({
      CONFIRMED: items.filter((r) => r.category === 'CONFIRMED'),
      UNCLEAR: items.filter((r) => r.category === 'UNCLEAR'),
      MISSING: items.filter((r) => r.category === 'MISSING'),
    }),
    [items]
  );

  const counts = {
    CONFIRMED: grouped.CONFIRMED.length,
    UNCLEAR: grouped.UNCLEAR.length,
    MISSING: grouped.MISSING.length,
  };

  const triggerCardFlash = (reqId) => {
    setFlashedCardId(null);
    if (cardTimerRef.current) clearTimeout(cardTimerRef.current);

    requestAnimationFrame(() => {
      setFlashedCardId(reqId);
      const el = cardRefs.current[reqId];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      cardTimerRef.current = setTimeout(() => {
        setFlashedCardId(null);
      }, 1300);
    });
  };

  const handleHighlightClick = (reqId) => {
    const targetItem = items.find((item) => item.id === reqId);
    const needsTabOrFilterChange =
      activeTab !== 'review' || (statusFilter && statusFilter !== targetItem?.category);

    if (activeTab !== 'review') {
      setActiveTab('review');
    }
    if (statusFilter && statusFilter !== targetItem?.category) {
      setStatusFilter(null);
    }

    if (needsTabOrFilterChange) {
      setTimeout(() => triggerCardFlash(reqId), 60);
    } else {
      triggerCardFlash(reqId);
    }
  };

  const handleShowInMessage = (reqId) => {
    let el = highlightRefs.current[reqId];
    let targetQuoteId = reqId;
    if (!el) {
      const targetItem = items.find((item) => item.id === reqId);
      const targetRange = targetItem?.originalQuote
        ? findQuoteRange(originalText, targetItem.originalQuote, [])
        : null;
      if (targetRange) {
        const overlapping = segments.find(
          (s) =>
            s.type === 'highlight' &&
            targetRange.start < s.end &&
            targetRange.end > s.start
        );
        if (overlapping) {
          el = highlightRefs.current[overlapping.reqId];
          targetQuoteId = overlapping.reqId;
        }
      }
    }
    if (!el) return;

    setFlashedQuoteId(null);
    if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);

    requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setFlashedQuoteId(targetQuoteId);
      quoteTimerRef.current = setTimeout(() => {
        setFlashedQuoteId(null);
      }, 1300);
    });
  };

  const handleToggleStatus = (reqId) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== reqId) return item;
        if (item.category === 'CONFIRMED') {
          return { ...item, category: 'UNCLEAR' };
        }
        if (item.category === 'UNCLEAR') {
          return { ...item, category: 'CONFIRMED' };
        }
        return item;
      })
    );
  };

  const handleBriefTextChange = (reqId, nextText) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === reqId ? { ...item, briefText: nextText } : item
      )
    );
  };

  const handleFilterClick = (category) => {
    setStatusFilter((prev) => (prev === category ? null : category));
  };

  const toggleDeliverable = (key) => {
    setCheckedDeliverables((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const visibleCategories = statusFilter
    ? [statusFilter]
    : ['CONFIRMED', 'UNCLEAR', 'MISSING'];

  const checkedCount = deliverables.filter(
    (d, idx) => checkedDeliverables[`${d.title}-${idx}`]
  ).length;

  return (
    <div className="space-y-4">
      {/* Top status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4DFD5] bg-white px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="font-display text-lg font-bold text-[#142131]">
            Analysis Results
          </h2>
          <span className="rounded-full border border-[#E4DFD5] bg-[#F5F2EB] px-2.5 py-0.5 text-xs font-medium text-[#55606E]">
            {result.projectType}
          </span>
          {result.basicMode ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              {result.notice || 'Basic mode used'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-800">
              <span className="h-1.5 w-1.5 rounded-full bg-green-600" />
              {result.analysisSource === 'gemini' ? 'Gemini AI' : 'OpenAI'}
            </span>
          )}
        </div>

        <p className="text-xs text-[#7B8490]">
          Click any highlight on the left to jump to its card.
        </p>
      </div>

      {/* Two-column layout (stacked on mobile) */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* LEFT: Original message with inline quote highlights */}
        <section
          aria-label="Original client message"
          className="rounded-2xl border border-[#E4DFD5] bg-white p-5 shadow-[0_2px_10px_rgba(20,33,49,0.03)] lg:sticky lg:top-24 lg:col-span-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEBE3] pb-3">
            <h3 className="font-display text-sm font-bold text-[#142131]">
              Client&apos;s Original Message
            </h3>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#55606E]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-4 border-b-2 border-solid border-green-600" />
                Confirmed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-4 border-b-2 border-dashed border-amber-500" />
                Unclear
              </span>
            </div>
          </div>

          <div className="max-h-[65vh] overflow-y-auto rounded-xl border border-[#EFEBE3] bg-[#FAF9F6] p-4 text-sm leading-7 text-[#142131] whitespace-pre-wrap break-words">
            {segments.map((seg) => {
              if (seg.type === 'text') {
                return <span key={seg.key}>{seg.content}</span>;
              }
              const style = STATUS_STYLES[seg.category] || STATUS_STYLES.UNCLEAR;
              const isFlashed = flashedQuoteId === seg.reqId;
              return (
                <button
                  key={seg.key}
                  ref={(el) => {
                    highlightRefs.current[seg.reqId] = el;
                  }}
                  type="button"
                  onClick={() => handleHighlightClick(seg.reqId)}
                  title={`${style.label} — click to jump to card`}
                  className={`inline cursor-pointer rounded-sm px-0.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#142131] ${
                    style.highlight
                  } ${isFlashed ? style.flashClass : ''}`}
                >
                  {seg.content}
                </button>
              );
            })}
          </div>
        </section>

        {/* RIGHT: Tabbed panel (Review | Brief | Checklist | Questions) */}
        <section className="min-w-0 lg:col-span-7">
          {/* Tabs */}
          <div
            role="tablist"
            aria-label="Analysis views"
            className="mb-4 flex flex-wrap gap-2 border-b border-[#E4DFD5] pb-2.5"
          >
            {RIGHT_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const badge =
                tab.id === 'review'
                  ? items.length
                  : tab.id === 'checklist'
                  ? deliverables.length
                  : tab.id === 'questions'
                  ? questions.length
                  : null;

              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                    isActive
                      ? 'bg-[#142131] text-white shadow-sm'
                      : 'bg-white text-[#55606E] ring-1 ring-[#E4DFD5] hover:bg-[#F5F2EB] hover:text-[#142131]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                  {badge !== null && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#F5F2EB] text-[#142131]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* REVIEW TAB */}
          {activeTab === 'review' && (
            <div className="space-y-4">
              {/* Filterable summary chips */}
              <div className="flex flex-wrap items-center gap-2">
                {(['CONFIRMED', 'UNCLEAR', 'MISSING']).map((category) => {
                  const style = STATUS_STYLES[category];
                  const Icon = style.icon;
                  const isActive = statusFilter === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() => handleFilterClick(category)}
                      aria-pressed={isActive}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        isActive ? style.chipActive : style.chipIdle
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {counts[category]} {style.label}
                      </span>
                    </button>
                  );
                })}

                {statusFilter && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter(null)}
                    className="rounded-full px-2.5 py-1 text-xs font-medium text-[#55606E] underline decoration-[#CFC8BA] underline-offset-2 hover:text-[#142131]"
                  >
                    Show all
                  </button>
                )}
              </div>

              {/* Cards grouped by status */}
              {visibleCategories.map((category) => {
                const style = STATUS_STYLES[category];
                const Icon = style.icon;
                const groupItems = grouped[category];

                return (
                  <section
                    key={category}
                    className="rounded-2xl border border-[#E4DFD5] bg-white p-4 sm:p-5"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h4
                        className={`flex items-center gap-2 font-display text-sm font-bold ${style.groupHeader}`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{style.label}</span>
                      </h4>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${style.badge}`}
                      >
                        {groupItems.length}
                      </span>
                    </div>

                    {groupItems.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-[#E4DFD5] bg-[#FAF9F6] px-4 py-4 text-center text-xs text-[#7B8490]">
                        No {style.label.toLowerCase()} items.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {groupItems.map((req) => {
                          const isFlashed = flashedCardId === req.id;
                          const isVerified = verifiedIds.has(req.id);
                          const canLocate = Boolean(highlightRefs.current[req.id]) || isVerified;

                          if (category === 'MISSING') {
                            const meta = fallbackMissingMeta(req);
                            return (
                              <article
                                key={req.id}
                                ref={(el) => {
                                  cardRefs.current[req.id] = el;
                                }}
                                className={`rounded-xl border border-[#E4DFD5] border-l-4 bg-[#FAF9F6] p-4 ${style.cardBorder}`}
                              >
                                <div className="mb-2 flex flex-wrap items-center gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.badge}`}
                                  >
                                    <Icon className="h-3 w-3 shrink-0" />
                                    <span>{style.label}</span>
                                  </span>
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                      PRIORITY_BADGES[meta.priority] || PRIORITY_BADGES.HIGH
                                    }`}
                                  >
                                    {meta.priority} priority
                                  </span>
                                </div>

                                <h5 className="font-display text-sm font-bold text-[#142131]">
                                  {meta.title}
                                </h5>
                                <p className="mt-1 text-xs leading-relaxed text-[#4C5866]">
                                  {meta.reason}
                                </p>
                              </article>
                            );
                          }

                          return (
                            <article
                              key={req.id}
                              ref={(el) => {
                                cardRefs.current[req.id] = el;
                              }}
                              className={`rounded-xl border border-[#E4DFD5] border-l-4 bg-[#FAF9F6] p-4 transition-colors ${
                                style.cardBorder
                              } ${isFlashed ? style.flashClass : ''}`}
                            >
                              {/* Status label + action buttons */}
                              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.badge}`}
                                >
                                  <Icon className="h-3 w-3 shrink-0" />
                                  <span>{style.label}</span>
                                </span>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  {req.originalQuote && canLocate && (
                                    <button
                                      type="button"
                                      onClick={() => handleShowInMessage(req.id)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-[#D7D1C5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB]"
                                    >
                                      <LocateFixed className="h-3 w-3 text-[#55606E]" />
                                      Show in message
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => handleToggleStatus(req.id)}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                      category === 'CONFIRMED'
                                        ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                        : 'border-green-200 bg-green-50 text-green-800 hover:bg-green-100'
                                    }`}
                                  >
                                    <ArrowLeftRight className="h-3 w-3" />
                                    {category === 'CONFIRMED'
                                      ? 'Mark Unclear'
                                      : 'Mark Confirmed'}
                                  </button>
                                </div>
                              </div>

                              {/* Statement for Unclear cards (Confirmed uses editable field below) */}
                              {category === 'UNCLEAR' && (
                                <p className="text-sm font-medium leading-relaxed text-[#142131]">
                                  {req.text}
                                </p>
                              )}

                              {/* Editable "goes into the brief as" field for Confirmed cards */}
                              {category === 'CONFIRMED' && (
                                <div>
                                  <label
                                    htmlFor={`brief-input-${req.id}`}
                                    className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-green-800"
                                  >
                                    Goes into the brief as
                                  </label>
                                  <textarea
                                    id={`brief-input-${req.id}`}
                                    rows={2}
                                    value={req.briefText}
                                    onChange={(e) =>
                                      handleBriefTextChange(req.id, e.target.value)
                                    }
                                    className="w-full rounded-lg border border-green-200 bg-white px-3 py-2 text-sm leading-relaxed text-[#142131] focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/20"
                                  />
                                </div>
                              )}

                              {/* Verbatim quote + verified badge */}
                              {req.originalQuote && (
                                <div className="mt-2.5 rounded-lg border border-[#ECE7DD] bg-white px-3 py-2">
                                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#55606E]">
                                      <Quote className="h-3 w-3 text-[#7B8490]" />
                                      Original quote
                                    </span>
                                    {isVerified && (
                                      <span className="inline-flex items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-[10px] font-semibold text-green-800">
                                        <Check className="h-2.5 w-2.5" />
                                        verified in message
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs italic leading-relaxed text-[#4C5866]">
                                    &ldquo;{req.originalQuote}&rdquo;
                                  </p>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}

          {/* BRIEF TAB (live-synced with Review edits & status changes) */}
          {activeTab === 'brief' && (
            <article className="overflow-hidden rounded-2xl border border-[#E4DFD5] bg-white shadow-[0_6px_24px_-14px_rgba(20,33,49,0.12)]">
              <div className="border-b-4 border-[#087F78] bg-[#142131] px-5 py-5 text-white sm:px-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7FD3CD]">
                      Draft Project Brief
                    </p>
                    <h3 className="mt-1 font-display text-xl font-bold tracking-tight">
                      {result.draftBrief?.title || `${result.projectType} Project Brief (Draft)`}
                    </h3>
                  </div>
                  <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-medium text-slate-200">
                    Not saved to database
                  </span>
                </div>
              </div>

              <div className="space-y-5 p-5 sm:p-6">
                <p className="text-sm leading-relaxed text-[#384352]">
                  {counts.CONFIRMED} confirmed requirement{counts.CONFIRMED === 1 ? '' : 's'};{' '}
                  {counts.UNCLEAR} unclear item{counts.UNCLEAR === 1 ? '' : 's'} need clarification;{' '}
                  {counts.MISSING} missing detail{counts.MISSING === 1 ? '' : 's'} identified.
                </p>

                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-green-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirmed Scope ({counts.CONFIRMED})
                  </h4>
                  {grouped.CONFIRMED.length === 0 ? (
                    <p className="text-xs italic text-[#7B8490]">
                      No confirmed requirements yet. Mark an item Confirmed in the Review tab to add it here.
                    </p>
                  ) : (
                    <ul className="list-disc space-y-1.5 pl-5 text-sm text-[#142131]">
                      {grouped.CONFIRMED.map((item) => (
                        <li key={item.id}>{item.briefText || item.text}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {deliverables.length > 0 && (
                  <div>
                    <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-[#142131]">
                      <Layers className="h-3.5 w-3.5 text-[#087F78]" />
                      Deliverables ({deliverables.length})
                    </h4>
                    <ul className="list-disc space-y-1 pl-5 text-sm text-[#142131]">
                      {deliverables.map((item, idx) => (
                        <li key={`${item.title}-${idx}`}>{item.title}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {grouped.UNCLEAR.length > 0 && (
                  <div>
                    <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-amber-800">
                      <HelpCircle className="h-3.5 w-3.5" />
                      Unclear — Needs Clarification ({counts.UNCLEAR})
                    </h4>
                    <ul className="list-disc space-y-1 pl-5 text-sm text-[#384352]">
                      {grouped.UNCLEAR.map((item) => (
                        <li key={item.id}>{item.text}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {grouped.MISSING.length > 0 && (
                  <div>
                    <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em] text-red-700">
                      <AlertCircle className="h-3.5 w-3.5" />
                      Missing Details ({counts.MISSING})
                    </h4>
                    <ul className="list-disc space-y-1 pl-5 text-sm text-[#384352]">
                      {grouped.MISSING.map((item) => {
                        const meta = fallbackMissingMeta(item);
                        return (
                          <li key={item.id}>
                            <span className="font-semibold text-[#142131]">{meta.title}:</span>{' '}
                            {meta.reason}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            </article>
          )}

          {/* CHECKLIST TAB */}
          {activeTab === 'checklist' && (
            <section className="rounded-2xl border border-[#E4DFD5] bg-white p-5">
              <div className="mb-4 flex items-center justify-between border-b border-[#EFEBE3] pb-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#142131]">
                    Deliverables Checklist
                  </h3>
                  <p className="text-xs text-[#55606E]">
                    Track key deliverables derived from confirmed requirements.
                  </p>
                </div>
                <span className="rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                  {checkedCount} / {deliverables.length} checked
                </span>
              </div>

              {deliverables.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#E4DFD5] bg-[#FAF9F6] px-4 py-6 text-center text-xs text-[#7B8490]">
                  No deliverables derived yet — confirm requirements in the Review tab first.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {deliverables.map((item, idx) => {
                    const key = `${item.title}-${idx}`;
                    const isChecked = Boolean(checkedDeliverables[key]);
                    return (
                      <li key={key}>
                        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#E4DFD5] bg-[#FAF9F6] px-3.5 py-3 transition-colors hover:bg-[#F5F2EB]">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleDeliverable(key)}
                            className="mt-0.5 h-4 w-4 rounded border-[#CFC8BA] text-green-600 focus:ring-green-600"
                          />
                          <span
                            className={`text-sm font-medium ${
                              isChecked
                                ? 'text-[#7B8490] line-through'
                                : 'text-[#142131]'
                            }`}
                          >
                            {item.title}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {/* QUESTIONS TAB */}
          {activeTab === 'questions' && (
            <section className="rounded-2xl border border-[#E4DFD5] bg-white p-5">
              <div className="mb-4 flex items-center justify-between border-b border-[#EFEBE3] pb-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#142131]">
                    Prioritised Client Questions
                  </h3>
                  <p className="text-xs text-[#55606E]">
                    Ask high-priority questions first to unblock scope and estimate.
                  </p>
                </div>
                <span className="rounded-full border border-[#E4DFD5] bg-[#F5F2EB] px-2.5 py-0.5 text-xs font-semibold text-[#142131]">
                  {questions.length}
                </span>
              </div>

              {questions.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#E4DFD5] bg-[#FAF9F6] px-4 py-6 text-center text-xs font-medium text-green-800">
                  No open questions — all key details are covered.
                </p>
              ) : (
                <ul className="space-y-3">
                  {questions.map((q, idx) => (
                    <li
                      key={q.id}
                      className="rounded-xl border border-[#E4DFD5] bg-[#FAF9F6] p-4"
                    >
                      <div className="mb-1.5 flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                            PRIORITY_BADGES[q.priority] || PRIORITY_BADGES.MEDIUM
                          }`}
                        >
                          {q.priority}
                        </span>
                        {q.category && STATUS_STYLES[q.category] && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLES[q.category].badge}`}
                          >
                            {STATUS_STYLES[q.category].label}
                          </span>
                        )}
                        <span className="text-[11px] font-medium text-[#7B8490]">
                          Q{idx + 1}
                        </span>
                      </div>
                      <p className="text-sm font-medium leading-snug text-[#142131]">
                        {q.question}
                      </p>
                      {q.relatedRequirementText && (
                        <p className="mt-1.5 text-xs text-[#55606E]">
                          Related: {q.relatedRequirementText}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </section>
      </div>
    </div>
  );
}
