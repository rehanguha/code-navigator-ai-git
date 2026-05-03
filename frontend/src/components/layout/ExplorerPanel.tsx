import { useState, useCallback, useEffect, useRef } from 'react';
import { ChevronDown, ChevronRight, FolderClosed, FolderOpen, FilePlus, FolderPlus, RefreshCw, ChevronsUpDown, AlertTriangle, Shield, Bug, Code, Loader2, Zap } from 'lucide-react';
import { useFiles } from '../../context/FileContext';
import { useRepo } from '../../context/RepoContext';
import { useTheme } from '../../hooks/useTheme';
import { PanelGroup, Panel, PanelResizeHandle } from 'react-resizable-panels';
import type { FileNode } from '../../types';
import { apiService } from '../../services/api';
import { getFileIcon } from '../../utils/icons';

type TechDebtData = {
  overall_score?: number;
  language_info?: { primary_language?: string; frameworks_detected?: string[] };
  sub_scores?: { maintainability?: number; security?: number; reliability?: number; complexity?: number };
  analysis_summary?: string;
  improvements?: { issue: string; priority: number; category: string; remediation_steps: string }[];
  roadmap?: string[];
  error?: string;
} | null;

let globalCollapseKey = 0;

const FileTreeItem = ({ node, depth = 0, collapseKey }: { node: FileNode, depth?: number, collapseKey: number }) => {
  const [isOpen, setIsOpen] = useState(true);
  const { openFile, activeFile } = useFiles();
  const isFolder = node.type === 'folder';
  const isActive = activeFile?.path === node.path;
  const Icon = isFolder ? (isOpen ? FolderOpen : FolderClosed) : getFileIcon(node.name);

  const [lastCollapseKey, setLastCollapseKey] = useState(collapseKey);
  if (collapseKey !== lastCollapseKey && isFolder && depth > 0) {
    setIsOpen(false);
    setLastCollapseKey(collapseKey);
  }

  const handleClick = () => {
    if (isFolder) setIsOpen(!isOpen);
    else openFile(node);
  };

  return (
    <div>
      <div
        onClick={handleClick}
        style={{
          display: 'flex', alignItems: 'center', padding: `4px 8px 4px ${depth * 12 + 8}px`,
          cursor: 'pointer', fontSize: '13px', color: isActive ? 'var(--accent-color)' : 'var(--text-primary)',
          userSelect: 'none', backgroundColor: isActive ? 'var(--hover-bg)' : 'transparent',
          borderRadius: '6px', margin: '1px 4px'
        }}
        onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.backgroundColor = 'var(--hover-bg)' }}
        onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.backgroundColor = 'transparent' }}
      >
        {isFolder ? (
          isOpen
            ? <ChevronDown size={14} style={{ marginRight: '4px', flexShrink: 0, color: 'var(--text-secondary)' }} />
            : <ChevronRight size={14} style={{ marginRight: '4px', flexShrink: 0, color: 'var(--text-secondary)' }} />
        ) : (
          <span style={{ width: '18px', flexShrink: 0 }} />
        )}
        <Icon size={14} style={{ marginRight: '6px', flexShrink: 0, color: isFolder ? 'var(--accent-color)' : 'var(--text-secondary)' }} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{node.name}</span>
      </div>

      {isFolder && isOpen && node.children && (
        <div>
          {node.children.map((child, idx) => (
            <FileTreeItem key={`${child.path}-${idx}`} node={child} depth={depth + 1} collapseKey={collapseKey} />
          ))}
        </div>
      )}
    </div>
  );
};

const ScoreRing = ({ score, size = 48 }: { score: number; size?: number }) => {
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - score / 100);

  const color = score >= 70 ? 'var(--success-color)' : score >= 40 ? 'var(--warning-color)' : 'var(--error-color)';

  return (
    <div style={{ position: 'relative', width: `${size}px`, height: `${size}px`, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--border-color-strong)" strokeWidth="3" />
        <circle
          cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth="3"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: `${Math.round(size * 0.25)}px`, fontWeight: 700, color }}>
        {score}
      </div>
    </div>
  );
};

const TechDebtPanel = () => {
  const { repoName } = useRepo();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [techDebt, setTechDebt] = useState<TechDebtData>(null);
  const [loading, setLoading] = useState(false);

  const fetchTechDebt = useCallback(async () => {
    if (!repoName) {
      setTechDebt(null);
      return;
    }
    setLoading(true);
    try {
      const result = await apiService.techDebtAnalyzer(repoName);
      setTechDebt(result.analysis as TechDebtData);
    } catch (error) {
      setTechDebt({ error: error instanceof Error ? error.message : 'Analysis failed' });
    } finally {
      setLoading(false);
    }
  }, [repoName]);

  useEffect(() => {
    if (repoName) fetchTechDebt();
  }, [repoName, fetchTechDebt]);

  const surfaceBg = isDark ? 'rgba(255,255,255,0.02)' : 'var(--bg-main)';

  return (
    <div style={{ padding: '16px 14px', height: '100%', overflowY: 'auto', backgroundColor: 'transparent' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertTriangle size={13} style={{ color: 'var(--accent-color)' }} />
          <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', letterSpacing: '0.8px' }}>Code Health</span>
        </div>
        <button
          title="Refresh Status"
          onClick={fetchTechDebt}
          disabled={loading}
          style={{ border: 'none', background: 'none', color: 'var(--text-secondary)', cursor: loading ? 'wait' : 'pointer', display: 'flex', alignItems: 'center' }}
          onMouseEnter={(e) => e.currentTarget.style.color = 'var(--accent-color)'}
          onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-secondary)'}
        >
          {loading ? <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} /> : <RefreshCw size={12} />}
        </button>
      </div>

      {!repoName ? (
        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', padding: '16px 0', textAlign: 'center', opacity: 0.7 }}>
          Connect a repository to analyze code health.
        </div>
      ) : loading && !techDebt ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)', padding: '12px 0' }}>
          <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
          Analyzing repository...
        </div>
      ) : techDebt?.error ? (
        <div style={{ fontSize: '12px', color: 'var(--error-color)', padding: '8px 12px', backgroundColor: isDark ? 'rgba(248, 113, 113, 0.06)' : 'rgba(239, 68, 68, 0.06)', borderRadius: '10px', border: `1px solid ${isDark ? 'rgba(248, 113, 113, 0.15)' : 'rgba(239, 68, 68, 0.15)'}` }}>
          {techDebt.error}
        </div>
      ) : techDebt ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Overall Score */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '12px', backgroundColor: surfaceBg, borderRadius: '12px', border: '1px solid var(--border-color)' }}>
            <ScoreRing score={techDebt.overall_score ?? 0} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>Overall Health</div>
              <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {techDebt.language_info?.primary_language ? `${techDebt.language_info.primary_language}` : 'Analyzing...'}
                {techDebt.language_info?.frameworks_detected && techDebt.language_info.frameworks_detected.length > 0
                  ? ` · ${techDebt.language_info.frameworks_detected.join(', ')}`
                  : ''}
              </div>
            </div>
          </div>

          {/* Sub Scores */}
          {techDebt.sub_scores && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              {[
                { label: 'Maintainability', value: techDebt.sub_scores.maintainability, icon: Code },
                { label: 'Security', value: techDebt.sub_scores.security, icon: Shield },
                { label: 'Reliability', value: techDebt.sub_scores.reliability, icon: Zap },
                { label: 'Complexity', value: techDebt.sub_scores.complexity, icon: Bug },
              ].map(({ label, value, icon: Icon }) => {
                const v = value ?? 0;
                const color = v >= 70 ? 'var(--success-color)' : v >= 40 ? 'var(--warning-color)' : 'var(--error-color)';
                return (
                  <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', backgroundColor: surfaceBg, borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <Icon size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: '9px', fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</div>
                      <div style={{ fontSize: '15px', fontWeight: 700, color }}>{v}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Analysis Summary */}
          {techDebt.analysis_summary && (
            <div>
              <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', letterSpacing: '0.8px', marginBottom: '8px' }}>Summary</div>
              <div style={{ fontSize: '12px', lineHeight: '1.6', color: 'var(--text-secondary)', padding: '10px 12px', backgroundColor: surfaceBg, borderRadius: '10px', border: '1px solid var(--border-color)' }}>{techDebt.analysis_summary}</div>
            </div>
          )}

          {/* Top Improvements */}
          {techDebt.improvements && techDebt.improvements.length > 0 && (
            <div>
              <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', letterSpacing: '0.8px', marginBottom: '8px' }}>Issues Found</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {techDebt.improvements.slice(0, 4).map((imp, i) => {
                  const isCritical = imp.priority <= 2;
                  return (
                    <div key={i} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '10px 12px', backgroundColor: surfaceBg, borderRadius: '10px', border: '1px solid var(--border-color)', borderLeft: `2px solid ${isCritical ? 'var(--error-color)' : 'var(--warning-color)'}` }}>
                      <AlertTriangle size={13} style={{ color: isCritical ? 'var(--error-color)' : 'var(--warning-color)', flexShrink: 0, marginTop: '1px' }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>{imp.issue}</div>
                        <div style={{ fontSize: '10px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                          <span style={{
                            display: 'inline-block', padding: '1px 6px', borderRadius: '4px',
                            backgroundColor: isCritical ? (isDark ? 'rgba(248,113,113,0.1)' : 'rgba(239,68,68,0.1)') : (isDark ? 'rgba(251,191,36,0.1)' : 'rgba(245,158,11,0.1)'),
                            color: isCritical ? 'var(--error-color)' : 'var(--warning-color)',
                            fontWeight: 600, marginRight: '6px',
                          }}>P{imp.priority}</span>
                          {imp.category}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Roadmap */}
          {techDebt.roadmap && techDebt.roadmap.length > 0 && (
            <div>
              <div style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', letterSpacing: '0.8px', marginBottom: '8px' }}>Refactor Priority</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {techDebt.roadmap.slice(0, 3).map((item, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 12px', backgroundColor: surfaceBg, borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                    <span style={{
                      width: '22px', height: '22px', borderRadius: '6px',
                      background: isDark ? 'rgba(129, 140, 248, 0.1)' : 'var(--accent-glow)',
                      border: `1px solid ${isDark ? 'rgba(129, 140, 248, 0.15)' : 'var(--border-color)'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '10px', fontWeight: 700, color: 'var(--accent-color)',
                      flexShrink: 0,
                    }}>
                      {i + 1}
                    </span>
                    <span style={{ fontSize: '12px', color: 'var(--text-primary)' }}>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontStyle: 'italic', padding: '16px 0', textAlign: 'center', opacity: 0.7 }}>
          No analysis data available.
        </div>
      )}
    </div>
  );
};

const ExplorerPanel = () => {
  const { fileTree, processedFileTree, viewMode, setFileTree, setProcessedFileTree, setViewMode, activeFile } = useFiles();
  const [collapseKey, setCollapseKey] = useState(0);

  const currentTree = viewMode === 'input' ? fileTree : processedFileTree;
  const setCurrentTree = viewMode === 'input' ? setFileTree : setProcessedFileTree;

  const handleNewFile = () => {
    if (!currentTree) return;
    const name = window.prompt('New file name:');
    if (!name) return;
    const newFile: FileNode = { name, type: 'file', path: `${currentTree.path}/${name}`, content: '' };
    setCurrentTree({ ...currentTree, children: [...(currentTree.children || []), newFile] });
  };

  const handleNewFolder = () => {
    if (!currentTree) return;
    const name = window.prompt('New folder name:');
    if (!name) return;
    const newFolder: FileNode = { name, type: 'folder', path: `${currentTree.path}/${name}`, children: [] };
    setCurrentTree({ ...currentTree, children: [...(currentTree.children || []), newFolder] });
  };

  const handleRefresh = useCallback(() => {
    if (currentTree) setCurrentTree({ ...currentTree });
  }, [currentTree, setCurrentTree]);

  const handleCollapseAll = () => {
    globalCollapseKey++;
    setCollapseKey(globalCollapseKey);
  };

  const iconBtn = (onClick: () => void, Icon: React.ElementType, title: string) => (
    <button
      title={title}
      onClick={onClick}
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '26px', height: '26px', borderRadius: '6px', border: 'none', backgroundColor: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer' }}
      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--hover-bg)'}
      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
    >
      <Icon size={14} />
    </button>
  );

  // Get current tree based on view mode
  const currentTree = viewMode === 'input' ? fileTree : processedFileTree;
  const currentLabel = viewMode === 'input' ? (fileTree?.name || 'Input Files') : (processedFileTree?.name || 'Processed Files');

  return (
    <div className="premium-panel" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <PanelGroup direction="vertical">
        {/* Panel 1: File Tree */}
        <Panel defaultSize={50} minSize={20} style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', backgroundColor: 'var(--bg-header)', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.8px', color: 'var(--text-secondary)' }}>
                {currentLabel}
              </span>
              {/* View Mode Toggle */}
              <div style={{ display: 'flex', borderRadius: '6px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
                <button
                  onClick={() => setViewMode('input')}
                  style={{
                    padding: '2px 8px',
                    fontSize: '10px',
                    fontWeight: 600,
                    border: 'none',
                    backgroundColor: viewMode === 'input' ? 'var(--accent-color)' : 'transparent',
                    color: viewMode === 'input' ? '#fff' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  Input
                </button>
                <button
                  onClick={() => setViewMode('processed')}
                  style={{
                    padding: '2px 8px',
                    fontSize: '10px',
                    fontWeight: 600,
                    border: 'none',
                    backgroundColor: viewMode === 'processed' ? 'var(--accent-color)' : 'transparent',
                    color: viewMode === 'processed' ? '#fff' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  Processed
                </button>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '2px' }}>
              {iconBtn(handleNewFile, FilePlus, 'New File')}
              {iconBtn(handleNewFolder, FolderPlus, 'New Folder')}
              {iconBtn(handleRefresh, RefreshCw, 'Refresh Explorer')}
              {iconBtn(handleCollapseAll, ChevronsUpDown, 'Collapse All Folders')}
            </div>
          </div>

          <div style={{ paddingTop: '6px', overflowY: 'auto', flex: 1 }}>
            {currentTree ? (
              <FileTreeItem node={currentTree} collapseKey={collapseKey} />
            ) : (
              <div style={{ padding: '20px', fontSize: '13px', color: 'var(--text-secondary)', textAlign: 'center' }}>
                {viewMode === 'input' ? 'No input files loaded.' : 'No processed files yet. Run "Add Comments" first.'}
              </div>
            )}
          </div>
        </Panel>

        <PanelResizeHandle style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '2px 0', cursor: 'row-resize', transition: 'background-color 0.2s' }} />

        {/* Panel 2: Code Health */}
        <Panel defaultSize={50} minSize={30} style={{ overflowY: 'auto' }}>
          <TechDebtPanel />
        </Panel>
      </PanelGroup>
    </div>
  );
};
export default ExplorerPanel;
