import { useEffect, useState } from 'react';
import AdminConfigPanel from './components/AdminConfigPanel';
import AdminConfigPanelV2 from './components/v2/AdminConfigPanelV2';
import AlertBanners from './components/AlertBanners';
import HeaderBar from './components/HeaderBar';
import HistoryAuditTabs from './components/HistoryAuditTabs';
import HistoryAuditTabsV2 from './components/v2/HistoryAuditTabsV2';
import IntersectionVisualizer from './components/IntersectionVisualizer';
import IntersectionVisualizerV2 from './components/v2/IntersectionVisualizerV2';
import LaneGrid from './components/LaneGrid';
import LaneGridV2 from './components/v2/LaneGridV2';
import LoginDialog from './components/LoginDialog';
import OperatorControls from './components/OperatorControls';
import ToastStack from './components/ToastStack';
import { useTrafficStore } from './store/useTrafficStore';

export default function App() {
  const [loginOpen, setLoginOpen] = useState(false);
  const uiVersion = useTrafficStore((s) => s.uiVersion);

  useEffect(() => {
    const store = useTrafficStore.getState();
    store.bootstrap();
    return () => {
      useTrafficStore.getState().disconnectWs();
    };
  }, []);

  return (
    <div className="min-h-screen bg-base text-primary" data-ui={uiVersion}>
      <HeaderBar onOpenLogin={() => setLoginOpen(true)} />

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <AlertBanners />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            {uiVersion === 'v2' ? <IntersectionVisualizerV2 /> : <IntersectionVisualizer />}
          </div>
          <div className="lg:col-span-4">
            <OperatorControls onOpenLogin={() => setLoginOpen(true)} />
          </div>
        </div>

        {uiVersion === 'v2' ? <LaneGridV2 /> : <LaneGrid />}

        {uiVersion === 'v2' ? <HistoryAuditTabsV2 /> : <HistoryAuditTabs />}

        {uiVersion === 'v2' ? <AdminConfigPanelV2 /> : <AdminConfigPanel />}
      </main>

      <LoginDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
      <ToastStack />
    </div>
  );
}
