import { useState } from 'react';
import { Send, Sparkles, Loader2, X, User, MessageSquareCode, FileText, Search, ShieldAlert } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { useGlobalChat } from '../../context/ChatContext';

const AI_MODES = ['Explain', 'Review', 'Refactor', 'Document'];

const SUGGESTED_PROMPTS = [
  { label: 'Explain codebase', desc: 'Get an overview of the architecture', icon: FileText, prompt: 'Explain the overall structure of this codebase' },
  { label: 'Search patterns', desc: 'Find specific code patterns', icon: Search, prompt: 'Search for common patterns in this codebase' },
  { label: 'Review quality', desc: 'Identify issues and improvements', icon: ShieldAlert, prompt: 'Review this codebase for quality issues' },
  { label: 'Generate docs', desc: 'Create inline documentation', icon: MessageSquareCode, prompt: 'Generate documentation for this codebase' },
];

type ChatPanelProps = {
  onClose?: () => void;
};

const ChatPanel = ({ onClose }: ChatPanelProps) => {
  const { messages, isTyping, sendMessage, sendAction, aiMode, setAiMode } = useGlobalChat();
  const [inputValue, setInputValue] = useState('');

  const handleSend = () => {
    if (!inputValue.trim() || isTyping) return;
    sendMessage(inputValue);
    setInputValue('');
  };

  const handleSuggestion = (prompt: string) => {
    sendMessage(prompt);
  };

  return (
    <div className="premium-panel chat-container-scoped" style={{ position: 'relative', backgroundColor: 'var(--chat-bg)', border: 'none' }}>

      {/* Header */}
      <div style={{
        padding: '12px 18px',
        fontSize: '12px', fontWeight: 600, letterSpacing: '0.5px',
        color: 'var(--chat-text-primary)',
        borderBottom: '1px solid var(--chat-border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: 'linear-gradient(135deg, rgba(129, 140, 248, 0.04) 0%, rgba(168, 85, 247, 0.03) 100%)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            width: '26px', height: '26px', borderRadius: '8px',
            background: 'linear-gradient(135deg, rgba(129, 140, 248, 0.15), rgba(168, 85, 247, 0.12))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 0 12px rgba(129, 140, 248, 0.1)',
          }}>
            <Sparkles size={14} style={{ color: 'var(--chat-accent)' }} />
          </div>
          <span>AI Assistant</span>
          <span className="ai-badge" style={{ fontSize: '9px', padding: '1px 6px' }}>
            Beta
          </span>
        </div>
        {onClose && (
          <button onClick={onClose} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '24px', height: '24px', borderRadius: '6px', color: 'var(--chat-text-secondary)' }}
            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--hover-bg)'; e.currentTarget.style.color = 'var(--chat-text-primary)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'var(--chat-text-secondary)'; }}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Messages */}
      <div style={{ flex: 1, padding: messages.length === 0 ? '0' : '16px 16px 100px 16px', overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>

        {messages.length === 0 ? (
          <div className="chat-empty-state">
            <div className="chat-empty-icon">
              <Sparkles size={22} />
            </div>
            <div>
              <div className="chat-empty-title">How can I help you today?</div>
              <div className="chat-empty-subtitle">I can analyze, explain, and refactor your code. Pick a starting point or ask anything.</div>
            </div>
            <div className="chat-suggestions">
              {SUGGESTED_PROMPTS.map((s) => (
                <button
                  key={s.label}
                  className="chat-suggestion-btn"
                  onClick={() => handleSuggestion(s.prompt)}
                >
                  <s.icon size={16} className="suggestion-icon" />
                  <span className="suggestion-label">{s.label}</span>
                  <span className="suggestion-desc">{s.desc}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              return (
                <div key={idx} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', flexDirection: isUser ? 'row-reverse' : 'row', animation: 'fade-in 0.2s ease' }}>
                  <div style={{
                    width: '26px', height: '26px', borderRadius: '8px', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    backgroundColor: isUser ? 'rgba(129, 140, 248, 0.12)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${isUser ? 'rgba(129, 140, 248, 0.2)' : 'var(--chat-border)'}`,
                    color: isUser ? 'var(--chat-accent)' : 'var(--text-secondary)',
                  }}>
                    {isUser ? <User size={13} /> : <Sparkles size={13} />}
                  </div>
                  <div style={{
                    padding: isUser ? '0' : '0',
                    fontSize: '13px', lineHeight: '1.65', color: 'var(--chat-text-primary)',
                    maxWidth: '85%',
                  }}>
                    {isUser ? (
                      <div style={{
                        padding: '10px 14px',
                        backgroundColor: 'rgba(129, 140, 248, 0.1)',
                        borderRadius: '14px 14px 4px 14px',
                        border: '1px solid rgba(129, 140, 248, 0.15)',
                        fontWeight: 500,
                      }}>
                        {msg.content}
                      </div>
                    ) : (
                      <ReactMarkdown
                        components={{
                          // @ts-ignore
                          code({node, inline, className, children, ...props}) {
                            const match = /language-(\w+)/.exec(className || '')
                            return !inline && match ? (
                              <div style={{ borderRadius: '10px', overflow: 'hidden', margin: '10px 0', border: '1px solid var(--chat-border)' }}>
                                {/* @ts-ignore */}
                                <SyntaxHighlighter
                                  style={vscDarkPlus}
                                  language={match[1]}
                                  PreTag="div"
                                  customStyle={{ margin: 0, fontSize: '12px', background: '#0d0f13' }}
                                >
                                  {String(children).replace(/\n$/, '')}
                                </SyntaxHighlighter>
                              </div>
                            ) : (
                              <code {...props} className={className} style={{ backgroundColor: 'rgba(255,255,255,0.06)', padding: '2px 6px', borderRadius: '5px', fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--accent-color)' }}>
                                {children}
                              </code>
                            )
                          }
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    )}
                  </div>
                </div>
              );
            })}
            {isTyping && (
              <div className="ai-typing-indicator" style={{ color: 'var(--chat-text-secondary)' }}>
                <div className="typing-dots">
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                  <div className="typing-dot" />
                </div>
                <span style={{ fontSize: '12px', fontWeight: 500 }}>AI is analyzing your codebase...</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Input Area */}
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '16px', background: 'linear-gradient(to top, var(--chat-bg) 50%, transparent)', pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', backgroundColor: 'rgba(255,255,255,0.03)', backdropFilter: 'blur(12px)', border: '1px solid var(--chat-border)', borderRadius: '14px', padding: '8px 8px 8px 14px', boxShadow: 'var(--shadow-sm)' }}>

          {/* AI Mode Selector */}
          <div className="ai-mode-selector" style={{ width: 'fit-content' }}>
            {AI_MODES.map(mode => (
              <button
                key={mode}
                className={`ai-mode-pill ${aiMode === mode ? 'active' : ''}`}
                onClick={() => setAiMode(mode)}
              >
                {mode}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <input
              type="text"
              placeholder="Ask anything about your code..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              disabled={isTyping}
              style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: 'var(--chat-text-primary)', fontSize: '13px', fontFamily: 'var(--font-sans)', opacity: isTyping ? 0.5 : 1 }}
            />
            <button onClick={handleSend} disabled={isTyping || !inputValue.trim()} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '30px', height: '30px', borderRadius: '8px', backgroundColor: inputValue.length > 0 ? 'var(--chat-accent)' : 'rgba(255,255,255,0.04)', color: inputValue.length > 0 ? '#fff' : 'var(--chat-text-secondary)', transition: 'all 0.15s ease', opacity: isTyping ? 0.5 : 1 }}>
              <Send size={13} />
            </button>
          </div>

        </div>
      </div>

    </div>
  );
};
export default ChatPanel;
