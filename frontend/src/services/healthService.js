import { apiRequest } from './api.js';

export async function fetchHealthStatus(signal) {
  return apiRequest('/health', { signal });
}
