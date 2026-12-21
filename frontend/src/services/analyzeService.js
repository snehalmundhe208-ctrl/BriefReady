import { API_BASE_URL, ApiError, apiRequest } from './api.js';

export async function analyzeClientMessage({ text, projectType }, signal) {
  return apiRequest('/analyze', {
    method: 'POST',
    body: JSON.stringify({ text, projectType }),
    signal,
  });
}

export async function exportDraftBriefPdf(payload, fallbackTitle = 'project-brief') {
  const url = `${API_BASE_URL}/analyze/export-pdf`;
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/pdf',
      },
      body: JSON.stringify(payload),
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
      // keep fallback message
    }
    throw new ApiError(message, response.status);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const safeSlug =
    String(fallbackTitle)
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
}
