
import { Files, Settings, Moon, Sun, GitPullRequest, AlertCircle, GitBranch, BookOpen } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import AtlassianIcon from '../icons/AtlassianIcon';
import GithubIcon from '../icons/GithubIcon';
import GitlabIcon from '../icons/GitlabIcon';

const ActivityBar = () => {
  const { theme, toggleTheme } = useTheme();

  const iconStyle = { background: 'none', border: 'none', cursor: 'pointer' };
  const monoColor = theme === 'dark' ? '#ffffff' : '#000000';

  return (
    <div className="premium-panel" style={{
      width: 'var(--activity-bar-width)',
      backgroundColor: 'var(--bg-activity)',
      display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      alignItems: 'center', padding: '10px 0', height: '100%',
      borderRight: '1px solid var(--border-color)'
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', alignItems: 'center' }}>
        <button style={iconStyle} title="Documentation"><BookOpen size={24} strokeWidth={1.5} color={monoColor} /></button>
        <button style={iconStyle} title="Jira"><AtlassianIcon size={24} /></button>
        <button style={iconStyle} title="GitLab"><GitlabIcon size={24} /></button>
        <button style={iconStyle} title="GitHub"><GithubIcon size={24} /></button>
        <button style={iconStyle} title="Explorer"><Files size={24} strokeWidth={1.5} color={monoColor} /></button>
        <button style={iconStyle} title="Pull Requests"><GitPullRequest size={24} strokeWidth={1.5} color={monoColor} /></button>
        <button style={iconStyle} title="Issues"><AlertCircle size={24} strokeWidth={1.5} color={monoColor} /></button>
        <button style={iconStyle} title="Branches"><GitBranch size={24} strokeWidth={1.5} color={monoColor} /></button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', alignItems: 'center' }}>
        <button onClick={toggleTheme} style={iconStyle} title="Toggle Theme">
          {theme === 'dark' ? <Sun size={24} strokeWidth={1.5} color={monoColor} /> : <Moon size={24} strokeWidth={1.5} color={monoColor} />}
        </button>
        <button style={iconStyle} title="Settings"><Settings size={24} strokeWidth={1.5} color={monoColor} /></button>
      </div>
    </div>
  );
};
export default ActivityBar;
