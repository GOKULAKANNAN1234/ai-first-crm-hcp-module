import React, { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import ErrorBanner from '../components/ErrorBanner.jsx';
import { API_BASE_URL, API_TIMEOUT, systemApi } from '../services/api.js';
import { addToast, loadCurrentUser, logout, setAiPref } from '../redux/slices/uiSlice.js';

function Toggle({ id, label, checked, onChange }) {
  return (
    <div className="toggle-row">
      <span>{label}</span>
      <input
        checked={checked}
        className="toggle-input"
        id={id}
        onChange={(event) => onChange(event.target.checked)}
        type="checkbox"
      />
      <label className="toggle-label" htmlFor={id}><span /></label>
    </div>
  );
}

function Settings() {
  const dispatch = useDispatch();
  const [activeTab, setActiveTab] = useState('profile');
  const [connectionStatus, setConnectionStatus] = useState('unknown');
  const [connectionError, setConnectionError] = useState('');
  const { aiPrefs, currentUser } = useSelector((state) => state.ui);

  useEffect(() => {
    dispatch(loadCurrentUser());
  }, [dispatch]);

  const testConnection = useCallback(async () => {
    setConnectionStatus('testing');
    setConnectionError('');
    try {
      await systemApi.health();
      setConnectionStatus('connected');
      dispatch(addToast({ type: 'success', message: 'Backend connection healthy.' }));
    } catch (error) {
      setConnectionStatus('failed');
      setConnectionError(error.message);
      dispatch(addToast({ type: 'error', message: 'Backend health check failed.' }));
    }
  }, [dispatch]);

  useEffect(() => {
    testConnection();
  }, [testConnection]);

  const handleLogout = useCallback(() => {
    dispatch(logout());
    dispatch(addToast({ type: 'info', message: 'Signed out.' }));
  }, [dispatch]);

  const updatePref = useCallback((key, value) => {
    dispatch(setAiPref({ key, value }));
    dispatch(addToast({ type: 'success', message: 'AI preference saved.' }));
  }, [dispatch]);

  return (
    <div className="page settings-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Workspace controls</span>
          <h1>Settings</h1>
        </div>
      </header>

      <section className="panel tabs-panel">
        <div className="tab-list" role="tablist" aria-label="Settings sections">
          {[
            ['profile', 'Profile'],
            ['system', 'System'],
            ['ai', 'AI Config']
          ].map(([key, label]) => (
            <button
              aria-controls={`${key}-panel`}
              aria-selected={activeTab === key}
              className={activeTab === key ? 'active' : ''}
              id={`${key}-tab`}
              key={key}
              onClick={() => setActiveTab(key)}
              role="tab"
              type="button"
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'profile' && (
          <div aria-labelledby="profile-tab" className="tab-panel active" id="profile-panel" role="tabpanel">
            <h2>Profile</h2>
            <div className="profile-grid">
              <div><small>Username</small><strong>{currentUser?.username || 'admin'}</strong></div>
              <div><small>Role</small><strong className="badge">{currentUser?.role || 'manager'}</strong></div>
            </div>
            <button className="btn btn-secondary" onClick={handleLogout} type="button">Logout</button>
          </div>
        )}

        {activeTab === 'system' && (
          <div aria-labelledby="system-tab" className="tab-panel active" id="system-panel" role="tabpanel">
            <h2>System</h2>
            {connectionStatus === 'failed' && <ErrorBanner message={connectionError} onRetry={testConnection} />}
            <div className="profile-grid">
              <div>
                <small>API connection</small>
                <strong className={`status-dot status-${connectionStatus}`}>
                  {connectionStatus === 'connected' ? 'Connected' : connectionStatus === 'testing' ? 'Testing' : 'Disconnected'}
                </strong>
              </div>
              <div><small>Backend URL</small><strong>{API_BASE_URL}</strong></div>
              <div><small>Model</small><strong>Groq llama-3.1-8b-instant</strong></div>
              <div><small>Timeout</small><strong>{API_TIMEOUT}ms</strong></div>
            </div>
            <div className="security-card">
              <strong>Security Mode: Demo</strong>
              <p>JWT stored in localStorage. For production deployment, switch to HttpOnly cookie-based auth. See docs/SECURITY.md.</p>
            </div>
            <button className="btn btn-primary" disabled={connectionStatus === 'testing'} onClick={testConnection} type="button">
              {connectionStatus === 'testing' ? 'Testing...' : 'Test Connection'}
            </button>
          </div>
        )}

        {activeTab === 'ai' && (
          <div aria-labelledby="ai-tab" className="tab-panel active" id="ai-panel" role="tabpanel">
            <h2>AI Config</h2>
            <div className="toggle-stack">
              <Toggle id="pref-extraction" label="Enable AI extraction" checked={aiPrefs.extraction} onChange={(value) => updatePref('extraction', value)} />
              <Toggle id="pref-recommendations" label="Enable recommendations" checked={aiPrefs.recommendations} onChange={(value) => updatePref('recommendations', value)} />
              <Toggle id="pref-insights" label="Enable insights" checked={aiPrefs.insights} onChange={(value) => updatePref('insights', value)} />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default React.memo(Settings);
