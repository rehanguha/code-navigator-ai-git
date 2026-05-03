import { createContext, useContext, useState, type ReactNode } from 'react';
import type { FileNode } from '../types';

type FileContextType = {
  fileTree: FileNode | null;
  setFileTree: (tree: FileNode | null) => void;
  openFiles: FileNode[];
  activeFile: FileNode | null;
  openFile: (file: FileNode) => Promise<void>;
  closeFile: (fileId: string) => void;
  setActiveFile: (file: FileNode | null) => void;
  resetWorkspace: () => void;
};

const FileContext = createContext<FileContextType | undefined>(undefined);

export const FileProvider = ({ children }: { children: ReactNode }) => {
  const [fileTree, setFileTree] = useState<FileNode | null>(null);
  const [openFiles, setOpenFiles] = useState<FileNode[]>([]);
  const [activeFile, setActiveFile] = useState<FileNode | null>(null);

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
    setOpenFiles([]);
    setActiveFile(null);
  };

  return (
    <FileContext.Provider value={{
      fileTree, setFileTree, openFiles, activeFile, openFile, closeFile, setActiveFile, resetWorkspace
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
