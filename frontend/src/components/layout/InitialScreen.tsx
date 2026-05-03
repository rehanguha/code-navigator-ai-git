import { useRef, useState } from 'react';
import { FolderUp, FileArchive, Loader2, Globe, ArrowRight, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useFiles } from '../../context/FileContext';
import { useRepo } from '../../context/RepoContext';
import { useGlobalChat } from '../../context/ChatContext';
import { useTheme } from '../../hooks/useTheme';
import { buildVirtualTree } from '../../utils/fileSystem';
import { isBannedPath } from '../../utils/sanitizer';
import JSZip from 'jszip';
import type { FileNode } from '../../types';
import { apiService } from '../../services/api';

type IngestMode = 'local' | 'upload' | 'existing';

export const InitialScreen = ({ onStart }: { onStart: () => void }) => {
  const { setFileTree, setProcessedFileTree } = useFiles();
  const { setRepoName, uploadCodebase, processCodebase } = useRepo();
  const { theme } = useTheme();
  const folderInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [workspaceName, setWorkspaceName] = useState('');
  const [ingestMode, setIngestMode] = useState<IngestMode>('local');

  const [pendingFiles, setPendingFiles] = useState<FileList | null>(null);
  const [pendingZip, setPendingZip] = useState<File | null>(null);

  const isDark = theme === 'dark';

  const triggerUploadModal = (defaultName: string, mode: IngestMode) => {
    setIngestMode(mode);
    setWorkspaceName(defaultName);
    setShowRenameModal(true);
  };

  const handleFolderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setPendingFiles(e.target.files);
      setPendingZip(null);
      const samplePath = e.target.files[0].webkitRelativePath || '';
      const rootName = samplePath.split('/')[0] || 'Codebase';
      triggerUploadModal(rootName, 'local');
    }
  };

  const handleZipChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const zipFile = e.target.files[0];
      setPendingZip(zipFile);
      setPendingFiles(null);
      triggerUploadModal(zipFile.name.replace(/\.zip$/i, ''), 'local');
    }
  };

  const constructZipTree = async (zipFile: File, rootName: string): Promise<FileNode> => {
    const zip = await JSZip.loadAsync(zipFile);
    const root: FileNode = { name: rootName, path: rootName, type: 'folder', children: [] };

    const fileEntries = Object.entries(zip.files).filter(([, entry]) => !entry.dir);

    for (const [filename, zipEntry] of fileEntries) {
      if (isBannedPath(filename)) continue;

      let content = '';
      try {
        content = await zipEntry.async('text');
      } catch {
        content = '// Binary or unreadable file';
      }

      const parts = filename.split('/').filter(Boolean);
      let currentNode = root;

      parts.forEach((part, index) => {
        const isLast = index === parts.length - 1;
        const currentPath = rootName + '/' + parts.slice(0, index + 1).join('/');

        let existing = currentNode.children?.find(c => c.name === part);
        if (!existing) {
          existing = {
            name: part,
            path: currentPath,
            type: isLast ? 'file' : 'folder',
            children: isLast ? undefined : [],
            content: isLast ? content : undefined,
          } as FileNode;
          currentNode.children?.push(existing);
        } else if (isLast && !existing.content) {
          existing.content = content;
        }
        if (!isLast) currentNode = existing;
      });
    }

    return root;
  };

  const executeIngestion = async () => {
    setLoading(true);
    try {
      if (ingestMode === 'existing') {
        setRepoName(workspaceName, false);
        setFileTree({ name: workspaceName, path: workspaceName, type: 'folder', children: [] });
        onStart();
      } else if (ingestMode === 'upload' && pendingZip) {
        const name = await uploadCodebase(pendingZip);
        setFileTree({ name, path: name, type: 'folder', children: [] });
        onStart();
        // Auto-trigger processing after upload
        try {
          await processCodebase(name);

          // Fetch and set the processed file tree
          try {
            const fileTreeData = await apiService.getFileTree(name);
            if (fileTreeData.processed_tree) {
              const convertToTree = (node: any): FileNode => ({
                name: node.name,
                path: node.path,
                type: node.type,
                children: node.children?.map(convertToTree),
              });
              setProcessedFileTree(convertToTree(fileTreeData.processed_tree));
            }
          } catch (e) {
            console.error('Failed to fetch processed tree:', e);
          }
        } catch (err) {
          console.error('Processing failed:', err);
        }
      } else {
        let virtualTree: FileNode | null = null;

        if (pendingZip) {
          virtualTree = await constructZipTree(pendingZip, workspaceName);
        } else if (pendingFiles) {
          virtualTree = buildVirtualTree(pendingFiles);
          virtualTree.name = workspaceName;
          virtualTree.path = workspaceName;
        }

        if (virtualTree) {
          setFileTree(virtualTree);
          setRepoName(workspaceName, false);
          onStart();
        }
      }
    } catch (e) {
      console.error("Failed to ingest codebase", e);
    } finally {
      setLoading(false);
      setShowRenameModal(false);
    }
  };

  const cardBg = isDark ? 'rgba(255,255,255,0.02)' : 'var(--bg-panel)';
  const cardHoverBg = isDark ? 'var(--hover-bg)' : 'var(--accent-glow)';
  const iconBg = isDark ? 'rgba(129, 140, 248, 0.1)' : 'var(--accent-glow)';
  const iconBorder = isDark ? 'rgba(129, 140, 248, 0.15)' : 'var(--accent-glow)';
  const inputBg = isDark ? 'rgba(255,255,255,0.03)' : 'var(--bg-main)';
  const modalOverlay = isDark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.3)';
  const loadingBg = isDark ? 'rgba(12, 13, 15, 0.95)' : 'rgba(248, 249, 251, 0.95)';

  const uploadCard = (icon: React.ReactNode, label: string, subtitle: string, onClick: () => void) => (
    <button
      onClick={onClick}
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        width: '200px', height: '160px',
        background: cardBg,
        border: `1px solid ${isDark ? 'var(--border-color)' : 'var(--border-color-strong)'}`,
        borderRadius: '14px',
        gap: '14px',
        transition: 'all 0.2s ease',
        padding: '24px',
        cursor: 'pointer',
        position: 'relative',
        overflow: 'hidden',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'var(--accent-color)';
        e.currentTarget.style.background = cardHoverBg;
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.boxShadow = `0 8px 24px ${isDark ? 'rgba(129, 140, 248, 0.08)' : 'var(--accent-glow)'}`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = isDark ? 'var(--border-color)' : 'var(--border-color-strong)';
        e.currentTarget.style.background = cardBg;
        e.currentTarget.style.transform = 'none';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      <div style={{
        width: '48px', height: '48px', borderRadius: '12px',
        background: iconBg,
        border: `1px solid ${isDark ? iconBorder : 'var(--border-color)'}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {icon}
      </div>
      <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text-primary)' }}>{label}</span>
      <span style={{ fontSize: '11px', color: 'var(--text-secondary)', textAlign: 'center', lineHeight: '1.4' }}>{subtitle}</span>
    </button>
  );

  return (
    <div style={{
      height: '100%', width: '100%', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-main)',
      color: 'var(--text-primary)', padding: '40px', position: 'relative',
    }}>
      {/* Subtle background gradient */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
        background: `radial-gradient(ellipse at 50% 0%, ${isDark ? 'rgba(129, 140, 248, 0.06)' : 'rgba(99, 102, 241, 0.04)'} 0%, transparent 60%)`,
        pointerEvents: 'none',
      }} />

      <input type="file" ref={folderInputRef} style={{ display: 'none' }}
        // @ts-ignore
        webkitdirectory="" directory="" multiple onChange={handleFolderChange}
      />
      <input type="file" ref={fileInputRef} style={{ display: 'none' }}
        multiple onChange={handleFolderChange}
      />
      <input type="file" ref={zipInputRef} style={{ display: 'none' }}
        accept=".zip,.tar" onChange={handleZipChange}
      />

      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} style={{ textAlign: 'center', maxWidth: '600px', zIndex: 1 }}>
        {/* Badge */}
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: '6px',
          padding: '5px 12px', borderRadius: '20px',
          background: isDark ? 'rgba(129, 140, 248, 0.08)' : 'var(--accent-glow)',
          border: `1px solid ${isDark ? 'rgba(129, 140, 248, 0.15)' : 'var(--accent-color-hover)'}`,
          marginBottom: '24px',
        }}>
          <Sparkles size={12} style={{ color: 'var(--accent-color)' }} />
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--accent-color)', letterSpacing: '0.3px' }}>AI-Powered Code Analysis</span>
        </div>

        <h1 style={{ fontSize: '32px', marginBottom: '12px', fontWeight: 700, letterSpacing: '-0.5px', lineHeight: '1.2' }}>
          CodeNavigator <span style={{ color: 'var(--accent-color)' }}>AI</span>
        </h1>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '40px', lineHeight: '1.6' }}>
          Analyze, document, and understand any codebase with AI. Upload, connect, or process locally.
        </p>

        <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
          {uploadCard(
            <Globe size={22} style={{ color: 'var(--accent-color)' }} />,
            'Connect Repo',
            'Use an existing repo on the server',
            () => { setPendingFiles(null); setPendingZip(null); setWorkspaceName(''); setIngestMode('existing'); setShowRenameModal(true); }
          )}
          {uploadCard(
            <FileArchive size={22} style={{ color: 'var(--accent-color)' }} />,
            'Upload Zip',
            'Upload a .zip archive to the server',
            () => zipInputRef.current?.click()
          )}
          {uploadCard(
            <FolderUp size={22} style={{ color: 'var(--accent-color)' }} />,
            'Load Locally',
            'Select a folder from your machine',
            () => folderInputRef.current?.click()
          )}
        </div>
      </motion.div>

      {/* Rename Modal */}
      <AnimatePresence>
        {showRenameModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: modalOverlay, backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }}
              style={{ background: 'var(--bg-panel)', padding: '32px', borderRadius: '16px', boxShadow: 'var(--shadow-lg)', width: '100%', maxWidth: '400px', border: `1px solid ${isDark ? 'var(--border-color-strong)' : 'var(--border-color)'}` }}
            >
              <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '6px', color: 'var(--text-primary)', letterSpacing: '-0.3px' }}>
                {ingestMode === 'existing' ? 'Connect Repository' : ingestMode === 'upload' ? 'Upload Codebase' : 'Load Workspace'}
              </h2>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '24px', lineHeight: '1.5' }}>
                {ingestMode === 'existing'
                  ? 'Enter the name of the repository already available on the server.'
                  : ingestMode === 'upload'
                    ? 'Name for the uploaded repository on the server.'
                    : 'Project name for local codebase indexing.'}
              </p>

              <input
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: '10px', border: `1px solid ${isDark ? 'var(--border-color-strong)' : 'var(--border-color)'}`, background: inputBg, color: 'var(--text-primary)', fontSize: '14px', marginBottom: '24px', outline: 'none', fontFamily: 'var(--font-sans)', transition: 'border-color 0.15s ease' }}
                autoFocus
                onFocus={(e) => e.currentTarget.style.borderColor = 'var(--accent-color)'}
                onBlur={(e) => e.currentTarget.style.borderColor = isDark ? 'var(--border-color-strong)' : 'var(--border-color)'}
                onKeyDown={(e) => e.key === 'Enter' && executeIngestion()}
              />

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  onClick={() => setShowRenameModal(false)}
                  style={{ padding: '8px 16px', borderRadius: '10px', fontWeight: 500, fontSize: '13px', color: 'var(--text-secondary)' }}
                >
                  Cancel
                </button>
                <button
                  onClick={executeIngestion}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 20px', borderRadius: '10px', fontWeight: 600, fontSize: '13px', background: 'linear-gradient(135deg, var(--accent-color) 0%, var(--accent-color-hover) 100%)', color: '#fff', border: 'none', cursor: 'pointer', transition: 'opacity 0.15s ease' }}
                  onMouseEnter={(e) => e.currentTarget.style.opacity = '0.9'}
                  onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                >
                  {loading ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : (
                    <>
                      {ingestMode === 'existing' ? 'Connect' : ingestMode === 'upload' ? 'Upload' : 'Load'}
                      <ArrowRight size={14} />
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading Overlay */}
      <AnimatePresence>
        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: loadingBg, zIndex: 200, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(8px)' }}
          >
            <motion.div
              animate={{ scale: [1, 1.1, 1], opacity: [0.2, 0.4, 0.2] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
              style={{ width: '200px', height: '200px', borderRadius: '50%', background: 'radial-gradient(circle, var(--accent-color) 0%, transparent 70%)', filter: 'blur(32px)', position: 'absolute' }}
            />
            <Loader2 size={36} style={{ color: 'var(--accent-color)', animation: 'spin 1.5s linear infinite', zIndex: 10 }} />
            <h2 style={{ color: 'var(--text-primary)', marginTop: '24px', fontWeight: 600, zIndex: 10, letterSpacing: '-0.3px', fontSize: '16px' }}>
              {ingestMode === 'upload' ? 'Processing codebase' : 'Indexing codebase'}
            </h2>
            <p style={{ color: 'var(--text-secondary)', marginTop: '8px', zIndex: 10, fontSize: '13px' }}>
              {ingestMode === 'upload' ? 'Uploading, documenting, and generating graph...' : 'Analyzing structure & syntax...'}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};
