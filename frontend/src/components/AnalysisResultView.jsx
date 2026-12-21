import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeftRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  FileCode2,
  FileText,
  HelpCircle,
  Layers,
  Loader2,
  LocateFixed,
  MessageSquareText,
  Plus,
  Quote,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { exportDraftBriefPdf } from '../services/analyzeService.js';
import { projectService } from '../services/projectService.js';
import { copyTextToClipboard } from '../utils/clipboard.js';
import { BriefClarityBar } from './BriefClarityBar.jsx';
import { CreateProjectModal } from './CreateProjectModal.jsx';
import {
  BRIEF_SECTIONS,
  QUESTION_PRIORITY_GROUPS,
  TBC_TEXT,
  buildClientMessage,
  buildInitialBriefSections,
  formatBriefMarkdown,
  formatBriefPlainText,
  formatChecklistMarkdown,
} from '../utils/briefHelpers.js';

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
  let match;
  while ((match = regex.exec(source)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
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
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('review');
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState(null);
  const [items, setItems] = useState(() =>
    (result?.requirements || []).map((req) => ({
      ...req,
      briefText: req.text,
    }))
  );

  // Checklist state (deliverables with editable text, add/remove, confirmed vs to be confirmed)
  const [checklist, setChecklist] = useState(() =>
    (result?.deliverables || []).map((d, idx) => ({
      id: `deliv-${idx + 1}`,
      title: typeof d === 'string' ? d : d.title,
      checked: false,
      status: 'CONFIRMED',
    }))
  );
  const [newDeliverableText, setNewDeliverableText] = useState('');
  const [newDeliverableStatus, setNewDeliverableStatus] = useState('TBC');

  // Questions state (editable + include checkbox + quote)
  const [questionItems, setQuestionItems] = useState(() => {
    const reqById = new Map((result?.requirements || []).map((r) => [r.id, r]));
    return (result?.questions || []).map((q, idx) => ({
      id: q.id || `q-${idx + 1}`,
      question: q.question,
      priority: q.priority || 'MEDIUM',
      category: q.category || 'UNCLEAR',
      originalQuote:
        q.originalQuote ||
        (q.relatedRequirementId
          ? reqById.get(q.relatedRequirementId)?.originalQuote || null
          : null),
      relatedRequirementText: q.relatedRequirementText || null,
      included: true,
    }));
  });

  // Editable "Message to client"
  const [clientMessage, setClientMessage] = useState(() =>
    buildClientMessage(
      (result?.questions || []).map((q) => ({ ...q, included: true })),
      result?.projectType || 'project'
    )
  );
  const [messageCustomized, setMessageCustomized] = useState(false);

  // Brief 12 editable sections
  const [briefSections, setBriefSections] = useState(() =>
    buildInitialBriefSections({
      projectType: result?.projectType || 'General Software',
      confirmedItems: (result?.requirements || [])
        .filter((r) => r.category === 'CONFIRMED')
        .map((r) => ({ ...r, briefText: r.text })),
      deliverables: (result?.deliverables || []).map((d) => ({
        title: typeof d === 'string' ? d : d.title,
        status: 'CONFIRMED',
      })),
    })
  );
  const [editedBriefKeys, setEditedBriefKeys] = useState(() => new Set());

  // Export & feedback states
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [toast, setToast] = useState(null);

  // Scroll/flash refs
  const [flashedCardId, setFlashedCardId] = useState(null);
  const [flashedQuoteId, setFlashedQuoteId] = useState(null);
  const cardRefs = useRef({});
  const highlightRefs = useRef({});
  const cardTimerRef = useRef(null);
  const quoteTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const nextDelivIdRef = useRef((result?.deliverables || []).length + 1);

  useEffect(() => {
    return () => {
      if (cardTimerRef.current) clearTimeout(cardTimerRef.current);
      if (quoteTimerRef.current) clearTimeout(quoteTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const originalText = analyzedText || '';
  const briefTitle =
    result?.draftBrief?.title || `${result?.projectType || 'Project'} Project Brief (Draft)`;

  const showToast = (message = 'Copied', isError = false) => {
    setToast({ message, isError });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2200);
  };

  const handleCopy = async (content, label = 'Copied') => {
    const ok = await copyTextToClipboard(content);
    if (ok) {
      showToast(label, false);
    } else {
      showToast('Could not copy automatically', true);
    }
  };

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

  // Keep unedited Brief sections synced when Review or Checklist changes
  useEffect(() => {
    const derived = buildInitialBriefSections({
      projectType: result?.projectType || 'General Software',
      confirmedItems: grouped.CONFIRMED,
      deliverables: checklist,
    });
    setBriefSections((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const section of BRIEF_SECTIONS) {
        if (!editedBriefKeys.has(section.key) && prev[section.key] !== derived[section.key]) {
          next[section.key] = derived[section.key];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [grouped.CONFIRMED, checklist, editedBriefKeys, result?.projectType]);

  // Keep "Message to client" synced with included/edited questions unless customized
  useEffect(() => {
    if (!messageCustomized) {
      setClientMessage(
        buildClientMessage(questionItems, result?.projectType || 'project')
      );
    }
  }, [questionItems, messageCustomized, result?.projectType]);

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

  const handleBriefSectionEdit = (key, value) => {
    setEditedBriefKeys((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
    setBriefSections((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetBriefSections = () => {
    setEditedBriefKeys(new Set());
    setBriefSections(
      buildInitialBriefSections({
        projectType: result?.projectType || 'General Software',
        confirmedItems: grouped.CONFIRMED,
        deliverables: checklist,
      })
    );
  };

  const handleExportPdf = async () => {
    setPdfError('');
    setExportingPdf(true);
    try {
      await exportDraftBriefPdf(
        {
          title: briefTitle,
          projectType: result?.projectType || 'General Software',
          sections: BRIEF_SECTIONS.map((s) => ({
            label: s.label,
            value: (briefSections[s.key] || '').trim() || TBC_TEXT,
          })),
          deliverables: checklist
            .filter((d) => d.title.trim())
            .map((d) => ({
              title: d.title.trim(),
              status: d.status,
            })),
          unclearItems: grouped.UNCLEAR.map((u) => ({
            text: u.text,
            originalQuote: u.originalQuote || null,
          })),
          missingItems: grouped.MISSING.map((m) => {
            const meta = fallbackMissingMeta(m);
            return { title: meta.title, reason: meta.reason };
          }),
          questions: questionItems
            .filter((q) => q.included && q.question.trim())
            .map((q) => ({
              question: q.question.trim(),
              priority: q.priority,
              originalQuote: q.originalQuote || null,
            })),
        },
        briefTitle
      );
    } catch (err) {
      setPdfError(err.message || 'Could not export PDF right now.');
    } finally {
      setExportingPdf(false);
    }
  };

  // Checklist handlers
  const handleAddDeliverable = (event) => {
    event.preventDefault();
    const trimmed = newDeliverableText.trim();
    if (!trimmed) return;
    const id = `deliv-${nextDelivIdRef.current++}`;
    setChecklist((prev) => [
      ...prev,
      { id, title: trimmed, checked: false, status: newDeliverableStatus },
    ]);
    setNewDeliverableText('');
  };

  const handleUpdateDeliverable = (id, patch) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveDeliverable = (id) => {
    setChecklist((prev) => prev.filter((item) => item.id !== id));
  };

  // Question handlers
  const handleUpdateQuestion = (id, patch) => {
    setQuestionItems((prev) =>
      prev.map((q) => (q.id === id ? { ...q, ...patch } : q))
    );
  };

  const handleSaveToDashboard = async ({ title, clientName, description }) => {
    const res = await projectService.createProjectFromAnalysis({
      title,
      clientName,
      description,
      projectType: result?.projectType || 'General Software',
      rawNotes: originalText,
      requirements: items.map((item) => ({
        text: item.category === 'CONFIRMED' ? (item.briefText || item.text) : item.text,
        originalText: item.text,
        originalQuote: item.originalQuote || null,
        category: item.category,
        source: item.source === 'AI' ? 'AI' : 'HEURISTIC',
      })),
      questions: questionItems
        .filter((q) => q.included && q.question.trim())
        .map((q) => ({
          questionText: q.question.trim(),
          context: q.originalQuote
            ? `Client quote: "${q.originalQuote.slice(0, 420)}"`
            : `${q.priority} priority follow-up`,
        })),
      deliverables: checklist
        .filter((d) => d.title.trim())
        .map((d) => ({
          title: d.title.trim(),
          status: d.status,
        })),
    });

    const createdId = res?.data?.id;
    if (createdId) {
      navigate(`/dashboard?project=${encodeURIComponent(createdId)}`);
    } else {
      navigate('/dashboard');
    }
  };

  const visibleCategories = statusFilter
    ? [statusFilter]
    : ['CONFIRMED', 'UNCLEAR', 'MISSING'];

  const checkedCount = checklist.filter((d) => d.checked).length;
  const includedQuestionsCount = questionItems.filter((q) => q.included).length;

  return (
    <div className="animate-fade-up space-y-4">
      {/* Top status bar with live Brief Clarity bar & Save to Dashboard */}
      <div className="space-y-3.5 rounded-2xl border border-[#E4DFD5] bg-white px-5 py-4 shadow-[0_2px_12px_rgba(20,33,49,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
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

          <button
            type="button"
            onClick={() => setShowSaveModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#142131] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#087F78]"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            Save to Dashboard
          </button>
        </div>

        <BriefClarityBar
          confirmed={counts.CONFIRMED}
          unclear={counts.UNCLEAR}
          missing={counts.MISSING}
        />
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
                  ? checklist.length
                  : tab.id === 'questions'
                  ? questionItems.length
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
                {['CONFIRMED', 'UNCLEAR', 'MISSING'].map((category) => {
                  const style = STATUS_STYLES[category];
                  const Icon = style.icon;
                  const isActive = statusFilter === category;
                  return (
                    <button
                      key={category}
                      type="button"
                      onClick={() =>
                        setStatusFilter((prev) => (prev === category ? null : category))
                      }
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
                          const canLocate =
                            Boolean(highlightRefs.current[req.id]) || isVerified;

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

                              {category === 'UNCLEAR' && (
                                <p className="text-sm font-medium leading-relaxed text-[#142131]">
                                  {req.text}
                                </p>
                              )}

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

          {/* BRIEF TAB */}
          {activeTab === 'brief' && (
            <div className="space-y-4">
              {/* Action bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E4DFD5] bg-white px-4 py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        formatBriefPlainText({
                          title: briefTitle,
                          sectionValues: briefSections,
                          unclearItems: grouped.UNCLEAR,
                          missingItems: grouped.MISSING.map(fallbackMissingMeta),
                        }),
                        'Copied'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D7D1C5] bg-white px-3.5 py-2 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy brief
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        formatBriefMarkdown({
                          title: briefTitle,
                          sectionValues: briefSections,
                          unclearItems: grouped.UNCLEAR,
                          missingItems: grouped.MISSING.map(fallbackMissingMeta),
                        }),
                        'Copied'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D7D1C5] bg-white px-3.5 py-2 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB]"
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    Copy as Markdown
                  </button>

                  <button
                    type="button"
                    onClick={handleExportPdf}
                    disabled={exportingPdf}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F78] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066963] disabled:opacity-60"
                  >
                    {exportingPdf ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    {exportingPdf ? 'Exporting…' : 'Export PDF'}
                  </button>
                </div>

                {editedBriefKeys.size > 0 && (
                  <button
                    type="button"
                    onClick={handleResetBriefSections}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#55606E] hover:text-[#142131]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Reset from Review
                  </button>
                )}
              </div>

              {pdfError && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700"
                >
                  {pdfError}
                </p>
              )}

              {/* 12 editable Brief sections */}
              <div className="space-y-3 rounded-2xl border border-[#E4DFD5] bg-white p-5">
                <div className="border-b border-[#EFEBE3] pb-3">
                  <h3 className="font-display text-base font-bold text-[#142131]">
                    {briefTitle}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#55606E]">
                    Filled from Confirmed items. Every field is editable; unresolved fields say &ldquo;{TBC_TEXT}&rdquo;.
                  </p>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  {BRIEF_SECTIONS.map((section) => {
                    const value = briefSections[section.key] ?? TBC_TEXT;
                    const isTbc = value.trim().toLowerCase() === TBC_TEXT.toLowerCase();
                    const isWide =
                      section.key === 'overview' ||
                      section.key === 'deliverables' ||
                      section.key === 'pagesScope' ||
                      section.key === 'features';

                    return (
                      <div key={section.key} className={isWide ? 'sm:col-span-2' : ''}>
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <label
                            htmlFor={`brief-section-${section.key}`}
                            className="text-xs font-bold uppercase tracking-wide text-[#142131]"
                          >
                            {section.label}
                          </label>
                          {isTbc ? (
                            <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                              {TBC_TEXT}
                            </span>
                          ) : (
                            <span className="rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-[10px] font-semibold text-green-800">
                              Confirmed
                            </span>
                          )}
                        </div>
                        <textarea
                          id={`brief-section-${section.key}`}
                          rows={isWide ? 3 : 2}
                          value={value}
                          onChange={(e) =>
                            handleBriefSectionEdit(section.key, e.target.value)
                          }
                          className={`w-full resize-y rounded-xl border px-3 py-2 text-sm leading-relaxed text-[#142131] focus:outline-none focus:ring-2 ${
                            isTbc
                              ? 'border-amber-200 bg-amber-50/40 italic text-amber-900 focus:border-amber-500 focus:ring-amber-500/20'
                              : 'border-[#D7D1C5] bg-[#FAF9F6] focus:border-green-600 focus:bg-white focus:ring-green-600/20'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Separate Unclear section */}
              <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 font-display text-sm font-bold text-amber-900">
                    <HelpCircle className="h-4 w-4 text-amber-600" />
                    Unclear (Needs Clarification)
                  </h4>
                  <span className="rounded-full border border-amber-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                    {counts.UNCLEAR}
                  </span>
                </div>
                {grouped.UNCLEAR.length === 0 ? (
                  <p className="text-xs italic text-amber-800/80">
                    No unclear items remaining.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {grouped.UNCLEAR.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-lg border border-amber-200 bg-white px-3.5 py-2.5 text-sm text-[#142131]"
                      >
                        <p>{item.text}</p>
                        {item.originalQuote && (
                          <p className="mt-1 text-xs italic text-[#55606E]">
                            &ldquo;{item.originalQuote}&rdquo;
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Separate Missing section */}
              <section className="rounded-2xl border border-red-200 bg-red-50/60 p-5">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 font-display text-sm font-bold text-red-800">
                    <AlertCircle className="h-4 w-4 text-red-600" />
                    Missing Details
                  </h4>
                  <span className="rounded-full border border-red-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-red-700">
                    {counts.MISSING}
                  </span>
                </div>
                {grouped.MISSING.length === 0 ? (
                  <p className="text-xs italic text-red-700/80">
                    No missing details identified.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {grouped.MISSING.map((item) => {
                      const meta = fallbackMissingMeta(item);
                      return (
                        <li
                          key={item.id}
                          className="rounded-lg border border-red-200 bg-white px-3.5 py-2.5 text-sm text-[#142131]"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{meta.title}</span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                                PRIORITY_BADGES[meta.priority] || PRIORITY_BADGES.HIGH
                              }`}
                            >
                              {meta.priority}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#4C5866]">{meta.reason}</p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          )}

          {/* CHECKLIST TAB */}
          {activeTab === 'checklist' && (
            <section className="space-y-4 rounded-2xl border border-[#E4DFD5] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEBE3] pb-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#142131]">
                    Deliverables Checklist
                  </h3>
                  <p className="text-xs text-[#55606E]">
                    Check off, edit, add, remove, or mark each item Confirmed vs To be confirmed.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-800">
                    {checkedCount} / {checklist.length} done
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(formatChecklistMarkdown(checklist), 'Copied')
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D7D1C5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#142131] transition-colors hover:bg-[#F5F2EB]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy checklist
                  </button>
                </div>
              </div>

              {checklist.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#E4DFD5] bg-[#FAF9F6] px-4 py-6 text-center text-xs text-[#7B8490]">
                  No deliverables yet — add one below.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {checklist.map((item) => {
                    const isConfirmed = item.status === 'CONFIRMED';
                    return (
                      <li
                        key={item.id}
                        className={`flex flex-col gap-2.5 rounded-xl border border-[#E4DFD5] border-l-4 bg-[#FAF9F6] p-3 sm:flex-row sm:items-center ${
                          isConfirmed ? 'border-l-green-600' : 'border-l-amber-500'
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={() =>
                              handleUpdateDeliverable(item.id, {
                                checked: !item.checked,
                              })
                            }
                            aria-label={`Mark "${item.title}" complete`}
                            className="h-4 w-4 shrink-0 rounded border-[#CFC8BA] text-green-600 focus:ring-green-600"
                          />
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) =>
                              handleUpdateDeliverable(item.id, {
                                title: e.target.value,
                              })
                            }
                            aria-label="Deliverable text"
                            className={`w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-medium focus:border-[#D7D1C5] focus:bg-white focus:outline-none ${
                              item.checked
                                ? 'text-[#7B8490] line-through'
                                : 'text-[#142131]'
                            }`}
                          />
                        </div>

                        <div className="flex shrink-0 items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateDeliverable(item.id, {
                                status: isConfirmed ? 'TBC' : 'CONFIRMED',
                              })
                            }
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                              isConfirmed
                                ? 'border-green-200 bg-green-50 text-green-800 hover:bg-green-100'
                                : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            }`}
                          >
                            {isConfirmed ? 'Confirmed' : 'To be confirmed'}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveDeliverable(item.id)}
                            aria-label={`Remove "${item.title}"`}
                            title="Remove item"
                            className="rounded-lg p-1.5 text-[#55606E] transition-colors hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Add deliverable form */}
              <form
                onSubmit={handleAddDeliverable}
                className="flex flex-col gap-2 border-t border-[#EFEBE3] pt-3 sm:flex-row"
              >
                <input
                  type="text"
                  value={newDeliverableText}
                  onChange={(e) => setNewDeliverableText(e.target.value)}
                  placeholder="Add a deliverable item..."
                  className="flex-1 rounded-xl border border-[#D7D1C5] bg-white px-3.5 py-2 text-sm text-[#142131] placeholder:text-[#8A94A0] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
                />
                <select
                  value={newDeliverableStatus}
                  onChange={(e) => setNewDeliverableStatus(e.target.value)}
                  aria-label="New deliverable status"
                  className="rounded-xl border border-[#D7D1C5] bg-white px-3 py-2 text-xs font-semibold text-[#142131] focus:border-[#087F78] focus:outline-none"
                >
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="TBC">To be confirmed</option>
                </select>
                <button
                  type="submit"
                  disabled={!newDeliverableText.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#142131] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#087F78] disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  Add
                </button>
              </form>
            </section>
          )}

          {/* QUESTIONS TAB */}
          {activeTab === 'questions' && (
            <div className="space-y-4">
              {questionItems.length === 0 ? (
                <section className="rounded-2xl border border-dashed border-[#E4DFD5] bg-white px-6 py-10 text-center text-xs font-medium text-green-800">
                  No open questions — all key details are covered.
                </section>
              ) : (
                QUESTION_PRIORITY_GROUPS.map((group) => {
                  const groupQuestions = questionItems.filter(
                    (q) => q.priority === group.key
                  );
                  if (groupQuestions.length === 0) return null;

                  return (
                    <section
                      key={group.key}
                      className="rounded-2xl border border-[#E4DFD5] bg-white p-5"
                    >
                      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#EFEBE3] pb-2.5">
                        <h3 className="font-display text-sm font-bold text-[#142131]">
                          {group.label}
                        </h3>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${group.badge}`}
                        >
                          {groupQuestions.length}
                        </span>
                      </div>

                      <ul className="space-y-3">
                        {groupQuestions.map((q) => (
                          <li
                            key={q.id}
                            className="rounded-xl border border-[#E4DFD5] bg-[#FAF9F6] p-3.5"
                          >
                            <div className="flex items-start gap-2.5">
                              <input
                                type="checkbox"
                                checked={q.included}
                                onChange={() =>
                                  handleUpdateQuestion(q.id, {
                                    included: !q.included,
                                  })
                                }
                                aria-label="Include question in message to client"
                                className="mt-2 h-4 w-4 shrink-0 rounded border-[#CFC8BA] text-[#087F78] focus:ring-[#087F78]"
                              />
                              <div className="min-w-0 flex-1 space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${group.badge}`}
                                  >
                                    {group.label}
                                  </span>
                                  <span className="text-[11px] text-[#7B8490]">
                                    {q.included ? 'Included in message' : 'Excluded'}
                                  </span>
                                </div>

                                <textarea
                                  rows={2}
                                  value={q.question}
                                  onChange={(e) =>
                                    handleUpdateQuestion(q.id, {
                                      question: e.target.value,
                                    })
                                  }
                                  aria-label="Editable client question"
                                  className="w-full resize-y rounded-lg border border-[#D7D1C5] bg-white px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
                                />

                                {q.originalQuote && (
                                  <div className="flex items-start gap-1.5 rounded-lg border border-[#ECE7DD] bg-white px-2.5 py-1.5 text-xs text-[#55606E]">
                                    <Quote className="mt-0.5 h-3 w-3 shrink-0 text-[#7B8490]" />
                                    <span className="italic">
                                      &ldquo;{q.originalQuote}&rdquo;
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })
              )}

              {/* Message to client */}
              <section className="rounded-2xl border border-[#CBE4E1] bg-white p-5 shadow-[0_2px_10px_rgba(20,33,49,0.04)]">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#142131]">
                      Message to client
                    </h3>
                    <p className="text-xs text-[#55606E]">
                      WhatsApp / email ready ({includedQuestionsCount} question
                      {includedQuestionsCount === 1 ? '' : 's'} included)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {messageCustomized && (
                      <button
                        type="button"
                        onClick={() => {
                          setMessageCustomized(false);
                          setClientMessage(
                            buildClientMessage(
                              questionItems,
                              result?.projectType || 'project'
                            )
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#55606E] hover:bg-[#F5F2EB] hover:text-[#142131]"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Rebuild
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopy(clientMessage, 'Copied')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F78] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066963]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy message
                    </button>
                  </div>
                </div>

                <textarea
                  rows={8}
                  value={clientMessage}
                  onChange={(e) => {
                    setMessageCustomized(true);
                    setClientMessage(e.target.value);
                  }}
                  aria-label="Message to client"
                  className="w-full resize-y rounded-xl border border-[#D7D1C5] bg-[#FAF9F6] px-3.5 py-3 text-sm leading-relaxed text-[#142131] focus:border-[#087F78] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
                />
              </section>
            </div>
          )}
        </section>
      </div>

      {/* Save to Dashboard Modal */}
      <CreateProjectModal
        open={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        onCreate={handleSaveToDashboard}
        eyebrow="Save Workspace"
        heading="Save this analysis to Dashboard"
        submitLabel="Save & Open Project"
        defaultTitle={`${result.projectType || 'Project'} Brief`}
        defaultDescription={(briefSections.overview || '').slice(0, 400)}
      />

      {/* Copied Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-lg ${
            toast.isError
              ? 'bg-red-700 text-white'
              : 'bg-[#142131] text-white'
          }`}
        >
          {!toast.isError && <Check className="h-3.5 w-3.5 text-green-400" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
