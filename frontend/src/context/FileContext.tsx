import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import type { FileNode } from '../types';
import { apiService } from '../services/api';

type FileContextType = {
  fileTree: FileNode | null;
  processedFileTree: FileNode | null;
  viewMode: 'input' | 'processed';
  setFileTree: (tree: FileNode | null) => void;
  setProcessedFileTree: (tree: FileNode | null) => void;
  setViewMode: (mode: 'input' | 'processed') => void;
  openFiles: FileNode[];
  activeFile: FileNode | null;
  openFile: (file: FileNode) => Promise<void>;
  closeFile: (fileId: string) => void;
  setActiveFile: (file: FileNode | null) => void;
  resetWorkspace: () => void;
  fetchFileContent: (path: string) => Promise<string>;
};

const FileContext = createContext<FileContextType | undefined>(undefined);

export const FileProvider = ({ children }: { children: ReactNode }) => {
  const [fileTree, setFileTree] = useState<FileNode | null>(null);
  const [processedFileTree, setProcessedFileTree] = useState<FileNode | null>(null);
  const [viewMode, setViewMode] = useState<'input' | 'processed'>('processed');
  const [openFiles, setOpenFiles] = useState<FileNode[]>([]);
  const [activeFile, setActiveFile] = useState<FileNode | null>(null);

  const fetchFileContent = async (path: string): Promise<string> => {
    return apiService.getFileContent(path);
  };

  const openFile = async (file: FileNode) => {
    if (file.type === 'folder') return;
    
    let resolved = file;
    
    // Lazy-load content from the browser File reference if not yet read
    if (!resolved.content && resolved.nativeFile) {
      try {
        const text = await resolved.nativeFile.text();
        resolved = { ...resolved, content: text };
      } catch {
        resolved = { ...resolved, content: '// Could not read file content.' };
      }
    }
    
    // Fetch content from backend if no content and has a server path (no nativeFile)
    if (!resolved.content && !resolved.nativeFile && resolved.path) {
      try {
        const result = await apiService.getFileContent(resolved.path);
        resolved = { ...resolved, content: result.content || '// No content available' };
      } catch (e) {
        resolved = { ...resolved, content: `// Error loading file: ${e instanceof Error ? e.message : 'Unknown error'}` };
      }
    }
    
    setOpenFiles(prev => {
      // Update the file in the tab list if already open
      const idx = prev.findIndex(f => f.path === resolved.path);
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = resolved;
        return next;
      }
      return [...prev, resolved];
    });
    setActiveFile(resolved);
  };

  const closeFile = (path: string) => {
    setOpenFiles(prev => {
      const next = prev.filter(f => f.path !== path);
      if (activeFile?.path === path) {
        setActiveFile(next.length > 0 ? next[next.length - 1] : null);
      }
      return next;
    });
  };

  const resetWorkspace = () => {
    setFileTree(null);
    setProcessedFileTree(null);
    setViewMode('input');
    setOpenFiles([]);
    setActiveFile(null);
  };

  return (
    <FileContext.Provider value={{
      fileTree, processedFileTree, viewMode, setFileTree, setProcessedFileTree, setViewMode,
      openFiles, activeFile, openFile, closeFile, setActiveFile, resetWorkspace, fetchFileContent
    }}>
      {children}
    </FileContext.Provider>
  );
}
    }

    setOpenFiles(prev => {
      // Update the file in the tab list if already open
      const idx = prev.findIndex(f => f.path === resolved.path);
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = resolved;
        return next;
      }
      return [...prev, resolved];
    });
    setActiveFile(resolved);
  };

  const closeFile = (path: string) => {
    setOpenFiles(prev => {
      const next = prev.filter(f => f.path !== path);
      if (activeFile?.path === path) {
        setActiveFile(next.length > 0 ? next[next.length - 1] : null);
      }
      return next;
    });
  };

  const resetWorkspace = () => {
    setFileTree(null);
    setProcessedFileTree(null);
    setViewMode('input');
    setOpenFiles([]);
    setActiveFile(null);
  };

  return (
    <FileContext.Provider value={{
      fileTree, processedFileTree, viewMode, setFileTree, setProcessedFileTree, setViewMode,
      openFiles, activeFile, openFile, closeFile, setActiveFile, resetWorkspace
    }}>
      {children}
    </FileContext.Provider>
  );
}

export function useFiles() {
  const context = useContext(FileContext);
  if (context === undefined) {
    throw new Error('useFiles must be used within a FileProvider');
  }
  return context;
}
