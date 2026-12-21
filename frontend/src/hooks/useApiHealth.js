import { useCallback, useEffect, useState } from 'react';
import { fetchHealthStatus } from '../services/healthService.js';

/**
 * Checks live backend API, PostgreSQL connectivity, and AI provider metadata
 * via GET /api/health. Possible states: 'checking' | 'connected' | 'degraded' | 'offline'
 */
export function useApiHealth() {
  const [state, setState] = useState({
    status: 'checking',
    databaseStatus: 'unknown',
    ai: null,
    message: 'Checking API status…',
  });

  const checkHealth = useCallback(async (signal) => {
    setState((prev) => ({
      ...prev,
      status: 'checking',
      message: 'Checking API status…',
    }));

    try {
      const response = await fetchHealthStatus(signal);
      const dbStatus = response?.data?.database?.status || 'connected';
      const ai = response?.data?.ai || null;

      setState({
        status: 'connected',
        databaseStatus: dbStatus,
        ai,
        message: ai?.activeProvider && ai.activeProvider !== 'heuristic' && ai.configured
          ? `API, database & ${ai.activeProvider} ready`
          : 'API & database connected (basic analyzer mode)',
      });
    } catch (error) {
      if (error.name === 'AbortError') return;

      if (error.status === 503 && error.data?.data) {
        setState({
          status: 'degraded',
          databaseStatus: error.data.data.database?.status || 'disconnected',
          ai: error.data.data.ai || null,
          message:
            error.data.data.database?.message ||
            'API running · Database not connected',
        });
        return;
      }

      setState({
        status: 'offline',
        databaseStatus: 'unknown',
        ai: null,
        message: 'Backend API unreachable',
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    checkHealth(controller.signal);
    return () => controller.abort();
  }, [checkHealth]);

  return {
    ...state,
    refresh: () => checkHealth(),
  };
}
