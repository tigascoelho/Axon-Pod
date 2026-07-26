import { useState, useCallback } from 'react';
import { SyncSessionUseCase } from '../application/SyncSessionUseCase';


export enum SYNC_STAGES {
  IDLE = 'idle',
  SYNCING = 'syncing',
  COMPLETED = 'completed',
  ERROR = 'error'
}

const syncUseCase = new SyncSessionUseCase();


export function useSyncSession() {
  const [stage, setStage] = useState<SYNC_STAGES>(SYNC_STAGES.IDLE);
  const [error, setError] = useState<string | null>(null);
  const [storedSession, setStoredSession] = useState<any | null>(null);

  const startSync = useCallback(async () => {
    setStage(SYNC_STAGES.SYNCING);
    setError(null);
    

    try {
      const result = await syncUseCase.execute();
      setStoredSession(result.stored);
      setStage(SYNC_STAGES.COMPLETED);
    }

    catch (err) {
      setError((err as Error)?.message || "Erro durante sincronização.");
      setStage(SYNC_STAGES.ERROR);
    }

  }, []);

  const reset = useCallback(() => {
    setStage(SYNC_STAGES.IDLE);
    setError(null);
    setStoredSession(null);

  }, []);

  return {
    stage,
    error,
    storedSession,
    startSync,
    reset,
    isSyncing: stage === SYNC_STAGES.SYNCING
  };
  
}
