import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Database,
  FileText,
  FlaskConical,
  Flag,
  FolderOpen,
  GitCompareArrows,
  Loader2,
  MessageSquareText,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { projectService } from '../services/projectService.js';
import { useApiHealth } from '../hooks/useApiHealth.js';
import { usePreferences } from '../hooks/usePreferences.js';
import { BriefClarityBar } from '../components/BriefClarityBar.jsx';
import { CreateProjectModal } from '../components/CreateProjectModal.jsx';
import { RequirementsSection } from '../components/RequirementsSection.jsx';
import { ClientResponsesSection } from '../components/ClientResponsesSection.jsx';
import { CoverageSection } from '../components/CoverageSection.jsx';
import { TestCasesSection } from '../components/TestCasesSection.jsx';
import { ConflictsSection } from '../components/ConflictsSection.jsx';
import { PrioritySection } from '../components/PrioritySection.jsx';
import { FinalBriefSection } from '../components/FinalBriefSection.jsx';
import { EstimatorsSection } from '../components/EstimatorsSection.jsx';
import { computeCoverage, computeReadinessFromCounts } from '../utils/coverage.js';

const TABS = [
  { id: 'requirements', label: 'Requirements', icon: ClipboardList },
  { id: 'priorities', label: 'Priority', icon: Flag },
  { id: 'conflicts', label: 'Conflicts', icon: GitCompareArrows },
  { id: 'responses', label: 'Client Responses', icon: MessageSquareText },
  { id: 'coverage', label: 'Coverage', icon: BarChart3 },
  { id: 'testCases', label: 'Test Cases', icon: FlaskConical },
  { id: 'brief', label: 'Final Brief & PDF', icon: FileText },
  { id: 'estimates', label: 'Cost & Time Estimates', icon: Calculator },
];

function NotificationBanner({ notification, onDismiss }) {
  if (!notification) return null;
  const isError = notification.type === 'error';
  const isWarning = notification.type === 'warning';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-3 rounded-[12px] border px-4 py-2.5 text-[13px] ${
        isError
          ? 'border-[#BA1A1A]/30 bg-[#FFDAD6] text-[#93000A]'
          : isWarning
          ? 'border-[#D9CBBF] bg-[#FEF3C7] text-[#92400E]'
          : 'border-[#D9CBBF] bg-[#DCFCE7] text-[#166534]'
      }`}
    >
      <div className="flex items-start gap-2.5">
        {isError || isWarning ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <span>{notification.message}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="text-xs font-semibold opacity-75 hover:opacity-100"
      >
        Dismiss
      </button>
    </div>
  );
}

function ClarityGauge({ percent }) {
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" className="shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="24" cy="24" r={radius} fill="none" stroke="#EDE2D6" strokeWidth="4.5" />
      <circle
        cx="24"
        cy="24"
        r={radius}
        fill="none"
        stroke="#00288E"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        className="transition-all duration-300"
      />
    </svg>
  );
}

export default function Dashboard() {
  const { pathname } = useLocation();
  const isProjectsRoute = pathname.startsWith('/projects');
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedProjectId = searchParams.get('project');

  const { ai: aiConfig } = useApiHealth();
  const { preferences } = usePreferences();

  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [activeTab, setActiveTab] = useState(
    preferences.defaultDashboardTab || 'requirements'
  );

  const [loadingList, setLoadingList] = useState(true);
  const [loadingProject, setLoadingProject] = useState(false);
  const [dbError, setDbError] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [confirmDeleteProject, setConfirmDeleteProject] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);
  const [notification, setNotification] = useState(null);

  const [projectSearch, setProjectSearch] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState('ALL');

  const [rawNotes, setRawNotes] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [editingMeta, setEditingMeta] = useState(false);
  const [metaDraft, setMetaDraft] = useState({ title: '', clientName: '', description: '' });
  const [savingMeta, setSavingMeta] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [briefError, setBriefError] = useState('');

  // Draft Test Cases states (keyed by projectId, not persisted to DB)
  const [testCasesByProject, setTestCasesByProject] = useState({});
  const [generatingTestCases, setGeneratingTestCases] = useState(false);
  const [testCasesError, setTestCasesError] = useState('');

  // Conflict detector states
  const [detectingConflicts, setDetectingConflicts] = useState(false);
  const [conflictError, setConflictError] = useState('');
  const [lastConflictMeta, setLastConflictMeta] = useState(null);

  // Requirement priority states
  const [classifyingPriorities, setClassifyingPriorities] = useState(false);
  const [priorityError, setPriorityError] = useState('');
  const [lastPriorityMeta, setLastPriorityMeta] = useState(null);

  const [lastAnalyzer, setLastAnalyzer] = useState(null);
  const rawNotesRef = useRef(null);

  const notify = useCallback((type, message) => {
    setNotification({ type, message });
  }, []);

  const loadProjects = useCallback(async () => {
    setLoadingList(true);
    setDbError('');
    try {
      const response = await projectService.listProjects();
      setProjects(response?.data || []);
    } catch (error) {
      setDbError(error.message || 'Unable to load projects from the database.');
      setProjects([]);
      setActiveProject(null);
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadProjectDetail = useCallback(
    async (projectId) => {
      if (!projectId) {
        setActiveProject(null);
        return;
      }

      setLoadingProject(true);
      try {
        const response = await projectService.getProject(projectId);
        const proj = response?.data || null;
        setActiveProject(proj);
        setRawNotes(proj?.rawNotes || '');
        setMetaDraft({
          title: proj?.title || '',
          clientName: proj?.clientName || '',
          description: proj?.description || '',
        });
      } catch (error) {
        notify('error', error.message || 'Failed to load project workspace.');
        setActiveProject(null);
      } finally {
        setLoadingProject(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    setBriefError('');
    setTestCasesError('');
    if (selectedProjectId) {
      loadProjectDetail(selectedProjectId);
      setEditingMeta(false);
      setConfirmDeleteProject(false);
      setConflictError('');
      setLastConflictMeta(null);
      setPriorityError('');
      setLastPriorityMeta(null);
    } else {
      setActiveProject(null);
    }
  }, [selectedProjectId, loadProjectDetail]);

  const openProjectWorkspace = (projectId) => {
    setActiveTab(preferences.defaultDashboardTab || 'requirements');
    setSearchParams({ project: projectId });
  };

  const closeProjectWorkspace = () => {
    setSearchParams({});
  };

  const refreshActive = async () => {
    if (!selectedProjectId) return;
    await Promise.all([
      loadProjectDetail(selectedProjectId),
      projectService
        .listProjects()
        .then((res) => setProjects(res?.data || []))
        .catch(() => {}),
    ]);
  };

  const handleCreateProject = async (data) => {
    const res = await projectService.createProject(data);
    const created = res?.data;
    await loadProjects();
    if (created?.id) {
      setActiveTab(preferences.defaultDashboardTab || 'requirements');
      setSearchParams({ project: created.id });
    }
    notify('success', `Project "${created.title}" created.`);
  };

  const handleDeleteProject = async () => {
    if (!activeProject) return;
    setDeletingProject(true);
    try {
      await projectService.deleteProject(activeProject.id);
      setConfirmDeleteProject(false);
      notify('success', `Project "${activeProject.title}" deleted.`);
      setSearchParams({}, { replace: true });
      await loadProjects();
    } catch (error) {
      notify('error', error.message || 'Could not delete project.');
    } finally {
      setDeletingProject(false);
    }
  };

  const handleStatusChange = async (nextStatus) => {
    if (!activeProject || activeProject.status === nextStatus) return;
    setUpdatingStatus(true);
    try {
      await projectService.updateProject(activeProject.id, { status: nextStatus });
      await refreshActive();
      notify('success', `Project status updated to ${nextStatus}.`);
    } catch (error) {
      notify('error', error.message || 'Could not update project status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSaveMeta = async (event) => {
    event.preventDefault();
    if (!activeProject) return;
    if (metaDraft.title.trim().length < 2) {
      notify('error', 'Project title must be at least 2 characters.');
      return;
    }

    setSavingMeta(true);
    try {
      await projectService.updateProject(activeProject.id, {
        title: metaDraft.title.trim(),
        clientName: metaDraft.clientName.trim() || null,
        description: metaDraft.description.trim() || null,
      });
      setEditingMeta(false);
      await refreshActive();
      notify('success', 'Project details updated.');
    } catch (error) {
      notify('error', error.message || 'Could not update project details.');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleAnalyze = async (event) => {
    event.preventDefault();
    if (!activeProject) return;

    const trimmed = rawNotes.trim();
    if (trimmed.length < 10) {
      notify('error', 'Please enter at least 10 characters of client notes to analyze.');
      return;
    }

    setAnalyzing(true);
    try {
      const res = await projectService.analyzeRequirements(activeProject.id, {
        rawNotes: trimmed,
        replaceExisting,
      });
      const analysis = res?.data?.analysis;
      setActiveProject(res?.data?.project || null);
      projectService
        .listProjects()
        .then((listRes) => setProjects(listRes?.data || []))
        .catch(() => {});
      setActiveTab('requirements');
      setLastAnalyzer(analysis || null);
      if (analysis?.conflictAnalysisSource) {
        setLastConflictMeta({
          analysisSource: analysis.conflictAnalysisSource,
          conflictsDetected: analysis.conflictsDetected ?? 0,
          needsReviewCount: analysis.conflictsNeedsReview ?? 0,
        });
      }
      if (analysis?.priorityAnalysisSource) {
        setLastPriorityMeta({
          analysisSource: analysis.priorityAnalysisSource,
          updatedCount: analysis.prioritiesUpdated ?? 0,
        });
      }
      const conflictSuffix =
        analysis?.conflictsNeedsReview > 0
          ? ` Detected ${analysis.conflictsNeedsReview} potential conflict${
              analysis.conflictsNeedsReview === 1 ? '' : 's'
            } to review.`
          : '';
      if (analysis?.fallbackUsed) {
        notify(
          'warning',
          `${analysis.providerError?.message || 'Configured AI provider failed.'} Used heuristic fallback (not live AI): added ${analysis?.requirementsCreated ?? 0} requirements and ${analysis?.questionsCreated ?? 0} client questions.${conflictSuffix}`
        );
      } else {
        const sourceLabel =
          analysis?.analysisSource === 'gemini'
            ? `Gemini (${analysis.model || 'gemini-3.5-flash-lite'})`
            : analysis?.analysisSource === 'openai'
            ? `OpenAI (${analysis.model || 'gpt-4o-mini'})`
            : 'heuristic analyzer';
        notify(
          'success',
          `Analyzed notes with ${sourceLabel}: added ${analysis?.requirementsCreated ?? 0} requirements and ${analysis?.questionsCreated ?? 0} client questions.${conflictSuffix}`
        );
      }
    } catch (error) {
      notify('error', error.message || 'Failed to analyze client notes.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAddRequirement = async (data) => {
    if (!activeProject) return;
    await projectService.createRequirement(activeProject.id, data);
    await refreshActive();
    notify('success', 'Requirement added and saved.');
  };

  const handleUpdateRequirement = async (id, data) => {
    try {
      await projectService.updateRequirement(id, data);
      await refreshActive();
      notify('success', 'Requirement updated and saved.');
    } catch (error) {
      notify('error', error.message || 'Could not update requirement.');
      throw error;
    }
  };

  const handleDeleteRequirement = async (id) => {
    try {
      await projectService.deleteRequirement(id);
      await refreshActive();
      notify('success', 'Requirement removed.');
    } catch (error) {
      notify('error', error.message || 'Could not remove requirement.');
    }
  };

  const handleAddQuestion = async (data) => {
    if (!activeProject) return;
    await projectService.createQuestion(activeProject.id, data);
    await refreshActive();
    notify('success', 'Client question added.');
  };

  const handleSaveResponse = async (questionId, responseText) => {
    await projectService.saveResponse(questionId, responseText);
    await refreshActive();
    notify('success', 'Client response saved.');
  };

  const handleUpdateResponse = async (responseId, responseText) => {
    await projectService.updateResponse(responseId, responseText);
    await refreshActive();
    notify('success', 'Client response updated.');
  };

  const handleSuggestUpdate = async (responseId) => {
    const res = await projectService.suggestUpdate(responseId);
    const meta = res?.data?.meta;
    await refreshActive();
    if (meta?.fallbackUsed) {
      notify(
        'warning',
        `${meta.providerError?.message || 'Configured AI provider failed.'} Generated a heuristic suggestion for review.`
      );
    } else if (meta?.analysisSource === 'gemini') {
      notify('success', 'Gemini suggestion is ready for review.');
    } else if (meta?.analysisSource === 'openai') {
      notify('success', 'OpenAI suggestion is ready for review.');
    } else {
      notify('success', 'Heuristic suggestion is ready for review.');
    }
  };

  const handleApproveSuggestion = async (suggestionId, overrides) => {
    try {
      await projectService.approveSuggestion(suggestionId, overrides);
      await refreshActive();
      notify('success', 'Update approved and applied to the requirement and brief.');
    } catch (error) {
      notify('error', error.message || 'Could not approve suggestion.');
    }
  };

  const handleRejectSuggestion = async (suggestionId) => {
    try {
      await projectService.rejectSuggestion(suggestionId);
      await refreshActive();
      notify('success', 'Suggested update rejected.');
    } catch (error) {
      notify('error', error.message || 'Could not reject suggestion.');
    }
  };

  // Requirement priority handlers
  const handleClassifyPriorities = async (preserveManual = true) => {
    if (!activeProject) return;
    setClassifyingPriorities(true);
    setPriorityError('');
    try {
      const res = await projectService.classifyPriorities(activeProject.id, {
        preserveManual,
      });
      const updatedRequirements = res?.data?.requirements || [];
      const meta = res?.data?.meta || null;
      setLastPriorityMeta(meta);
      setActiveProject((prev) => {
        if (!prev || prev.id !== activeProject.id) return prev;
        const byId = new Map(updatedRequirements.map((r) => [r.id, r]));
        const mergedRequirements = (prev.requirements || []).map((req) => {
          const updated = byId.get(req.id);
          return updated
            ? {
                ...req,
                priority: updated.priority,
                priorityReason: updated.priorityReason,
                prioritySource: updated.prioritySource,
              }
            : req;
        });
        return { ...prev, requirements: mergedRequirements };
      });
      projectService
        .listProjects()
        .then((listRes) => setProjects(listRes?.data || []))
        .catch(() => {});

      const updatedCount = meta?.updatedCount ?? 0;
      if (meta?.fallbackUsed) {
        notify(
          'warning',
          `${meta.providerError?.message || 'Configured AI provider failed.'} Used heuristic priority classification (not live AI): updated ${updatedCount} requirement${updatedCount === 1 ? '' : 's'}.`
        );
      } else {
        notify(
          'success',
          `Priority classification complete: updated ${updatedCount} requirement${updatedCount === 1 ? '' : 's'}${
            meta?.preservedManualCount > 0
              ? ` (${meta.preservedManualCount} manual override${
                  meta.preservedManualCount === 1 ? '' : 's'
                } preserved)`
              : ''
          }.`
        );
      }
    } catch (error) {
      const msg = error.message || 'Could not classify requirement priorities.';
      setPriorityError(msg);
      notify('error', msg);
    } finally {
      setClassifyingPriorities(false);
    }
  };

  const handleUpdatePriority = async (requirementId, priority) => {
    setPriorityError('');
    try {
      const res = await projectService.updateRequirementPriority(requirementId, {
        priority,
      });
      const updated = res?.data;
      setActiveProject((prev) => {
        if (!prev) return prev;
        const nextRequirements = (prev.requirements || []).map((req) =>
          req.id === requirementId
            ? {
                ...req,
                priority: updated.priority,
                priorityReason: updated.priorityReason,
                prioritySource: updated.prioritySource,
              }
            : req
        );
        return { ...prev, requirements: nextRequirements };
      });
      projectService
        .listProjects()
        .then((listRes) => setProjects(listRes?.data || []))
        .catch(() => {});
      notify('success', `Priority updated to ${priority.charAt(0) + priority.slice(1).toLowerCase()}.`);
    } catch (error) {
      const msg = error.message || 'Could not update requirement priority.';
      setPriorityError(msg);
      notify('error', msg);
    }
  };

  // Conflict detector handlers
  const handleDetectConflicts = async () => {
    if (!activeProject) return;
    setDetectingConflicts(true);
    setConflictError('');
    try {
      const res = await projectService.detectConflicts(activeProject.id);
      const conflictsList = res?.data?.conflicts || [];
      const meta = res?.data?.meta || null;
      setLastConflictMeta(meta);
      setActiveProject((prev) =>
        prev && prev.id === activeProject.id
          ? { ...prev, conflicts: conflictsList }
          : prev
      );
      projectService
        .listProjects()
        .then((listRes) => setProjects(listRes?.data || []))
        .catch(() => {});

      const count = meta?.conflictsDetected ?? conflictsList.length;
      if (meta?.fallbackUsed) {
        notify(
          'warning',
          `${meta.providerError?.message || 'Configured AI provider failed.'} Used heuristic conflict check (not live AI): found ${count} potential conflict${count === 1 ? '' : 's'}.`
        );
      } else {
        notify(
          'success',
          count > 0
            ? `Conflict check complete: ${count} potential conflict${count === 1 ? '' : 's'} flagged for review.`
            : 'Conflict check complete: no potential conflicts detected.'
        );
      }
    } catch (error) {
      const msg = error.message || 'Could not run conflict detection.';
      setConflictError(msg);
      notify('error', msg);
    } finally {
      setDetectingConflicts(false);
    }
  };

  const handleUpdateConflictStatus = async (conflictId, status) => {
    setConflictError('');
    try {
      const res = await projectService.updateConflictStatus(conflictId, status);
      const updated = res?.data;
      setActiveProject((prev) => {
        if (!prev) return prev;
        const nextConflicts = (prev.conflicts || []).map((c) =>
          c.id === conflictId ? updated : c
        );
        return { ...prev, conflicts: nextConflicts };
      });
      projectService
        .listProjects()
        .then((listRes) => setProjects(listRes?.data || []))
        .catch(() => {});
      notify(
        'success',
        status === 'RESOLVED'
          ? 'Conflict marked as Resolved.'
          : 'Conflict marked as Needs Review.'
      );
    } catch (error) {
      const msg = error.message || 'Could not update conflict status.';
      setConflictError(msg);
      notify('error', msg);
    }
  };

  // Brief & PDF handlers
  const handleGenerateBrief = async () => {
    if (!activeProject) return;
    setGeneratingBrief(true);
    setBriefError('');
    try {
      await projectService.generateBrief(activeProject.id);
      await refreshActive();
      setActiveTab('brief');
      notify('success', 'Final project brief generated from the latest saved requirements.');
    } catch (error) {
      const message = error.message || 'Could not generate final brief.';
      setBriefError(message);
      notify('error', message);
    } finally {
      setGeneratingBrief(false);
    }
  };

  const handleSaveBriefField = async (fieldKey, value) => {
    if (!activeProject) return null;
    setBriefError('');
    const res = await projectService.updateBriefFields(activeProject.id, {
      [fieldKey]: value,
    });
    const updatedBrief = res?.data || null;
    if (updatedBrief) {
      setActiveProject((prev) => (prev ? { ...prev, brief: updatedBrief } : prev));
    }
    projectService
      .listProjects()
      .then((listRes) => setProjects(listRes?.data || []))
      .catch(() => {});
    return updatedBrief;
  };

  const handleExportPdf = async () => {
    if (!activeProject || !activeProject.brief) return;
    setExportingPdf(true);
    setBriefError('');
    try {
      const { filename } = await projectService.exportBriefPdf(
        activeProject.id,
        activeProject.title
      );
      notify('success', `Exported PDF: ${filename}`);
    } catch (error) {
      const message = error.message || 'Could not export PDF.';
      setBriefError(message);
      notify('error', message);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleGenerateTestCases = async () => {
    if (!activeProject) return;
    setGeneratingTestCases(true);
    setTestCasesError('');
    try {
      const res = await projectService.generateTestCases(activeProject.id);
      const payload = res?.data;
      const stampedCases = (payload?.testCases || []).map((tc, idx) => ({
        ...tc,
        localId: `tc-${Date.now()}-${idx}`,
      }));
      setTestCasesByProject((prev) => ({
        ...prev,
        [activeProject.id]: {
          source: payload?.source || 'ai',
          requirements: payload?.requirements || [],
          testCases: stampedCases,
        },
      }));
      if (payload?.source === 'fallback') {
        notify('warning', 'AI was unavailable. Basic template test cases were generated.');
      } else {
        notify('success', `Generated ${stampedCases.length} draft test cases.`);
      }
    } catch (error) {
      const message = error.message || 'Could not generate draft test cases.';
      setTestCasesError(message);
      notify('error', message);
    } finally {
      setGeneratingTestCases(false);
    }
  };

  const handleUpdateTestCases = (nextCases) => {
    if (!activeProject) return;
    setTestCasesByProject((prev) => ({
      ...prev,
      [activeProject.id]: {
        ...(prev[activeProject.id] || { source: 'ai', requirements: [] }),
        testCases: nextCases,
      },
    }));
  };

  const requirements = activeProject?.requirements || [];
  const highPriorityCount = requirements.filter((r) => r.priority === 'HIGH').length;
  const conflicts = activeProject?.conflicts || [];
  const openConflictsCount = conflicts.filter(
    (c) => c.status === 'NEEDS_REVIEW'
  ).length;
  const questions = activeProject?.questions || [];
  const confirmedRequirements = requirements.filter((r) => r.category === 'CONFIRMED');
  const currentTestCaseData = activeProject
    ? testCasesByProject[activeProject.id] || null
    : null;
  const coverageSummary = computeCoverage(requirements);
  const pendingSuggestionsCount = questions.reduce((count, q) => {
    const latest = q.responses?.[0];
    return count + (latest?.suggestions?.some((s) => s.status === 'PENDING') ? 1 : 0);
  }, 0);
  const tabBadges = {
    requirements: requirements.length,
    priorities: requirements.length,
    conflicts: conflicts.length,
    responses: questions.length,
    coverage: requirements.length > 0 ? `${coverageSummary.readinessScore}%` : null,
    testCases: currentTestCaseData ? currentTestCaseData.testCases.length : null,
    brief: activeProject?.brief ? `v${activeProject.brief.version}` : null,
  };

  const handleFocusAnalyze = () => {
    rawNotesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    rawNotesRef.current?.focus();
  };

  const activeConfirmed = requirements.filter((r) => r.category === 'CONFIRMED').length;
  const activeUnclear = requirements.filter((r) => r.category === 'UNCLEAR').length;
  const activeMissing = requirements.filter((r) => r.category === 'MISSING').length;

  const workspaceStats = useMemo(() => {
    let confirmedTotal = 0;
    let unclearTotal = 0;
    let missingTotal = 0;
    let briefsReady = 0;
    let activeCount = 0;
    let draftCount = 0;
    let archivedCount = 0;
    for (const p of projects) {
      confirmedTotal += p.requirementCounts?.confirmed ?? 0;
      unclearTotal += p.requirementCounts?.unclear ?? 0;
      missingTotal += p.requirementCounts?.missing ?? 0;
      if (p.brief) briefsReady += 1;
      if (p.status === 'ACTIVE') activeCount += 1;
      else if (p.status === 'ARCHIVED') archivedCount += 1;
      else draftCount += 1;
    }
    const allReqs = confirmedTotal + unclearTotal + missingTotal;
    const clarityPct = allReqs > 0 ? Math.round((confirmedTotal / allReqs) * 100) : 0;
    return {
      totalProjects: projects.length,
      confirmedTotal,
      unclearTotal,
      missingTotal,
      allReqs,
      clarityPct,
      briefsReady,
      activeCount,
      draftCount,
      archivedCount,
    };
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    return projects.filter((proj) => {
      if (projectStatusFilter !== 'ALL' && proj.status !== projectStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        proj.title.toLowerCase().includes(q) ||
        (proj.clientName || '').toLowerCase().includes(q)
      );
    });
  }, [projects, projectSearch, projectStatusFilter]);

  const rowPad = preferences.tableDensity === 'compact' ? 'py-2.5' : 'py-3.5';

  return (
    <div className="space-y-6">
      {/* Top Page Header (Title + New Project) */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col items-start gap-1.5">
          {selectedProjectId ? (
            <button
              type="button"
              onClick={closeProjectWorkspace}
              className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#00288E] hover:text-[#1E40AF]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to {isProjectsRoute ? 'All Projects' : 'Dashboard Overview'}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D9CBBF] bg-[#E8D5C4]/70 px-3 py-1 text-[12px] font-semibold text-[#1A1B22]">
              <Sparkles className="h-3.5 w-3.5 text-[#1D4ED8]" aria-hidden="true" />
              <span>AI-Powered Project Brief Workspace</span>
            </span>
          )}
          <h2 className="font-['Afacad_Flux',sans-serif] text-[30px] font-bold leading-[36px] tracking-[-0.4px] text-[#1A1B22] sm:text-[36px] sm:leading-[42px]">
            {selectedProjectId
              ? activeProject?.title || 'Project Workspace'
              : isProjectsRoute
              ? 'Past Briefs & Projects'
              : 'Workspace Overview'}
          </h2>
          <p className="text-[15px] text-[#444653]">
            {selectedProjectId
              ? 'Analyze client notes, review requirements, manage client responses, and export the A4 scoping report.'
              : 'Access and manage your project briefs, track scope clarity, or start a new scoping workspace.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          disabled={Boolean(dbError)}
          className="inline-flex items-center gap-2 rounded-[8px] bg-[#00288E] px-5 py-2.5 text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          New Project
        </button>
      </div>

      <NotificationBanner
        notification={notification}
        onDismiss={() => setNotification(null)}
      />

      {dbError && (
        <section className="rounded-[16px] border border-[#D9CBBF] bg-[#FFFDFB] p-5 text-[#92400E] shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Database className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" />
              <div className="space-y-1">
                <h3 className="font-['Afacad_Flux',sans-serif] text-[16px] font-bold text-[#1A1B22]">
                  PostgreSQL Database Not Connected
                </h3>
                <p className="text-[13px] text-[#444653]">{dbError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={loadProjects}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#D9CBBF] bg-[#F4ECE4] px-3 py-1.5 text-xs font-semibold text-[#1A1B22] hover:bg-[#EDE2D6]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Connection
            </button>
          </div>
        </section>
      )}

      {loadingList && !dbError && !selectedProjectId && (
        <div className="flex items-center justify-center rounded-[16px] border border-[#D9CBBF] bg-[#FFFDFB] py-20 text-sm text-[#444653] shadow-sm">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#00288E]" />
          Loading projects…
        </div>
      )}

      {!loadingList && !dbError && projects.length === 0 && !selectedProjectId && (
        <section className="flex min-h-[320px] flex-col items-center justify-center rounded-[16px] border border-dashed border-[#C8A992] bg-[#FFFDFB] px-6 py-14 text-center shadow-sm">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-[12px] border border-[#D9CBBF] bg-[#DDE1FF] text-[#00288E]">
            <FolderOpen className="h-6 w-6" />
          </div>
          <h3 className="font-['Afacad_Flux',sans-serif] text-[22px] font-bold text-[#1A1B22]">
            No projects yet
          </h3>
          <p className="mt-1.5 max-w-md text-[14px] leading-relaxed text-[#444653]">
            Create your first project to analyze client notes, review requirements, estimate cost &amp; timeline, and export an A4 PDF report.
          </p>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-[8px] bg-[#00288E] px-5 py-2.5 text-[14px] font-semibold text-white hover:bg-[#1E40AF]"
          >
            <Plus className="h-4 w-4" />
            Create Your First Project
          </button>
        </section>
      )}

      {/* === OVERVIEW / PROJECTS LIST (Separated from Project Workspace) === */}
      {!loadingList && !dbError && projects.length > 0 && !selectedProjectId && (
        <div className="space-y-6">
          {/* KPI strip on /dashboard Overview — BriefCraft reference card style */}
          {!isProjectsRoute && (
            <section
              aria-label="Workspace overview"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              <div className="rounded-[16px] border border-[#D9CBBF] bg-[#FFFDFB] p-5 shadow-sm transition-colors hover:border-[#1D4ED8]/50">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 whitespace-nowrap text-[12px] font-semibold uppercase tracking-[0.06em] text-[#444653]">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[#DDE1FF] text-[#00288E]">
                      <FolderOpen className="h-3.5 w-3.5" />
                    </span>
                    Projects
                  </span>
                  <span className="whitespace-nowrap font-['Source_Code_Pro',monospace] text-[11px] font-medium text-[#757684]">
                    {workspaceStats.activeCount} active · {workspaceStats.draftCount} draft
                  </span>
                </div>
                <p className="mt-3 font-['Afacad_Flux',sans-serif] text-[34px] font-bold leading-none tabular-nums text-[#1A1B22]">
                  {workspaceStats.totalProjects}
                </p>
                <div className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-[#EDE2D6]">
                  {workspaceStats.activeCount > 0 && (
                    <div
                      className="bg-[#15803D]"
                      style={{
                        width: `${(workspaceStats.activeCount / workspaceStats.totalProjects) * 100}%`,
                      }}
                    />
                  )}
                  {workspaceStats.draftCount > 0 && (
                    <div
                      className="bg-[#B45309]"
                      style={{
                        width: `${(workspaceStats.draftCount / workspaceStats.totalProjects) * 100}%`,
                      }}
                    />
                  )}
                  {workspaceStats.archivedCount > 0 && (
                    <div
                      className="bg-[#757684]"
                      style={{
                        width: `${(workspaceStats.archivedCount / workspaceStats.totalProjects) * 100}%`,
                      }}
                    />
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-[16px] border border-[#D9CBBF] bg-[#FFFDFB] p-5 shadow-sm transition-colors hover:border-[#1D4ED8]/50">
                <div>
                  <span className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#444653]">
                    <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#F3E5DA] text-[#00288E]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                    Scope Clarity
                  </span>
                  <p className="mt-3 font-['Afacad_Flux',sans-serif] text-[34px] font-bold leading-none tabular-nums text-[#00288E]">
                    {workspaceStats.clarityPct}%
                  </p>
                  <p className="mt-1.5 text-[12px] text-[#444653]">
                    {workspaceStats.confirmedTotal} of {workspaceStats.allReqs} confirmed
                  </p>
                </div>
                <ClarityGauge percent={workspaceStats.clarityPct} />
              </div>

              <div className="rounded-[16px] border border-[#D9CBBF] bg-[#FFFDFB] p-5 shadow-sm transition-colors hover:border-[#1D4ED8]/50">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#444653]">
                    <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#F3E5DA] text-[#B45309]">
                      <ClipboardList className="h-3.5 w-3.5" />
                    </span>
                    Requirement Mix
                  </span>
                  <span className="font-['Source_Code_Pro',monospace] text-[11px] font-medium text-[#757684]">
                    {workspaceStats.allReqs} total
                  </span>
                </div>
                <div className="mt-3.5 flex flex-wrap items-baseline gap-3 text-[12px] font-semibold tabular-nums">
                  <span className="text-[#166534]">{workspaceStats.confirmedTotal} Confirmed</span>
                  <span className="text-[#92400E]">{workspaceStats.unclearTotal} Unclear</span>
                  <span className="text-[#93000A]">{workspaceStats.missingTotal} Missing</span>
                </div>
                <div className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-[#EDE2D6]">
                  {workspaceStats.allReqs > 0 && (
                    <>
                      <div
                        className="bg-[#15803D]"
                        style={{
                          width: `${(workspaceStats.confirmedTotal / workspaceStats.allReqs) * 100}%`,
                        }}
                      />
                      <div
                        className="bg-[#B45309]"
                        style={{
                          width: `${(workspaceStats.unclearTotal / workspaceStats.allReqs) * 100}%`,
                        }}
                      />
                      <div
                        className="bg-[#BA1A1A]"
                        style={{
                          width: `${(workspaceStats.missingTotal / workspaceStats.allReqs) * 100}%`,
                        }}
                      />
                    </>
                  )}
                </div>
              </div>

              <div className="rounded-[16px] border border-[#D9CBBF] bg-[#FFFDFB] p-5 shadow-sm transition-colors hover:border-[#1D4ED8]/50">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#444653]">
                    <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#DCFCE7] text-[#166534]">
                      <FileText className="h-3.5 w-3.5" />
                    </span>
                    Briefs Ready
                  </span>
                  <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#166534]">
                    PDF ready
                  </span>
                </div>
                <p className="mt-3 font-['Afacad_Flux',sans-serif] text-[34px] font-bold leading-none tabular-nums text-[#1A1B22]">
                  {workspaceStats.briefsReady}
                  <span className="text-[15px] font-medium text-[#757684]">
                    {' '}
                    / {workspaceStats.totalProjects}
                  </span>
                </p>
                <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#EDE2D6]">
                  <div
                    className="h-full bg-[#00288E]"
                    style={{
                      width: `${
                        workspaceStats.totalProjects > 0
                          ? (workspaceStats.briefsReady / workspaceStats.totalProjects) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </section>
          )}

          {/* Full-width Searchable Projects Table — BriefCraft Past Briefs reference style */}
          <section className="overflow-hidden rounded-[16px] border border-[#D9CBBF] bg-[#FFFDFB] shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D9CBBF] bg-[#F4ECE4]/55 px-5 py-3.5">
              <div className="relative w-full sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#444653]" />
                <input
                  type="search"
                  value={projectSearch}
                  onChange={(e) => setProjectSearch(e.target.value)}
                  placeholder="Search projects by title or client…"
                  aria-label="Search projects"
                  className="w-full rounded-[8px] border border-[#D9CBBF] bg-[#FFFDFB] py-2 pl-9 pr-3 text-[14px] text-[#1A1B22] placeholder:text-[#757684] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 focus:outline-none"
                />
              </div>

              <div className="inline-flex rounded-[8px] border border-[#D9CBBF] bg-[#F4ECE4] p-0.5 text-xs font-semibold">
                {['ALL', 'ACTIVE', 'DRAFT', 'ARCHIVED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setProjectStatusFilter(st)}
                    className={`rounded-[6px] px-3 py-1.5 transition-colors ${
                      projectStatusFilter === st
                        ? 'bg-[#FFFDFB] text-[#00288E] shadow-xs'
                        : 'text-[#444653] hover:text-[#1A1B22]'
                    }`}
                  >
                    {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#D9CBBF] bg-[#F3E5DA]/60 text-[12px] font-semibold text-[#444653]">
                    <th className="px-5 py-3.5">Project</th>
                    <th className="px-4 py-3.5">Client</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Requirements</th>
                    <th className="px-4 py-3.5">Clarity</th>
                    <th className="px-4 py-3.5">Brief</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5D7C8]">
                  {filteredProjects.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-xs text-[#444653]">
                        No projects match your search or status filter.
                      </td>
                    </tr>
                  ) : (
                    filteredProjects.map((proj) => {
                      const c = proj.requirementCounts?.confirmed ?? 0;
                      const u = proj.requirementCounts?.unclear ?? 0;
                      const m = proj.requirementCounts?.missing ?? 0;
                      const totalReqs = c + u + m;
                      const pct = totalReqs > 0 ? Math.round((c / totalReqs) * 100) : 0;

                      return (
                        <tr
                          key={proj.id}
                          onClick={() => openProjectWorkspace(proj.id)}
                          className="cursor-pointer transition-colors hover:bg-[#F4ECE4]/60"
                        >
                          <td className={`px-5 font-semibold text-[#1A1B22] ${rowPad}`}>
                            {proj.title}
                          </td>
                          <td className={`px-4 text-xs text-[#444653] ${rowPad}`}>
                            {proj.clientName || 'Not specified'}
                          </td>
                          <td className={`px-4 ${rowPad}`}>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                proj.status === 'ACTIVE'
                                  ? 'border-[#15803D]/25 bg-[#DCFCE7] text-[#166534]'
                                  : proj.status === 'ARCHIVED'
                                  ? 'border-[#D9CBBF] bg-[#EDE2D6] text-[#444653]'
                                  : 'border-[#B45309]/25 bg-[#FEF3C7] text-[#92400E]'
                              }`}
                            >
                              {proj.status}
                            </span>
                          </td>
                          <td className={`px-4 font-['Source_Code_Pro',monospace] text-xs font-medium tabular-nums ${rowPad}`}>
                            <span className="text-[#166534]">{c}</span>
                            <span className="mx-1 text-[#C8A992]">/</span>
                            <span className="text-[#92400E]">{u}</span>
                            <span className="mx-1 text-[#C8A992]">/</span>
                            <span className="text-[#93000A]">{m}</span>
                          </td>
                          <td className={`px-4 ${rowPad}`}>
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#EDE2D6]">
                                <div className="h-full bg-[#00288E]" style={{ width: `${pct}%` }} />
                              </div>
                              <span className="font-['Source_Code_Pro',monospace] text-xs font-semibold tabular-nums text-[#1A1B22]">
                                {pct}%
                              </span>
                            </div>
                          </td>
                          <td className={`px-4 text-xs ${rowPad}`}>
                            {proj.brief ? (
                              <span className="inline-flex items-center rounded-full bg-[#DDE1FF] px-2.5 py-0.5 font-semibold text-[#242E56]">
                                v{proj.brief.version}
                              </span>
                            ) : (
                              <span className="text-[#757684]">Drafting</span>
                            )}
                          </td>
                          <td className={`px-5 text-right ${rowPad}`}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openProjectWorkspace(proj.id);
                              }}
                              className="inline-flex items-center gap-1 rounded-[8px] border border-[#D9CBBF] bg-[#F4ECE4] px-3 py-1.5 text-xs font-semibold text-[#1A1B22] transition-colors hover:border-[#00288E] hover:bg-[#DDE1FF] hover:text-[#00288E]"
                            >
                              Open
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* === DEDICATED PROJECT WORKSPACE === */}
      {!dbError && selectedProjectId && (
        <div className="space-y-5">
          {loadingProject && !activeProject ? (
            <div className="flex items-center justify-center rounded-xl border border-[#E5E0D5] bg-white py-20 text-sm text-[#55606E]">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#087F78]" />
              Loading project workspace…
            </div>
          ) : (
            activeProject && (
              <>
                <div className="grid gap-5 xl:grid-cols-12">
                  {/* Project metadata */}
                  <section className="rounded-xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_2px_rgba(20,33,49,0.03)] xl:col-span-5">
                    {editingMeta ? (
                      <form onSubmit={handleSaveMeta} className="space-y-3">
                        <h3 className="font-display text-sm font-bold text-[#142131]">
                          Edit Project Details
                        </h3>
                        <input
                          type="text"
                          value={metaDraft.title}
                          onChange={(e) =>
                            setMetaDraft((prev) => ({ ...prev, title: e.target.value }))
                          }
                          placeholder="Project Title"
                          className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={metaDraft.clientName}
                          onChange={(e) =>
                            setMetaDraft((prev) => ({
                              ...prev,
                              clientName: e.target.value,
                            }))
                          }
                          placeholder="Client Name (optional)"
                          className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none"
                        />
                        <textarea
                          rows={3}
                          value={metaDraft.description}
                          onChange={(e) =>
                            setMetaDraft((prev) => ({
                              ...prev,
                              description: e.target.value,
                            }))
                          }
                          placeholder="Project Description"
                          className="w-full rounded-lg border border-[#D7D1C5] px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingMeta(false)}
                            className="rounded-lg border border-[#D7D1C5] px-3 py-1.5 text-xs font-semibold text-[#142131]"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={savingMeta}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#087F78] px-3.5 py-1.5 text-xs font-semibold text-white"
                          >
                            {savingMeta && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            Save
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex h-full flex-col justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <h3 className="font-display text-lg font-bold leading-snug text-[#142131]">
                                {activeProject.title}
                              </h3>
                              {activeProject.clientName && (
                                <p className="mt-0.5 text-xs font-medium text-[#55606E]">
                                  Client: {activeProject.clientName}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <select
                                value={activeProject.status}
                                onChange={(e) => handleStatusChange(e.target.value)}
                                disabled={updatingStatus}
                                aria-label="Project status"
                                className="rounded-lg border border-[#E5E0D5] bg-[#FAF9F6] px-2 py-1 text-[11px] font-semibold text-[#142131] focus:border-[#087F78] focus:outline-none disabled:opacity-60"
                              >
                                <option value="DRAFT">DRAFT</option>
                                <option value="ACTIVE">ACTIVE</option>
                                <option value="ARCHIVED">ARCHIVED</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => setEditingMeta(true)}
                                className="rounded-lg border border-[#E5E0D5] px-2.5 py-1 text-xs font-medium text-[#142131] hover:bg-[#F5F2EB]"
                              >
                                Edit
                              </button>
                              {confirmDeleteProject ? (
                                <div className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1">
                                  <button
                                    type="button"
                                    onClick={handleDeleteProject}
                                    disabled={deletingProject}
                                    className="text-[11px] font-semibold text-red-700 hover:underline disabled:opacity-60"
                                  >
                                    {deletingProject ? 'Deleting…' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteProject(false)}
                                    disabled={deletingProject}
                                    className="text-[11px] text-[#55606E] hover:text-[#142131]"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProject(true)}
                                  className="rounded-lg p-1.5 text-[#55606E] hover:bg-red-50 hover:text-red-700"
                                  title="Delete project"
                                  aria-label="Delete project"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          <p className="mt-3 text-[13px] leading-relaxed text-[#4C5866]">
                            {activeProject.description || 'No project description added yet.'}
                          </p>
                        </div>

                        <div className="space-y-3 border-t border-[#EFEBE3] pt-3">
                          <BriefClarityBar
                            confirmed={activeConfirmed}
                            unclear={activeUnclear}
                            missing={activeMissing}
                            compact
                          />
                          <div className="grid grid-cols-3 divide-x divide-[#EFEBE3] rounded-lg border border-[#EFEBE3] bg-[#FAF9F6] py-2 text-center">
                            <div>
                              <p className="font-display text-base font-bold tabular-nums text-green-700">
                                {activeConfirmed}
                              </p>
                              <p className="text-[10px] font-semibold uppercase text-[#55606E]">
                                Confirmed
                              </p>
                            </div>
                            <div>
                              <p className="font-display text-base font-bold tabular-nums text-amber-700">
                                {activeUnclear}
                              </p>
                              <p className="text-[10px] font-semibold uppercase text-[#55606E]">
                                Unclear
                              </p>
                            </div>
                            <div>
                              <p className="font-display text-base font-bold tabular-nums text-red-700">
                                {activeMissing}
                              </p>
                              <p className="text-[10px] font-semibold uppercase text-[#55606E]">
                                Missing
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </section>

                  {/* Raw client notes analyzer */}
                  <form
                    onSubmit={handleAnalyze}
                    className="flex flex-col rounded-xl border border-[#E5E0D5] bg-white p-5 shadow-[0_1px_2px_rgba(20,33,49,0.03)] xl:col-span-7"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-display text-sm font-bold text-[#142131]">
                          Client Notes &amp; AI Requirement Extraction
                        </h3>
                        <p className="mt-0.5 text-xs text-[#55606E]">
                          Paste emails or call notes to extract Confirmed, Unclear, and Missing requirements.
                        </p>
                      </div>

                      {(() => {
                        if (lastAnalyzer?.fallbackUsed) {
                          return (
                            <span
                              title={lastAnalyzer.providerError?.message || 'Fell back to heuristic analyzer'}
                              className="inline-flex shrink-0 items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                            >
                              Heuristic fallback
                            </span>
                          );
                        }
                        if (lastAnalyzer?.analysisSource === 'gemini') {
                          return (
                            <span className="inline-flex shrink-0 items-center rounded-md border border-[#CBE4E1] bg-[#E6F2F1] px-2 py-0.5 text-[11px] font-semibold text-[#066963]">
                              Gemini ({lastAnalyzer.model})
                            </span>
                          );
                        }
                        if (lastAnalyzer?.analysisSource === 'openai') {
                          return (
                            <span className="inline-flex shrink-0 items-center rounded-md border border-[#CBE4E1] bg-[#E6F2F1] px-2 py-0.5 text-[11px] font-semibold text-[#066963]">
                              OpenAI ({lastAnalyzer.model})
                            </span>
                          );
                        }
                        if (aiConfig?.activeProvider === 'gemini' || aiConfig?.activeProvider === 'openai') {
                          return (
                            <span
                              className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                aiConfig.configured
                                  ? 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]'
                                  : 'border-amber-200 bg-amber-50 text-amber-800'
                              }`}
                            >
                              {aiConfig.configured
                                ? `${aiConfig.activeProvider === 'gemini' ? 'Gemini' : 'OpenAI'} (${aiConfig.model})`
                                : 'API key missing'}
                            </span>
                          );
                        }
                        return (
                          <span className="inline-flex shrink-0 items-center rounded-md border border-[#E5E0D5] bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-semibold text-[#55606E]">
                            Basic mode
                          </span>
                        );
                      })()}
                    </div>

                    <textarea
                      ref={rawNotesRef}
                      rows={5}
                      value={rawNotes}
                      onChange={(e) => setRawNotes(e.target.value)}
                      placeholder="e.g., We need a client portal to track deliverables. It should look modern and fast. Clients must upload feedback files. Maybe add Slack notifications later."
                      className="mt-3 w-full flex-1 rounded-[10px] border border-[#D7D1C5] bg-[#FAF9F6] px-3.5 py-2.5 text-sm leading-relaxed text-[#142131] placeholder:text-[#55606E]/70 focus:border-[#00288E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00288E]/20"
                    />

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#55606E]">
                          <input
                            type="checkbox"
                            checked={replaceExisting}
                            onChange={(e) => setReplaceExisting(e.target.checked)}
                            className="h-3.5 w-3.5 rounded border-[#D7D1C5] text-[#087F78] focus:ring-[#087F78]"
                          />
                          Replace existing requirements &amp; questions
                        </label>
                        {replaceExisting && (requirements.length > 0 || questions.length > 0) && (
                          <p className="text-[11px] font-medium text-amber-800">
                            Warning: replaces {requirements.length} requirement(s) and {questions.length} question(s).
                          </p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={analyzing}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-[8px] bg-[#00288E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E40AF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 disabled:opacity-60"
                      >
                        {analyzing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        {analyzing ? 'Analyzing…' : 'Analyze requirements'}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Workspace Section Tabs */}
                <div className="flex flex-wrap items-center gap-1.5 border-b border-[#D9CBBF] pb-3">
                  {TABS.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    const badgeCount = tabBadges[tab.id] ?? null;

                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`inline-flex min-h-[40px] items-center gap-2 rounded-[8px] px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2 ${
                          isActive
                            ? 'bg-[#DDE1FF] text-[#242E56]'
                            : 'text-[#444653] hover:bg-[#F4ECE4] hover:text-[#1A1B22]'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        <span>{tab.label}</span>
                        {badgeCount !== null && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                              isActive
                                ? 'bg-white text-[#00288E]'
                                : 'bg-[#EDE2D6] text-[#444653]'
                            }`}
                          >
                            {badgeCount}
                          </span>
                        )}
                        {tab.id === 'priorities' && highPriorityCount > 0 && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            {highPriorityCount} high
                          </span>
                        )}
                        {tab.id === 'conflicts' && openConflictsCount > 0 && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            {openConflictsCount} review
                          </span>
                        )}
                        {tab.id === 'responses' && pendingSuggestionsCount > 0 && (
                          <span className="rounded-full bg-[#00288E] px-2 py-0.5 text-[10px] font-bold tabular-nums text-white">
                            {pendingSuggestionsCount} pending
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="animate-fade-up">
                  {activeTab === 'requirements' && (
                    <RequirementsSection
                      requirements={requirements}
                      onAddRequirement={handleAddRequirement}
                      onUpdateRequirement={handleUpdateRequirement}
                      onDeleteRequirement={handleDeleteRequirement}
                    />
                  )}

                  {activeTab === 'priorities' && (
                    <PrioritySection
                      requirements={requirements}
                      classifying={classifyingPriorities}
                      error={priorityError}
                      lastMeta={lastPriorityMeta}
                      onClassifyPriorities={handleClassifyPriorities}
                      onUpdatePriority={handleUpdatePriority}
                      onDismissError={() => setPriorityError('')}
                    />
                  )}

                  {activeTab === 'conflicts' && (
                    <ConflictsSection
                      conflicts={conflicts}
                      requirements={requirements}
                      detecting={detectingConflicts}
                      error={conflictError}
                      lastMeta={lastConflictMeta}
                      onDetectConflicts={handleDetectConflicts}
                      onUpdateConflictStatus={handleUpdateConflictStatus}
                      onDismissError={() => setConflictError('')}
                    />
                  )}

                  {activeTab === 'responses' && (
                    <ClientResponsesSection
                      questions={questions}
                      requirements={requirements}
                      onAddQuestion={handleAddQuestion}
                      onSaveResponse={handleSaveResponse}
                      onUpdateResponse={handleUpdateResponse}
                      onSuggestUpdate={handleSuggestUpdate}
                      onApproveSuggestion={handleApproveSuggestion}
                      onRejectSuggestion={handleRejectSuggestion}
                    />
                  )}

                  {activeTab === 'coverage' && (
                    <CoverageSection
                      requirements={requirements}
                      loading={loadingProject && activeProject.id !== selectedProjectId}
                      onRetry={refreshActive}
                      onGoToRequirements={() => setActiveTab('requirements')}
                      onFocusAnalyze={handleFocusAnalyze}
                    />
                  )}

                  {activeTab === 'testCases' && (
                    <TestCasesSection
                      projectTitle={activeProject.title}
                      confirmedRequirements={confirmedRequirements}
                      testCaseData={currentTestCaseData}
                      loading={
                        generatingTestCases ||
                        (loadingProject && activeProject.id !== selectedProjectId)
                      }
                      error={testCasesError}
                      onGenerate={handleGenerateTestCases}
                      onChangeTestCases={handleUpdateTestCases}
                      onNotify={notify}
                    />
                  )}

                  {activeTab === 'estimates' && (
                    <EstimatorsSection project={activeProject} />
                  )}

                  {activeTab === 'brief' && (
                    <FinalBriefSection
                      project={activeProject}
                      brief={activeProject.brief}
                      hasRequirements={requirements.length > 0}
                      loading={loadingProject && activeProject.id !== selectedProjectId}
                      error={briefError}
                      generating={generatingBrief}
                      exporting={exportingPdf}
                      onGenerateBrief={handleGenerateBrief}
                      onExportPdf={handleExportPdf}
                      onSaveField={handleSaveBriefField}
                      onRetry={refreshActive}
                      onNotify={notify}
                    />
                  )}
                </div>
              </>
            )
          )}
        </div>
      )}

      <CreateProjectModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreate={handleCreateProject}
      />
    </div>
  );
}
