
import { Files, Settings, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';

const ActivityBar = () => {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="premium-panel" style={{
      width: 'var(--activity-bar-width)',
      backgroundColor: 'var(--bg-activity)',
      display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      alignItems: 'center', padding: '10px 0', height: '100%',
      color: 'var(--text-activity-inactive)', borderRight: '1px solid var(--border-color)'
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', alignItems: 'center' }}>
        <button style={{ color: 'var(--text-activity)' }}><Files size={24} strokeWidth={1.5} /></button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', alignItems: 'center' }}>
        <button onClick={toggleTheme} title="Toggle Theme">
          {theme === 'dark' ? <Sun size={24} strokeWidth={1.5} /> : <Moon size={24} strokeWidth={1.5} />}
        </button>
        <button><Settings size={24} strokeWidth={1.5} /></button>
      </div>
    </div>
  );
};
export default ActivityBar;
