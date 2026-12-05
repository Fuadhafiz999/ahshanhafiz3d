import React, { Suspense, useEffect, useState } from 'react';
import { PortfolioData, PortfolioWork } from './types/portfolio';
import { checkAuthSession, loadPortfolioData } from './utils/portfolioStore';
import { ThreeGalleryScene, ScenePhase } from './components/ThreeGalleryScene';
import { PortfolioHUD } from './components/PortfolioHUD';
import { CaseStudyModal } from './components/CaseStudyModal';
import { AboutModal, ContactModal, AllWorksModal } from './components/InfoModals';

// Physically split the protected dashboard editor into a separate chunk loaded only on /dashboard
const DashboardWorkspace = React.lazy(() => import('./components/DashboardWorkspace'));

class DashboardErrorBoundary extends React.Component<
  { children: React.ReactNode; onBack: () => void },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode; onBack: () => void }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(err: Error) {
    return { hasError: true, message: err?.message || 'Unexpected error' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="boot-screen" style={{ flexDirection: 'column', gap: 14 }}>
          <p style={{ color: '#fca5a5' }}>Dashboard error: {this.state.message}</p>
          <button type="button" className="hud-pill hud-pill-outline" onClick={this.props.onBack}>
            Back to Portfolio
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  const [data, setData] = useState<PortfolioData | null>(null);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<ScenePhase>('intro');
  const [sceneKey, setSceneKey] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);

  const [viewMode, setViewMode] = useState<'portfolio' | 'dashboard'>(() =>
    window.location.pathname.startsWith('/dashboard') ? 'dashboard' : 'portfolio'
  );
  const [dashEditId, setDashEditId] = useState<string | null>(null);

  const [activeWorkIdx, setActiveWorkIdx] = useState<number | null>(null);
  const [drawer, setDrawer] = useState<'about' | 'contact' | 'allworks' | null>(null);

  useEffect(() => {
    loadPortfolioData()
      .then((loaded) => setData(loaded))
      .catch(() => setError('Could not load portfolio data.'));

    checkAuthSession()
      .then((st) => setIsAdmin(st.authenticated))
      .catch(() => setIsAdmin(false));
  }, []);

  useEffect(() => {
    const onPop = () => {
      setViewMode(window.location.pathname.startsWith('/dashboard') ? 'dashboard' : 'portfolio');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigateMode = (mode: 'portfolio' | 'dashboard', editWorkId: string | null = null) => {
    setDashEditId(editWorkId);
    setViewMode(mode);
    const targetUrl = mode === 'dashboard' ? '/dashboard' : '/';
    if (window.location.pathname !== targetUrl) {
      window.history.pushState({}, '', targetUrl);
    }
    if (mode === 'portfolio') {
      setDrawer(null);
      setActiveWorkIdx(null);
    }
  };

  if (error) {
    return (
      <div className="boot-screen">
        <p>{error}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="boot-screen">
        <div className="boot-ring" />
      </div>
    );
  }

  if (viewMode === 'dashboard') {
    return (
      <DashboardErrorBoundary onBack={() => navigateMode('portfolio')}>
        <Suspense
          fallback={
            <div className="boot-screen">
              <div className="boot-ring" />
            </div>
          }
        >
          <DashboardWorkspace
            data={data}
            initialEditWorkId={dashEditId}
            onDataChange={(updated) => setData(updated)}
            onAuthChange={(auth) => setIsAdmin(auth)}
            onBackToPortfolio={() => navigateMode('portfolio')}
          />
        </Suspense>
      </DashboardErrorBoundary>
    );
  }

  const isOverlayOpen = activeWorkIdx !== null || drawer !== null;

  const handleOpenWork = (work: PortfolioWork) => {
    const idx = data.works.findIndex((w) => w.id === work.id);
    setDrawer(null);
    setActiveWorkIdx(idx >= 0 ? idx : 0);
  };

  const handleReplayIntro = () => {
    setActiveWorkIdx(null);
    setDrawer(null);
    setPhase('intro');
    setSceneKey((k) => k + 1);
  };

  return (
    <div className="viewport-root">
      <ThreeGalleryScene
        key={sceneKey}
        works={data.works}
        phase={phase}
        onPhaseChange={setPhase}
        onSelectWork={(_work, idx) => setActiveWorkIdx(idx)}
        paused={isOverlayOpen}
      />

      {activeWorkIdx === null && (
        <PortfolioHUD
          data={data}
          phase={phase}
          isAdmin={isAdmin}
          onReplayIntro={handleReplayIntro}
          onEnterArena={() => setPhase('diving')}
          onOpenAbout={() => setDrawer('about')}
          onOpenContact={() => setDrawer('contact')}
          onOpenAllWorks={() => setDrawer('allworks')}
          onOpenDashboard={() => navigateMode('dashboard')}
        />
      )}

      {activeWorkIdx !== null && (
        <CaseStudyModal
          works={data.works}
          activeIndex={activeWorkIdx}
          isAdmin={isAdmin}
          onClose={() => setActiveWorkIdx(null)}
          onNavigate={(idx) => setActiveWorkIdx(idx)}
          onEditInDashboard={(id) => navigateMode('dashboard', id)}
        />
      )}

      {drawer === 'about' && (
        <AboutModal
          data={data}
          isAdmin={isAdmin}
          onClose={() => setDrawer(null)}
          onOpenWork={handleOpenWork}
          onOpenDashboard={() => navigateMode('dashboard')}
        />
      )}

      {drawer === 'contact' && <ContactModal data={data} onClose={() => setDrawer(null)} />}

      {drawer === 'allworks' && (
        <AllWorksModal
          works={data.works}
          isAdmin={isAdmin}
          onClose={() => setDrawer(null)}
          onSelectWork={handleOpenWork}
          onOpenDashboard={() => navigateMode('dashboard')}
        />
      )}
    </div>
  );
};
