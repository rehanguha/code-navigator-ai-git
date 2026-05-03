import { useRef } from 'react';
import { Panel, PanelGroup, PanelResizeHandle, type ImperativePanelHandle } from 'react-resizable-panels';
import { FileProvider, useFiles } from './context/FileContext';
import { ChatProvider } from './context/ChatContext';
import { RepoProvider } from './context/RepoContext';
import { InitialScreen } from './components/layout/InitialScreen';
import ActivityBar from './components/layout/ActivityBar';
import ExplorerPanel from './components/layout/ExplorerPanel';
import EditorPanel from './components/layout/EditorPanel';
import ChatPanel from './components/layout/ChatPanel';
import TopBar from './components/layout/TopBar';

const AppContent = () => {
  const { fileTree } = useFiles();
  const chatPanelRef = useRef<ImperativePanelHandle>(null);
  const explorerPanelRef = useRef<ImperativePanelHandle>(null);

  const handleToggleChat = () => {
    const panel = chatPanelRef.current;
    if (panel) {
      if (panel.isCollapsed()) {
        panel.expand();
      } else {
        panel.collapse();
      }
    }
  };

  const handleToggleExplorer = () => {
    const panel = explorerPanelRef.current;
    if (panel) {
      if (panel.isCollapsed()) panel.expand();
      else panel.collapse();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100vw', backgroundColor: 'var(--bg-main)' }}>
      <TopBar onToggleChat={handleToggleChat} onToggleExplorer={handleToggleExplorer} />
      {!fileTree ? (
        <div style={{ flex: 1 }}>
          <InitialScreen onStart={() => {}} />
        </div>
      ) : (
        <div style={{ display: 'flex', flex: 1, width: '100vw', overflow: 'hidden' }}>
          <ActivityBar />
          <PanelGroup direction="horizontal" style={{ flex: 1 }}>
            <Panel ref={explorerPanelRef} collapsible={true} collapsedSize={0} defaultSize={25} minSize={20} maxSize={40}>
              <ExplorerPanel />
            </Panel>
            <PanelResizeHandle style={{ width: '4px', cursor: 'col-resize', backgroundColor: 'transparent' }} />
            <Panel defaultSize={45} minSize={30}>
              <EditorPanel />
            </Panel>
            <PanelResizeHandle style={{ width: '4px', cursor: 'col-resize', backgroundColor: 'transparent' }} />
            <Panel ref={chatPanelRef} collapsible={true} collapsedSize={0} defaultSize={30} minSize={20} maxSize={40}>
              <ChatPanel onClose={() => chatPanelRef.current?.collapse()} />
            </Panel>
          </PanelGroup>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <FileProvider>
      <RepoProvider>
        <ChatProvider>
          <AppContent />
        </ChatProvider>
      </RepoProvider>
    </FileProvider>
  );
}
