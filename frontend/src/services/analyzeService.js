import { apiRequest } from './api.js';

export async function analyzeClientMessage({ text, projectType }, signal) {
  return apiRequest('/analyze', {
    method: 'POST',
    body: JSON.stringify({ text, projectType }),
    signal,
  });
}
