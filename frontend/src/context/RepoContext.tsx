import { createContext, useContext, useState, useRef, useCallback, useEffect, type ReactNode } from 'react';
import { apiService } from '../services/api';

type RepoContextType = {
  repoName: string | null;
  isUploaded: boolean;
  status: 'connected' | 'disconnected' | 'checking';
  setRepoName: (name: string, uploaded?: boolean) => void;
  resetRepo: () => void;
  checkStatus: () => Promise<void>;
  uploadCodebase: (file: File) => Promise<string>;
  processCodebase: (repoName: string) => Promise<any>;
};

const RepoContext = createContext<RepoContextType | undefined>(undefined);

export function RepoProvider({ children }: { children: ReactNode }) {
  const [repoName, setRepoNameState] = useState<string | null>(null);
  const [isUploaded, setIsUploaded] = useState(false);
  const [status, setStatus] = useState<'connected' | 'disconnected' | 'checking'>('disconnected');
  const statusCheckRef = useRef(false);

  const doCheckStatus = useCallback(async () => {
    if (statusCheckRef.current) return;
    statusCheckRef.current = true;
    try {
      await apiService.healthCheck();
      setStatus('connected');
    } catch {
      setStatus('disconnected');
    } finally {
      statusCheckRef.current = false;
    }
  }, []);

  const checkStatus = useCallback(async () => {
    setStatus('checking');
    await doCheckStatus();
  }, [doCheckStatus]);

  useEffect(() => {
    doCheckStatus();
    const interval = setInterval(doCheckStatus, 30000);
    return () => clearInterval(interval);
  }, [doCheckStatus]);

  const setRepoName = useCallback((name: string, uploaded = false) => {
    setRepoNameState(name);
    setIsUploaded(uploaded);
  }, []);

  const resetRepo = useCallback(() => {
    setRepoNameState(null);
    setIsUploaded(false);
  }, []);

  const uploadCodebase = useCallback(async (file: File): Promise<string> => {
    const result = await apiService.uploadCodebase(file);
    setRepoNameState(result.repo_name, true);
    return result.repo_name;
  }, []);

  const processCodebase = useCallback(async (repoName: string) => {
    return apiService.inlineComment(repoName);
  }, []);

  return (
    <RepoContext.Provider value={{ repoName, isUploaded, status, setRepoName, resetRepo, checkStatus, uploadCodebase, processCodebase }}>
      {children}
    </RepoContext.Provider>
  );
}

export function useRepo() {
  const context = useContext(RepoContext);
  if (context === undefined) {
    throw new Error('useRepo must be used within a RepoProvider');
  }
  return context;
}
