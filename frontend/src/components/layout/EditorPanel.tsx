import { useState } from 'react';
import Editor, { DiffEditor } from '@monaco-editor/react';
import { X, Eye, Edit2 } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { useFiles } from '../../context/FileContext';
import { getLanguageFromFilename } from '../../utils/editor';

const EditorPanel = () => {
  const { theme } = useTheme();
  const { openFiles, activeFile, closeFile, setActiveFile } = useFiles();
  const [isReadOnly, setIsReadOnly] = useState(true);

  if (openFiles.length === 0 || !activeFile) {
    return (
      <div style={{ height: '100%', backgroundColor: 'var(--bg-main)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
        <p>No file is currently open</p>
      </div>
    );
  }

  return (
    <div className="premium-panel">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'var(--bg-panel)', height: 'var(--tab-height)', borderBottom: '1px solid var(--border-color)', flexShrink: 0, paddingRight: '16px' }}>
        <div style={{ display: 'flex', height: '100%', overflowX: 'auto' }}>
          {openFiles.map(file => (
            <div 
              key={file.path}
              onClick={() => setActiveFile(file)}
              style={{ 
                padding: '0 10px 0 20px', display: 'flex', alignItems: 'center', gap: '8px',
                backgroundColor: activeFile.path === file.path ? 'var(--bg-main)' : 'transparent', 
                borderRight: '1px solid var(--border-color)', 
                borderTop: activeFile.path === file.path ? '2px solid var(--accent-color)' : '2px solid transparent', 
                fontSize: '13px', 
                color: activeFile.path === file.path ? 'var(--text-primary)' : 'var(--text-secondary)', 
                cursor: 'pointer' 
              }}>
              <span>{file.name}</span>
              <div 
                onClick={(e) => { e.stopPropagation(); closeFile(file.path); }}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '20px', height: '20px', borderRadius: '50%', opacity: 0.6 }}
                onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.backgroundColor = 'var(--hover-bg)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.6'; e.currentTarget.style.backgroundColor = 'transparent'; }}
              >
                <X size={14} />
              </div>
            </div>
          ))}
        </div>
        
        {/* Editor Mode Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-main)', borderRadius: '24px', border: '1px solid var(--border-color)', padding: '4px' }}>
          <button 
            onClick={() => setIsReadOnly(true)}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '20px', backgroundColor: isReadOnly ? 'var(--hover-bg)' : 'transparent', color: isReadOnly ? 'var(--accent-color)' : 'var(--text-secondary)', transition: 'all 0.2s', fontSize: '12px', fontWeight: 600, border: 'none', cursor: 'pointer' }}
          >
            <Eye size={14} /> View
          </button>
          <button 
            onClick={() => setIsReadOnly(false)}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '20px', backgroundColor: !isReadOnly ? 'var(--hover-bg)' : 'transparent', color: !isReadOnly ? 'var(--accent-color)' : 'var(--text-secondary)', transition: 'all 0.2s', fontSize: '12px', fontWeight: 600, border: 'none', cursor: 'pointer' }}
          >
            <Edit2 size={14} /> Edit
          </button>
        </div>

      </div>

      {/* Breadcrumb Trail */}
      <div style={{ display: 'flex', alignItems: 'center', padding: '6px 16px', backgroundColor: 'var(--bg-main)', borderBottom: '1px solid var(--border-color)', fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', gap: '6px' }}>
        {activeFile.path.split('/').map((part, i, arr) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: i === arr.length - 1 ? 'var(--text-primary)' : 'inherit' }}>{part}</span>
              {i < arr.length - 1 && <span style={{ opacity: 0.5 }}>›</span>}
            </div>
        ))}
      </div>

      <div style={{ flex: 1, position: 'relative' }}>
        {activeFile.proposedContent ? (
          <DiffEditor
            height="100%"
            language={getLanguageFromFilename(activeFile.name)}
            theme={theme === 'dark' ? 'vs-dark' : 'light'}
            original={activeFile.content || ''}
            modified={activeFile.proposedContent}
            options={{ 
              readOnly: true, // Diff mode usually blocks raw edits in the core view.
              minimap: { enabled: false }, 
              fontSize: 14, 
              fontFamily: 'var(--font-mono)', 
              wordWrap: 'on', 
              padding: { top: 16 } 
            }}
          />
        ) : (
          <Editor
            height="100%"
            path={activeFile.path}
            language={getLanguageFromFilename(activeFile.name)}
            theme={theme === 'dark' ? 'vs-dark' : 'light'}
            value={activeFile.content ?? `// ${activeFile.name} — content not available`}
            options={{ 
              readOnly: isReadOnly,
              minimap: { enabled: false }, 
              fontSize: 14, 
              fontFamily: 'var(--font-mono)', 
              wordWrap: 'on', 
              padding: { top: 16 } 
            }}

          />
        )}
      </div>
    </div>
  );
};
export default EditorPanel;
