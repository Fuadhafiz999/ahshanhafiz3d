import React, { useEffect, useState } from 'react';
import { Lock, ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { PortfolioData } from '../types/portfolio';
import { AuthSessionStatus, checkAuthSession, loginWithPassword, logoutAdmin } from '../utils/portfolioStore';
import { DashboardView } from './DashboardView';

interface DashboardWorkspaceProps {
  data: PortfolioData;
  initialEditWorkId?: string | null;
  onDataChange: (updated: PortfolioData) => void;
  onAuthChange: (authenticated: boolean) => void;
  onBackToPortfolio: () => void;
}

const DashboardWorkspace: React.FC<DashboardWorkspaceProps> = ({
  data,
  initialEditWorkId,
  onDataChange,
  onAuthChange,
  onBackToPortfolio
}) => {
  const [session, setSession] = useState<AuthSessionStatus | null>(null);
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const refreshSession = async () => {
    try {
      const st = await checkAuthSession();
      setSession(st);
      onAuthChange(st.authenticated);
    } catch {
      setSession({ authenticated: false, configured: false, mode: 'unconfigured' });
      onAuthChange(false);
    }
  };

  useEffect(() => {
    refreshSession();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setSubmitting(true);
    setError('');
    try {
      await loginWithPassword(password);
      setPassword('');
      await refreshSession();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid password');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logoutAdmin();
    await refreshSession();
  };

  if (!session) {
    return (
      <div className="boot-screen">
        <div className="boot-ring" />
      </div>
    );
  }

  if (!session.authenticated) {
    return (
      <div className="auth-gate-root">
        <div className="auth-gate-glow" />
        <div className="auth-gate-card">
          <div className="auth-gate-icon">
            <Lock size={22} />
          </div>

          <span className="drawer-kicker">SHA-256 Protected Studio</span>
          <h1>Dashboard Login</h1>
          <p className="auth-gate-sub">
            Only the portfolio owner can access the CMS editor, modify projects, or upload assets.
          </p>

          {!session.configured && (
            <div className="auth-warn-box">
              Dashboard password is not configured on this server. Set{' '}
              <code>DASHBOARD_PASSWORD_SHA256</code> or run <code>npm run set-password</code>.
            </div>
          )}

          <form onSubmit={handleLogin} className="auth-gate-form">
            <label className="dash-field">
              <span>Admin Password</span>
              <div className="auth-input-wrap">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter dashboard password"
                  autoFocus
                  required
                />
                <button
                  type="button"
                  className="auth-eye-btn"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                >
                  {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>

            {error && <p className="auth-error-text">{error}</p>}

            <button
              type="submit"
              disabled={submitting || !session.configured}
              className="hud-pill hud-pill-orange submit-full"
            >
              <ShieldCheck size={15} />
              <span>{submitting ? 'Verifying SHA-256...' : 'Unlock Studio'}</span>
            </button>
          </form>

          <div className="auth-gate-footer">
            <button type="button" className="hud-pill hud-pill-glass" onClick={onBackToPortfolio}>
              <ArrowLeft size={13} />
              <span>Back to 3D Portfolio</span>
            </button>
            <span className="auth-algo-note">SHA-256 + HttpOnly Session</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <DashboardView
      data={data}
      authMode={session.mode}
      initialEditWorkId={initialEditWorkId}
      onDataChange={onDataChange}
      onBackToPortfolio={onBackToPortfolio}
      onLogout={handleLogout}
    />
  );
};

export default DashboardWorkspace;
