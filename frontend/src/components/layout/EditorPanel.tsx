import { useState, useEffect } from 'react';
import Editor, { DiffEditor } from '@monaco-editor/react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import { X, Eye, Edit2, Globe } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { useFiles } from '../../context/FileContext';
import { useRepo } from '../../context/RepoContext';
import { getLanguageFromFilename } from '../../utils/editor';

// Mermaid component for rendering mermaid diagrams
const MermaidDiagram = ({ code }: { code: string }) => {
  const [svg, setSvg] = useState<string>('');
  
  useEffect(() => {
    if (typeof window !== 'undefined') {
      import('mermaid').then(mermaid => {
        mermaid.default.initialize({ startOnLoad: true, theme: 'default' });
        const id = 'mermaid-' + Math.random().toString(36).substr(2, 9);
        mermaid.default.render(id, code).then(result => {
          setSvg(result.svg);
        }).catch(e => console.error('Mermaid render error:', e));
      });
    }
  }, [code]);
  
  return svg ? <div dangerouslySetInnerHTML={{ __html: svg }} /> : <pre style={{ color: 'var(--text-secondary)' }}>{code}</pre>;
};

const EditorPanel = () => {
  const { theme } = useTheme();
  const { openFiles, activeFile, closeFile, setActiveFile } = useFiles();
  const { repoName } = useRepo();
  const [isReadOnly, setIsReadOnly] = useState(true);

  if (openFiles.length === 0 || !activeFile) {
    return (
      <div style={{ height: '100%', backgroundColor: 'var(--bg-main)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
        <p>No file is currently open</p>
      </div>
    );
  }

  const isMdFile = activeFile.name.endsWith('.md');
  const isGraphFile = activeFile.name === 'graph.html' || activeFile.path.includes('graph.html');
  const isMermaidFile = activeFile.name.endsWith('.mmd') || activeFile.content?.includes('```mermaid');

  const openGraphInIframe = () => {
    if (repoName) {
      const graphUrl = `/api/file-content/${repoName}/graph-files/graph.html`;
      return graphUrl;
    }
    return '';
  };

  // Custom components for ReactMarkdown
  const markdownComponents = {
    code({ node, inline, className, children, ...props }: any) {
      const match = /language-(\w+)/.exec(className || '');
      const code = String(children).replace(/\n$/, '');
      
      if (!inline && match && match[1] === 'mermaid') {
        return <MermaidDiagram code={code} />;
      }
      
      return !inline && match ? (
        <div style={{ borderRadius: '10px', overflow: 'hidden', margin: '10px 0', border: '1px solid var(--border-color)' }}>
          {/* @ts-ignore */}
          <pre {...props} className={className} style={{ margin: 0, fontSize: '12px', background: '#0d0f13' }}>
            <code>{code}</code>
          </pre>
        </div>
      ) : (
        <code {...props} className={className} style={{ backgroundColor: 'rgba(255,255,255,0.06)', padding: '2px 6px', borderRadius: '5px', fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--accent-color)' }}>
          {children}
        </code>
      );
    },
  };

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
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* Graph View Button */}
          {isGraphFile && (
            <button
              onClick={() => window.open(`/api/file-content/${repoName}/graph-files/graph.html`, '_blank')}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '20px', backgroundColor: 'var(--hover-bg)', color: 'var(--accent-color)', fontSize: '12px', fontWeight: 600, border: '1px solid var(--accent-color)', cursor: 'pointer' }}
            >
              <Globe size={14} /> View Graph
            </button>
          )}

          {/* Editor Mode Toggle */}
          {!isMdFile && !isGraphFile && (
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
          )}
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

      <div style={{ flex: 1, position: 'relative', overflow: 'auto' }}>
        {isMdFile ? (
          <div style={{ padding: '20px', maxWidth: '900px', margin: '0 auto', lineHeight: '1.8' }}>
            <ReactMarkdown
              rehypePlugins={[rehypeHighlight]}
              remarkPlugins={[remarkGfm]}
              components={markdownComponents}
            >
              {activeFile.content || ''}
            </ReactMarkdown>
          </div>
        ) : isGraphFile ? (
          <div style={{ height: '100%' }}>
            <iframe
              src={`/api/file-content/${repoName}/graph-files/graph.html`}
              style={{ width: '100%', height: '100%', border: 'none' }}
              title="Graph Visualization"
            />
          </div>
        ) : activeFile.proposedContent ? (
          <DiffEditor
            height="100%"
            language={getLanguageFromFilename(activeFile.name)}
            theme={theme === 'dark' ? 'vs-dark' : 'light'}
            original={activeFile.content || ''}
            modified={activeFile.proposedContent}
            options={{ 
              readOnly: true,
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
