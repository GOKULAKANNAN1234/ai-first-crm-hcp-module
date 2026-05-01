import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import EmptyState from '../components/EmptyState.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import Skeleton from '../components/Skeleton.jsx';
import { loadAnalytics, resetDashboardCache } from '../redux/slices/dashboardSlice.js';
import { addToast } from '../redux/slices/uiSlice.js';

const colors = ['#34d399', '#60a5fa', '#a78bfa', '#fbbf24', '#f87171', '#22d3ee'];

function Analytics() {
  const dispatch = useDispatch();
  const [range, setRange] = useState('30');
  const { analyticsError, analyticsStatus, engagement, interactionTypes, trends, weeklyComparison } = useSelector((state) => state.dashboard);

  const refresh = useCallback((force = true) => {
    dispatch(loadAnalytics({ force }));
  }, [dispatch]);

  useEffect(() => {
    dispatch(resetDashboardCache());
    refresh(true);
    const interval = setInterval(() => refresh(true), 30000);
    return () => clearInterval(interval);
  }, [dispatch, refresh]);

  const filteredTrends = useMemo(() => {
    const days = Number(range);
    return (trends || []).slice(-days);
  }, [range, trends]);

  const maxTrend = useMemo(() => Math.max(...filteredTrends.map((item) => item.count), 1), [filteredTrends]);
  const maxEngagement = useMemo(() => Math.max(...(engagement || []).map((item) => item.engagement_score), 1), [engagement]);
  const totalTypes = useMemo(() => (interactionTypes || []).reduce((sum, item) => sum + item.count, 0), [interactionTypes]);

  const pieStyle = useMemo(() => {
    if (!totalTypes) return { background: 'rgba(255,255,255,0.08)' };
    let cursor = 0;
    const segments = interactionTypes.map((item, index) => {
      const percent = (item.count / totalTypes) * 100;
      const start = cursor;
      cursor += percent;
      return `${colors[index % colors.length]} ${start}% ${cursor}%`;
    });
    return { background: `conic-gradient(${segments.join(', ')})` };
  }, [interactionTypes, totalTypes]);

  const exportCsv = useCallback(() => {
    const rows = [
      ['metric', 'label', 'value'],
      ...filteredTrends.map((item) => ['trend', item.date, item.count]),
      ...(engagement || []).map((item) => ['engagement', item.name, item.engagement_score]),
      ...(interactionTypes || []).map((item) => ['interaction_type', item.type, item.count]),
      ['weekly', 'this_week', weeklyComparison.this_week || 0],
      ['weekly', 'last_week', weeklyComparison.last_week || 0],
      ['weekly', 'change_percent', weeklyComparison.change_percent || 0]
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `crm-analytics-${range}d.csv`;
    link.click();
    URL.revokeObjectURL(url);
    dispatch(addToast({ type: 'success', message: 'Analytics CSV exported.' }));
  }, [dispatch, engagement, filteredTrends, interactionTypes, range, weeklyComparison]);

  const noExistingData = filteredTrends.length === 0
    && (engagement || []).length === 0
    && (interactionTypes || []).length === 0;
  const hasNoData = analyticsStatus === 'succeeded' && noExistingData;

  return (
    <div className="page analytics-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Decision support</span>
          <h1>Analytics</h1>
        </div>
        <div className="toolbar">
          <label htmlFor="range-select">
            Time range
            <select id="range-select" value={range} onChange={(event) => setRange(event.target.value)}>
              <option value="7">7d</option>
              <option value="30">30d</option>
              <option value="90">90d</option>
            </select>
          </label>
          <button className="btn btn-primary" onClick={exportCsv} type="button">Export CSV</button>
        </div>
      </header>

      {analyticsStatus === 'failed' && <ErrorBanner message={analyticsError} onRetry={() => refresh(true)} />}

      {analyticsStatus === 'loading' && noExistingData ? (
        <div className="charts-grid"><Skeleton variant="card" count={4} /></div>
      ) : hasNoData ? (
        <EmptyState title="No analytics data yet" description="Start logging interactions to populate charts." />
      ) : (
        <div className="charts-grid">
          <section className="panel">
            <div className="section-heading"><h2>Interaction Trends</h2><span>{range}d</span></div>
            <div className="trend-chart">
              {filteredTrends.map((item) => (
                <span
                  data-tooltip={`${item.date}: ${item.count}`}
                  key={item.date}
                  style={{ height: `${Math.max(8, (item.count / maxTrend) * 100)}%` }}
                />
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="section-heading"><h2>Top HCPs by Engagement</h2><span>{(engagement || []).length}</span></div>
            <div className="horizontal-bars">
              {(engagement || []).slice(0, 8).map((hcp) => (
                <div className="hbar-row" key={hcp.hcp_id}>
                  <span>{hcp.name}</span>
                  <div><span style={{ width: `${(hcp.engagement_score / maxEngagement) * 100}%` }} /></div>
                  <strong>{hcp.engagement_score}%</strong>
                </div>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="section-heading"><h2>Interaction Types</h2><span>{totalTypes} total</span></div>
            <div className="pie-layout">
              <div className="pie-chart" style={pieStyle} aria-label="Interaction type distribution" />
              <div className="legend">
                {(interactionTypes || []).map((item, index) => (
                  <span key={item.type}><i style={{ background: colors[index % colors.length] }} />{item.type}: {item.count}</span>
                ))}
              </div>
            </div>
          </section>

          <section className="panel weekly-card">
            <div className="section-heading"><h2>Weekly Comparison</h2><span>{weeklyComparison.change_percent || 0}%</span></div>
            <div className="weekly-numbers">
              <article><small>This week</small><strong>{weeklyComparison.this_week || 0}</strong></article>
              <article><small>Last week</small><strong>{weeklyComparison.last_week || 0}</strong></article>
            </div>
            <p className={(weeklyComparison.change_percent || 0) >= 0 ? 'change-up' : 'change-down'}>
              {(weeklyComparison.change_percent || 0) >= 0 ? '^' : 'v'} {Math.abs(weeklyComparison.change_percent || 0)}% versus prior week
            </p>
          </section>
        </div>
      )}
    </div>
  );
}

export default React.memo(Analytics);
