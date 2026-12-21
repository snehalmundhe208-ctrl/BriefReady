import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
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
  Sparkles,
  Trash2,
} from 'lucide-react';
import { projectService } from '../services/projectService.js';
import { fetchHealthStatus } from '../services/healthService.js';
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
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
        isError
          ? 'border-rose-200 bg-rose-50 text-rose-800'
          : isWarning
          ? 'border-amber-200 bg-amber-50 text-amber-900'
          : 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]'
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

export default function Dashboard() {
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [activeProject, setActiveProject] = useState(null);
  const [activeTab, setActiveTab] = useState('requirements');

  const [loadingList, setLoadingList] = useState(true);
  const [loadingProject, setLoadingProject] = useState(false);
  const [dbError, setDbError] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [notification, setNotification] = useState(null);

  // Project details & raw notes editing
  const [rawNotes, setRawNotes] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [editingMeta, setEditingMeta] = useState(false);
  const [metaDraft, setMetaDraft] = useState({ title: '', clientName: '', description: '' });
  const [savingMeta, setSavingMeta] = useState(false);

  // Brief & PDF states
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

  // Live AI provider status (non-secret metadata from /api/health)
  const [aiConfig, setAiConfig] = useState(null);
  const [lastAnalyzer, setLastAnalyzer] = useState(null);
  const rawNotesRef = useRef(null);

  const notify = useCallback((type, message) => {
    setNotification({ type, message });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchHealthStatus(controller.signal)
      .then((res) => setAiConfig(res?.data?.ai || null))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const loadProjects = useCallback(async (preferredId = null) => {
    setLoadingList(true);
    setDbError('');
    try {
      const response = await projectService.listProjects();
      const list = response?.data || [];
      setProjects(list);

      const nextId =
        preferredId && list.some((p) => p.id === preferredId)
          ? preferredId
          : list[0]?.id || null;
      setSelectedProjectId(nextId);
    } catch (error) {
      setDbError(error.message || 'Unable to load projects from the database.');
      setProjects([]);
      setSelectedProjectId(null);
      setActiveProject(null);
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadProjectDetail = useCallback(async (projectId) => {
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
  }, [notify]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    setBriefError('');
    setTestCasesError('');
    if (selectedProjectId) {
      loadProjectDetail(selectedProjectId);
      setEditingMeta(false);
      setConflictError('');
      setLastConflictMeta(null);
      setPriorityError('');
      setLastPriorityMeta(null);
    } else {
      setActiveProject(null);
    }
  }, [selectedProjectId, loadProjectDetail]);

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
    await loadProjects(created?.id);
    setActiveTab('requirements');
    notify('success', `Project "${created.title}" created.`);
  };

  const handleDeleteProject = async () => {
    if (!activeProject) return;
    const confirmed = window.confirm(
      `Delete project "${activeProject.title}" and all associated requirements, questions, responses, and briefs?`
    );
    if (!confirmed) return;

    try {
      await projectService.deleteProject(activeProject.id);
      notify('success', `Project "${activeProject.title}" deleted.`);
      await loadProjects();
    } catch (error) {
      notify('error', error.message || 'Could not delete project.');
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

  // Requirement handlers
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

  // Client Question / Response handlers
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
        `${meta.providerError?.message || 'Configured AI provider failed.'} Generated a heuristic suggestion (not live AI) for your review.`
      );
    } else if (meta?.analysisSource === 'gemini') {
      notify(
        'success',
        `Gemini (${meta.model || 'gemini-3.5-flash-lite'}) suggestion is ready for your review.`
      );
    } else if (meta?.analysisSource === 'openai') {
      notify(
        'success',
        `OpenAI (${meta.model || 'gpt-4o-mini'}) suggestion is ready for your review.`
      );
    } else {
      notify('success', 'Heuristic suggestion is ready for your review.');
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

  return (
    <div className="space-y-6">
      {/* Unified Workspace & Project Switcher */}
      <section className="rounded-2xl border border-[#E4DFD5] bg-white px-5 py-4 shadow-[0_8px_24px_-14px_rgba(20,33,49,0.08)] sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold tracking-tight text-[#142131]">
              Project workspace
            </h2>
            <p className="mt-0.5 text-sm text-[#55606E]">
              Turn client notes into verified requirements, readiness checks, draft tests, and shareable briefs.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            disabled={Boolean(dbError)}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-[10px] bg-[#142131] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#087F78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New project
          </button>
        </div>

        {/* Project switcher */}
        {projects.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EFEBE3] pt-3.5">
            <span className="mr-1 text-xs font-medium text-[#55606E]">Projects</span>
            {projects.map((proj) => {
              const isSelected = proj.id === selectedProjectId;
              const readiness = computeReadinessFromCounts(proj.requirementCounts);
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => setSelectedProjectId(proj.id)}
                  className={`inline-flex min-h-[36px] items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 ${
                    isSelected
                      ? 'border-[#087F78] bg-[#E6F2F1] font-semibold text-[#055651]'
                      : 'border-[#E4DFD5] bg-[#FAF9F6] text-[#142131] hover:border-[#CFC8B9] hover:bg-[#F5F2EB]'
                  }`}
                >
                  <span className="max-w-[180px] truncate">{proj.title}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                      isSelected ? 'bg-white text-[#055651]' : 'bg-white text-[#55606E]'
                    }`}
                  >
                    {proj._count?.requirements ?? 0}
                  </span>
                  {readiness && (
                    <span className="hidden text-[11px] text-[#55606E] sm:inline">
                      {readiness.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <NotificationBanner
        notification={notification}
        onDismiss={() => setNotification(null)}
      />

      {/* Database Unavailable State */}
      {dbError && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-bold">
                  PostgreSQL Database Not Connected
                </h3>
                <p className="text-sm text-amber-800">{dbError}</p>
                <p className="text-xs text-amber-800/90">
                  Configure <code className="rounded bg-amber-100 px-1.5 py-0.5">DATABASE_URL</code> in{' '}
                  <code className="rounded bg-amber-100 px-1.5 py-0.5">backend/.env</code>, run{' '}
                  <code className="rounded bg-amber-100 px-1.5 py-0.5">npm run prisma:deploy</code> in{' '}
                  <code className="rounded bg-amber-100 px-1.5 py-0.5">backend/</code>, and restart the API server.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => loadProjects()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Connection
            </button>
          </div>
        </section>
      )}

      {/* Loading list state */}
      {loadingList && !dbError && (
        <div className="flex items-center justify-center rounded-2xl border border-[#E4DFD5] bg-white py-20 text-sm text-[#55606E]">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#087F78]" />
          Loading workspace…
        </div>
      )}

      {/* Empty state when connected but no projects */}
      {!loadingList && !dbError && projects.length === 0 && (
        <section className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#D5CFC2] bg-white px-6 py-14 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#DCEAE8] bg-[#E6F2F1] text-[#087F78]">
            <FolderOpen className="h-7 w-7" />
          </div>
          <h3 className="font-display text-xl font-bold text-[#142131]">
            Your workspace is ready
          </h3>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#55606E]">
            Create your first project to paste raw client requirements, review and edit labelled items, integrate client answers, and export a polished PDF brief.
          </p>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#087F78] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#066963]"
          >
            <Plus className="h-4 w-4" />
            Create Your First Project
          </button>
        </section>
      )}

      {/* Active Project Workspace */}
      {!loadingList && !dbError && selectedProjectId && (
        <>
          {loadingProject && !activeProject ? (
            <div className="flex items-center justify-center rounded-2xl border border-[#E4DFD5] bg-white py-16 text-sm text-[#55606E]">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#087F78]" />
              Loading project…
            </div>
          ) : (
            activeProject && (
              <div className="space-y-6">
                {/* Project Details & Analysis Input */}
                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Project metadata card */}
                  <section className="rounded-2xl border border-[#E4DFD5] bg-white p-5 lg:col-span-5">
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
                          className="w-full rounded-xl border border-[#D7D1C5] px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none"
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
                          className="w-full rounded-xl border border-[#D7D1C5] px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none"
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
                          className="w-full rounded-xl border border-[#D7D1C5] px-3 py-2 text-sm text-[#142131] focus:border-[#087F78] focus:outline-none"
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
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-xs font-medium text-[#087F78]">
                                Active project
                              </span>
                              <h3 className="mt-0.5 font-display text-lg font-bold text-[#142131]">
                                {activeProject.title}
                              </h3>
                              {activeProject.clientName && (
                                <p className="mt-0.5 text-xs text-[#55606E]">
                                  Client: {activeProject.clientName}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingMeta(true)}
                                className="inline-flex min-h-[36px] items-center rounded-[10px] border border-[#E4DFD5] px-3 py-1 text-xs font-medium text-[#142131] transition-colors hover:bg-[#F5F2EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={handleDeleteProject}
                                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[10px] text-[#55606E] transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78]"
                                title="Delete project"
                                aria-label="Delete project"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          <p className="mt-3 max-w-[65ch] text-sm leading-relaxed text-[#55606E]">
                            {activeProject.description ||
                              'No project description added yet.'}
                          </p>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5 border-t border-[#EFEBE3] pt-3.5 text-center">
                          <div className="rounded-xl border border-[#CBE4E1] bg-[#E6F2F1]/70 py-2.5">
                            <p className="font-display text-lg font-bold tabular-nums text-[#055651]">
                              {requirements.filter((r) => r.category === 'CONFIRMED').length}
                            </p>
                            <p className="text-xs font-medium text-[#055651]">
                              Confirmed
                            </p>
                          </div>
                          <div className="rounded-xl border border-amber-200 bg-amber-50/75 py-2.5">
                            <p className="font-display text-lg font-bold tabular-nums text-amber-900">
                              {requirements.filter((r) => r.category === 'UNCLEAR').length}
                            </p>
                            <p className="text-xs font-medium text-amber-900">
                              Unclear
                            </p>
                          </div>
                          <div className="rounded-xl border border-rose-200 bg-rose-50/75 py-2.5">
                            <p className="font-display text-lg font-bold tabular-nums text-rose-800">
                              {requirements.filter((r) => r.category === 'MISSING').length}
                            </p>
                            <p className="text-xs font-medium text-rose-800">
                              Missing
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </section>

                  {/* Raw client notes analyzer */}
                  <form
                    onSubmit={handleAnalyze}
                    className="flex flex-col rounded-2xl border border-[#E4DFD5] bg-white p-5 lg:col-span-7"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-display text-sm font-bold text-[#142131]">
                          Client notes &amp; requirement analysis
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
                              className="inline-flex shrink-0 items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800"
                            >
                              Last run: Heuristic fallback
                            </span>
                          );
                        }
                        if (lastAnalyzer?.analysisSource === 'gemini') {
                          return (
                            <span className="inline-flex shrink-0 items-center rounded-full border border-[#CBE4E1] bg-[#E6F2F1] px-2.5 py-1 text-[11px] font-semibold text-[#066963]">
                              Last run: Gemini ({lastAnalyzer.model})
                            </span>
                          );
                        }
                        if (lastAnalyzer?.analysisSource === 'openai') {
                          return (
                            <span className="inline-flex shrink-0 items-center rounded-full border border-[#CBE4E1] bg-[#E6F2F1] px-2.5 py-1 text-[11px] font-semibold text-[#066963]">
                              Last run: OpenAI ({lastAnalyzer.model})
                            </span>
                          );
                        }
                        if (aiConfig?.activeProvider === 'gemini') {
                          return (
                            <span
                              className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                                aiConfig.configured
                                  ? 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]'
                                  : 'border-amber-200 bg-amber-50 text-amber-800'
                              }`}
                            >
                              {aiConfig.configured
                                ? `Analyzer: Gemini (${aiConfig.model})`
                                : 'Analyzer: Gemini (key missing)'}
                            </span>
                          );
                        }
                        if (aiConfig?.activeProvider === 'openai') {
                          return (
                            <span
                              className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                                aiConfig.configured
                                  ? 'border-[#CBE4E1] bg-[#E6F2F1] text-[#066963]'
                                  : 'border-amber-200 bg-amber-50 text-amber-800'
                              }`}
                            >
                              {aiConfig.configured
                                ? `Analyzer: OpenAI (${aiConfig.model})`
                                : 'Analyzer: OpenAI (key missing)'}
                            </span>
                          );
                        }
                        return (
                          <span className="inline-flex shrink-0 items-center rounded-full border border-[#E4DFD5] bg-[#F5F2EB] px-2.5 py-1 text-[11px] font-semibold text-[#55606E]">
                            Analyzer: Heuristic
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
                      className="mt-3 w-full flex-1 rounded-[10px] border border-[#D7D1C5] bg-[#FAF9F6] px-3.5 py-2.5 text-sm leading-relaxed text-[#142131] placeholder:text-[#55606E]/70 focus:border-[#087F78] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#087F78]/20"
                    />

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#55606E]">
                        <input
                          type="checkbox"
                          checked={replaceExisting}
                          onChange={(e) => setReplaceExisting(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-[#D7D1C5] text-[#087F78] focus:ring-[#087F78]"
                        />
                        Replace existing requirements &amp; questions
                      </label>

                      <button
                        type="submit"
                        disabled={analyzing}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-[10px] border border-[#087F78] bg-[#E6F2F1] px-4 py-2 text-xs font-semibold text-[#055651] transition-colors hover:bg-[#d4ebe9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 disabled:opacity-60"
                      >
                        {analyzing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Sparkles className="h-4 w-4" />
                        )}
                        {analyzing ? 'Analyzing…' : 'Analyze requirements'}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Workspace Section Tabs */}
                <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E4DFD5] pb-3">
                  {TABS.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    const badgeCount = tabBadges[tab.id] ?? null;

                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`inline-flex min-h-[40px] items-center gap-2 rounded-[10px] px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087F78] focus-visible:ring-offset-2 ${
                          isActive
                            ? 'bg-[#142131] text-white shadow-sm'
                            : 'bg-white text-[#55606E] ring-1 ring-[#E4DFD5] hover:bg-[#F5F2EB] hover:text-[#142131]'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        <span>{tab.label}</span>
                        {badgeCount !== null && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-[#F5F2EB] text-[#142131]'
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
                          <span className="rounded-full bg-[#087F78] px-2 py-0.5 text-[10px] font-bold tabular-nums text-white">
                            {pendingSuggestionsCount} pending
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Active Tab Content */}
                <div>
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
              </div>
            )
          )}
        </>
      )}

      <CreateProjectModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreate={handleCreateProject}
      />
    </div>
  );
}
