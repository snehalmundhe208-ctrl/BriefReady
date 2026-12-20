import { useCallback, useEffect, useState } from 'react';
import { fetchHealthStatus } from '../services/healthService.js';

/**
 * Checks live backend API & PostgreSQL connectivity via GET /api/health.
 * Possible states: 'checking' | 'connected' | 'degraded' | 'offline'
 */
export function useApiHealth() {
  const [state, setState] = useState({
    status: 'checking',
    databaseStatus: 'unknown',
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

      setState({
        status: 'connected',
        databaseStatus: dbStatus,
        message: 'API & database connected',
      });
    } catch (error) {
      if (error.name === 'AbortError') return;

      // HTTP 503 means backend responded but database is disconnected
      if (error.status === 503 && error.data?.data) {
        setState({
          status: 'degraded',
          databaseStatus: error.data.data.database?.status || 'disconnected',
          message:
            error.data.data.database?.message ||
            'API running · Database not connected',
        });
        return;
      }

      setState({
        status: 'offline',
        databaseStatus: 'unknown',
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
