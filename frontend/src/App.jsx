import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import Skeleton from './components/Skeleton.jsx';
import ToastStack from './components/Toast.jsx';
import { addToast, loadCurrentUser, login, logout, setOffline } from './redux/slices/uiSlice.js';

const Dashboard = React.lazy(() => import('./pages/Dashboard.jsx'));
const LogInteraction = React.lazy(() => import('./pages/LogInteraction.jsx'));
const HCPList = React.lazy(() => import('./pages/HCPList.jsx'));
const HCPDetail = React.lazy(() => import('./pages/HCPDetail.jsx'));
const InteractionHistory = React.lazy(() => import('./pages/InteractionHistory.jsx'));
const Analytics = React.lazy(() => import('./pages/Analytics.jsx'));
const AIInsights = React.lazy(() => import('./pages/AIInsights.jsx'));
const Settings = React.lazy(() => import('./pages/Settings.jsx'));

const navLinks = [
  { to: '/', label: 'Dashboard', icon: 'DB' },
  { to: '/log', label: 'Log Interaction', icon: '+' },
  { to: '/hcps', label: 'HCPs', icon: 'HC' },
  { to: '/interactions', label: 'History', icon: 'HI' },
  { to: '/analytics', label: 'Analytics', icon: 'AN' },
  { to: '/insights', label: 'AI Insights', icon: 'AI' },
  { to: '/settings', label: 'Settings', icon: 'ST' }
];

const titleForPath = (pathname) => {
  if (pathname === '/') return 'Dashboard';
  if (pathname.startsWith('/log')) return 'Log Interaction';
  if (pathname.startsWith('/hcps/')) return 'HCP Profile';
  if (pathname.startsWith('/hcps')) return 'HCPs';
  if (pathname.startsWith('/interactions')) return 'Interaction History';
  if (pathname.startsWith('/analytics')) return 'Analytics';
  if (pathname.startsWith('/insights')) return 'AI Insights';
  if (pathname.startsWith('/settings')) return 'Settings';
  return 'Dashboard';
};

function RoleGuard({ children }) {
  const token = useSelector((state) => state.ui.token);
  if (!token) return <Navigate to="/" replace />;
  return children;
}

function LoginPage() {
  const dispatch = useDispatch();
  const { authStatus, authError } = useSelector((state) => state.ui);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const isLoading = authStatus === 'loading';

  const submit = useCallback(async (event) => {
    event.preventDefault();
    if (isLoading) return;
    const form = new FormData(event.currentTarget);
    const username = String(form.get('username') || '').trim();
    const password = String(form.get('password') || '').trim();
    if (!username || !password) {
      setFormError('Username and password are required.');
      return;
    }
    setFormError('');
    try {
      await dispatch(login({ username, password })).unwrap();
      dispatch(addToast({ type: 'success', message: 'Signed in successfully.' }));
    } catch (error) {
      setFormError(error.message || 'Unable to sign in.');
    }
  }, [dispatch, isLoading]);

  return (
    <main className="login-shell">
      <section className="login-brand-panel" aria-labelledby="login-brand-title">
        <div className="brand-orbit" aria-hidden="true" />
        <span className="eyebrow">Field intelligence</span>
        <h1 id="login-brand-title">AI-First CRM</h1>
        <p>Plan better HCP follow-ups with extraction, recommendations, and manager-ready insight.</p>
        <div className="feature-list">
          <article><strong>AI extraction</strong><span>Turn visit notes into structured CRM data.</span></article>
          <article><strong>Smart recommendations</strong><span>Prioritize the next best action per HCP.</span></article>
          <article><strong>Manager analytics</strong><span>Spot engagement risk before it becomes invisible.</span></article>
        </div>
      </section>
      <section className="login-form-panel" aria-labelledby="login-title">
        <form className={`login-card ${formError || authError ? 'shake' : ''}`} onSubmit={submit}>
          <div>
            <span className="eyebrow">Secure demo</span>
            <h2 id="login-title">Welcome back</h2>
            <p className="muted">Use the demo account to access protected CRM workflows.</p>
          </div>
          <div className="floating-field">
            <input
              aria-label="Username"
              autoComplete="username"
              defaultValue="admin"
              id="username"
              name="username"
              placeholder=" "
            />
            <label htmlFor="username">Username</label>
          </div>
          <div className="floating-field password-field">
            <input
              aria-label="Password"
              autoComplete="current-password"
              defaultValue="admin123"
              id="password"
              name="password"
              placeholder=" "
              type={showPassword ? 'text' : 'password'}
            />
            <label htmlFor="password">Password</label>
            <button
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="password-toggle"
              onClick={() => setShowPassword((value) => !value)}
              type="button"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          {(formError || authError) && <div className="error-text" role="alert">{formError || authError}</div>}
          <button aria-busy={isLoading} className="btn btn-primary" disabled={isLoading} type="submit">
            {isLoading ? <><span className="spinner" aria-hidden="true" /> Signing in...</> : 'Sign in'}
          </button>
        </form>
      </section>
      <ToastStack />
    </main>
  );
}

function Sidebar({ isOpen, onClose }) {
  const dispatch = useDispatch();
  const currentUser = useSelector((state) => state.ui.currentUser);
  const handleLogout = useCallback(() => {
    dispatch(logout());
    dispatch(addToast({ type: 'info', message: 'Signed out.' }));
  }, [dispatch]);

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
      <div className="brand">
        <span className="brand-mark">AI</span>
        <div>
          <strong>HCP CRM</strong>
          <small>field intelligence</small>
        </div>
      </div>
      <nav aria-label="Primary navigation" className="sidebar-nav">
        {navLinks.map((link) => (
          <NavLink
            end={link.to === '/'}
            key={link.to}
            onClick={onClose}
            to={link.to}
          >
            {({ isActive }) => (
              <span aria-current={isActive ? 'page' : undefined} className="nav-link-inner">
                <span className="nav-icon" aria-hidden="true">{link.icon}</span>
                <span>{link.label}</span>
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-user">
        <div className="avatar" aria-hidden="true">{(currentUser?.username || 'A').slice(0, 1).toUpperCase()}</div>
        <div>
          <strong>{currentUser?.username || 'admin'}</strong>
          <small>{currentUser?.role || 'manager'}</small>
        </div>
        <button className="btn btn-secondary" onClick={handleLogout} type="button">Logout</button>
      </div>
    </aside>
  );
}

function Topbar({ onMenu }) {
  const location = useLocation();
  const currentUser = useSelector((state) => state.ui.currentUser);
  const isOffline = useSelector((state) => state.ui.isOffline);
  const lastFetched = useSelector((state) => state.dashboard.lastFetched);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);

  const title = titleForPath(location.pathname);
  const lastUpdated = useMemo(() => {
    if (!lastFetched) return 'Waiting for sync';
    const seconds = Math.max(0, Math.round((now - lastFetched) / 1000));
    return `Last updated: ${seconds}s ago`;
  }, [lastFetched, now]);

  return (
    <header className="topbar">
      <button aria-label="Open navigation" className="icon-button menu-button" onClick={onMenu} type="button">=</button>
      <div className="topbar-title">
        <h1 tabIndex="-1">{title}</h1>
        <span>CRM / {title}</span>
      </div>
      <div className="topbar-actions">
        {isOffline && <span className="offline-pill">Offline</span>}
        <span className="sync-text">{lastUpdated}</span>
        <button aria-label="Notifications" className="icon-button" type="button">!</button>
        <div className="topbar-avatar" aria-label={`Signed in as ${currentUser?.username || 'admin'}`}>
          {(currentUser?.username || 'A').slice(0, 1).toUpperCase()}
        </div>
      </div>
    </header>
  );
}

function AppShell() {
  const dispatch = useDispatch();
  const location = useLocation();
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    dispatch(loadCurrentUser());
  }, [dispatch]);

  useEffect(() => {
    const handleOffline = () => dispatch(setOffline(true));
    const handleOnline = () => dispatch(setOffline(false));
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [dispatch]);

  useEffect(() => {
    const heading = document.querySelector('main h1, .topbar h1');
    if (heading) heading.focus({ preventScroll: true });
    setNavOpen(false);
  }, [location.pathname]);

  const closeNav = useCallback(() => setNavOpen(false), []);
  const openNav = useCallback(() => setNavOpen(true), []);

  return (
    <div className="app-shell">
      <Sidebar isOpen={navOpen} onClose={closeNav} />
      {navOpen && <button aria-label="Close navigation" className="scrim" onClick={closeNav} type="button" />}
      <div className="workspace">
        <Topbar onMenu={openNav} />
        <main className="content">
          <Suspense fallback={<div className="page-loading"><Skeleton variant="card" count={2} /></div>}>
            <Routes>
              <Route path="/" element={<RoleGuard><Dashboard /></RoleGuard>} />
              <Route path="/log" element={<RoleGuard><LogInteraction /></RoleGuard>} />
              <Route path="/hcps" element={<RoleGuard><HCPList /></RoleGuard>} />
              <Route path="/hcps/:id" element={<RoleGuard><HCPDetail /></RoleGuard>} />
              <Route path="/interactions" element={<RoleGuard><InteractionHistory /></RoleGuard>} />
              <Route path="/analytics" element={<RoleGuard><Analytics /></RoleGuard>} />
              <Route path="/insights" element={<RoleGuard><AIInsights /></RoleGuard>} />
              <Route path="/settings" element={<RoleGuard><Settings /></RoleGuard>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
      <ToastStack />
    </div>
  );
}

function App() {
  const token = useSelector((state) => state.ui.token);
  return token ? <AppShell /> : <LoginPage />;
}

export default React.memo(App);
