import { API_BASE_URL, ApiError, apiRequest } from './api.js';

export const projectService = {
  listProjects: () => apiRequest('/projects'),
  getProject: (id) => apiRequest(`/projects/${id}`),
  createProject: (data) =>
    apiRequest('/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  createProjectFromAnalysis: (data) =>
    apiRequest('/projects/from-analysis', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateProject: (id, data) =>
    apiRequest(`/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteProject: (id) =>
    apiRequest(`/projects/${id}`, {
      method: 'DELETE',
    }),
  analyzeRequirements: (projectId, payload) =>
    apiRequest(`/projects/${projectId}/analyze`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Requirements
  createRequirement: (projectId, data) =>
    apiRequest(`/projects/${projectId}/requirements`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateRequirement: (id, data) =>
    apiRequest(`/requirements/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteRequirement: (id) =>
    apiRequest(`/requirements/${id}`, {
      method: 'DELETE',
    }),

  // Requirement Priority
  classifyPriorities: (projectId, { preserveManual = true } = {}) =>
    apiRequest(`/projects/${projectId}/priorities/classify`, {
      method: 'POST',
      body: JSON.stringify({ preserveManual }),
    }),
  updateRequirementPriority: (requirementId, payload) =>
    apiRequest(`/requirements/${requirementId}/priority`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Requirement Conflict Detector
  getConflicts: (projectId) => apiRequest(`/projects/${projectId}/conflicts`),
  detectConflicts: (projectId) =>
    apiRequest(`/projects/${projectId}/conflicts/detect`, {
      method: 'POST',
    }),
  updateConflictStatus: (conflictId, status) =>
    apiRequest(`/conflicts/${conflictId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Client Questions & Responses
  createQuestion: (projectId, data) =>
    apiRequest(`/projects/${projectId}/questions`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  saveResponse: (questionId, responseText) =>
    apiRequest(`/questions/${questionId}/responses`, {
      method: 'POST',
      body: JSON.stringify({ responseText }),
    }),
  updateResponse: (responseId, responseText) =>
    apiRequest(`/responses/${responseId}`, {
      method: 'PATCH',
      body: JSON.stringify({ responseText }),
    }),
  suggestUpdate: (responseId) =>
    apiRequest(`/responses/${responseId}/suggest-update`, {
      method: 'POST',
    }),
  approveSuggestion: (suggestionId, overrides = {}) =>
    apiRequest(`/suggestions/${suggestionId}/approve`, {
      method: 'POST',
      body: JSON.stringify(overrides),
    }),
  rejectSuggestion: (suggestionId) =>
    apiRequest(`/suggestions/${suggestionId}/reject`, {
      method: 'POST',
    }),

  // AI Cost & Time Estimators
  getEstimates: (projectId) => apiRequest(`/projects/${projectId}/estimates`),
  generateCostEstimate: (projectId) =>
    apiRequest(`/projects/${projectId}/estimates/cost`, { method: 'POST' }),
  generateTimeEstimate: (projectId) =>
    apiRequest(`/projects/${projectId}/estimates/time`, { method: 'POST' }),

  // Final Brief & PDF Export
  generateBrief: (projectId) =>
    apiRequest(`/projects/${projectId}/brief/generate`, {
      method: 'POST',
    }),
  getBrief: (projectId) => apiRequest(`/projects/${projectId}/brief`),
  updateBriefFields: (projectId, fieldOverrides) =>
    apiRequest(`/projects/${projectId}/brief/fields`, {
      method: 'PATCH',
      body: JSON.stringify({ fieldOverrides }),
    }),

  // Draft Test Cases
  generateTestCases: (projectId) =>
    apiRequest(`/projects/${projectId}/test-cases`, {
      method: 'POST',
    }),

  async exportBriefPdf(projectId, fallbackTitle = 'project-brief') {
    const url = `${API_BASE_URL}/projects/${projectId}/brief/export-pdf`;
    let response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/pdf' },
      });
    } catch {
      throw new ApiError('Unable to reach the BriefReady API server.', 0);
    }

    if (!response.ok) {
      let message = `PDF export failed with status ${response.status}`;
      try {
        const errPayload = await response.json();
        message = errPayload?.error?.message || message;
      } catch {
        // Keep fallback message
      }
      throw new ApiError(message, response.status);
    }

    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^";]+)"?/i);
    const safeSlug = fallbackTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'project-brief';
    const filename = match?.[1] || `${safeSlug}-brief.pdf`;

    const blobUrl = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = blobUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(blobUrl);

    return { filename };
  },
};
