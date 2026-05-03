import { useEffect, useState } from 'react';
import { Search, Code2, MessageSquareCode, Layers, PanelRightClose, PanelLeftClose, Brain, Sun, Moon } from 'lucide-react';
import { useGlobalChat } from '../../context/ChatContext';
import { useRepo } from '../../context/RepoContext';
import { useTheme } from '../../hooks/useTheme';

type TopBarProps = {
  onToggleChat: () => void;
  onToggleExplorer: () => void;
};

const TopBar = ({ onToggleChat, onToggleExplorer }: TopBarProps) => {
  const { sendAction } = useGlobalChat();
  const { status, checkStatus, repoName } = useRepo();
  const { theme, toggleTheme } = useTheme();
  const [repoLabel, setRepoLabel] = useState<string | null>(null);

  useEffect(() => {
    checkStatus();
    const interval = setInterval(checkStatus, 30000);
    return () => clearInterval(interval);
  }, [checkStatus]);

  useEffect(() => {
    if (repoName) setRepoLabel(repoName);
    else setRepoLabel(null);
  }, [repoName]);

  const handleAction = (prompt: string) => {
    sendAction(prompt);
  };

  const statusColor = status === 'connected' ? 'var(--success-color)' : status === 'disconnected' ? 'var(--error-color)' : 'var(--text-secondary)';

  return (
    <div style={{
      height: '52px',
      margin: theme === 'dark' ? '8px 8px 0 8px' : '0',
      borderRadius: theme === 'dark' ? '14px' : '0',
      backgroundColor: 'var(--bg-panel)',
      borderBottom: theme === 'dark' ? '1px solid var(--border-color)' : '1px solid var(--border-color)',
      boxShadow: theme === 'dark' ? 'var(--shadow-md)' : 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 16px',
      flexShrink: 0,
      zIndex: 20,
    }}>

      {/* Left: Logo & Name */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', minWidth: '240px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '28px', height: '28px', borderRadius: '8px',
            background: 'linear-gradient(135deg, var(--accent-color) 0%, var(--accent-color-hover) 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 2px 8px var(--accent-glow)',
          }}>
            <Code2 size={15} color="#fff" />
          </div>
          <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)', letterSpacing: '-0.3px' }}>
            CodeNavigator
          </span>
        </div>

        {/* Status dot */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <div style={{
            width: '6px', height: '6px', borderRadius: '50%',
            backgroundColor: statusColor,
            boxShadow: status === 'connected' ? `0 0 6px ${statusColor}` : 'none',
            transition: 'all 0.3s ease',
          }} />
          <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-secondary)' }}>
            {status === 'connected' ? 'Online' : status === 'disconnected' ? 'Offline' : 'Checking'}
          </span>
        </div>

        {/* Repo label */}
        {repoLabel && (
          <div style={{
            height: '16px', width: '1px', backgroundColor: 'var(--border-color)',
          }} />
        )}
        {repoLabel && (
          <span style={{
            fontSize: '11px', fontWeight: 500, color: 'var(--text-secondary)',
            maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {repoLabel}
          </span>
        )}
      </div>

      {/* Center: Search Bar */}
      <div style={{ flex: 1, maxWidth: '360px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{
          width: '100%', display: 'flex',
          backgroundColor: theme === 'dark' ? 'rgba(255,255,255,0.04)' : 'var(--bg-main)',
          border: `1px solid ${theme === 'dark' ? 'var(--border-color)' : 'var(--border-color-strong)'}`,
          borderRadius: '8px', padding: '6px 12px',
          alignItems: 'center', gap: '8px',
          transition: 'border-color 0.15s ease, background-color 0.15s ease',
        }}
        onFocus={(e) => e.currentTarget.style.borderColor = 'var(--accent-color)'}
        onBlur={(e) => e.currentTarget.style.borderColor = theme === 'dark' ? 'var(--border-color)' : 'var(--border-color-strong)'}
        >
          <Search size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
          <input
            type="text"
            placeholder="Search codebase..."
            style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: '13px', fontFamily: 'var(--font-sans)' }}
          />
          <kbd style={{
            fontSize: '10px', fontWeight: 600,
            color: theme === 'dark' ? 'var(--text-secondary)' : 'var(--text-secondary)',
            padding: '1px 5px', borderRadius: '4px',
            backgroundColor: theme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
            border: `1px solid ${theme === 'dark' ? 'var(--border-color)' : 'var(--border-color-strong)'}`,
            fontFamily: 'var(--font-sans)',
          }}>⌘K</kbd>
        </div>
      </div>

      {/* Right: Actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '320px', justifyContent: 'flex-end' }}>
        {/* AI Actions Group */}
        <div className="ai-actions-group">
          <button
            className="ai-action-btn"
            onClick={() => handleAction('Conduct Semantic Code Search')}
          >
            <Search size={12} className="ai-btn-icon" />
            <span>Search</span>
          </button>
          <button
            className="ai-action-btn"
            onClick={() => handleAction('Build LLD')}
          >
            <Layers size={12} className="ai-btn-icon" />
            <span>LLD</span>
          </button>
          <button
            className="ai-action-btn"
            onClick={() => handleAction('Add Comments')}
          >
            <MessageSquareCode size={12} className="ai-btn-icon" />
            <span>Comment</span>
          </button>
          <button
            className="ai-action-btn"
            onClick={() => handleAction('Analyze Tech Debt')}
          >
            <Brain size={12} className="ai-btn-icon" />
            <span>Debt</span>
          </button>
        </div>

        {/* Divider */}
        <div style={{ width: '1px', height: '18px', backgroundColor: 'var(--border-color)', margin: '0 6px' }} />

        {/* Toggles */}
        <div style={{ display: 'flex', gap: '2px' }}>
          <button
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            onClick={toggleTheme}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '8px', transition: 'all 0.15s ease', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--hover-bg)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <button
            title="Toggle Explorer"
            onClick={onToggleExplorer}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '8px', transition: 'all 0.15s ease', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--hover-bg)'; e.currentTarget.style.color = 'var(--text-primary)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--text-secondary)'; }}
          >
            <PanelLeftClose size={16} />
          </button>

          <button
            title="Toggle Agent"
            onClick={onToggleChat}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '32px', height: '32px', borderRadius: '8px', transition: 'all 0.15s ease', border: 'none', color: 'var(--accent-color)', cursor: 'pointer' }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--hover-bg)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
          >
            <PanelRightClose size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default TopBar;
