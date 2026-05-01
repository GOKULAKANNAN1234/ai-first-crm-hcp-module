import React, { useCallback, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import EmptyState from '../components/EmptyState.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import Skeleton from '../components/Skeleton.jsx';
import StatsCard from '../components/StatsCard.jsx';
import { loadDashboard } from '../redux/slices/dashboardSlice.js';
import { loadInteractions } from '../redux/slices/interactionSlice.js';

const formatDate = (value) => {
  if (!value) return 'No date';
  return new Date(value).toLocaleDateString();
};

function Dashboard() {
  const dispatch = useDispatch();
  const { stats, topHcps, alerts, trends, status, error } = useSelector((state) => state.dashboard);
  const interactions = useSelector((state) => state.interactions.items);
  const interactionStatus = useSelector((state) => state.interactions.status);

  const refresh = useCallback((force = false) => {
    dispatch(loadDashboard({ force }));
    dispatch(loadInteractions({ limit: 5, force }));
  }, [dispatch]);

  useEffect(() => {
    refresh(false);
    const interval = setInterval(() => refresh(true), 30000);
    return () => clearInterval(interval);
  }, [refresh]);

  const trendCounts = useMemo(() => (trends || []).map((item) => item.count), [trends]);
  const maxTrend = useMemo(() => Math.max(...trendCounts, 1), [trendCounts]);

  const kpis = useMemo(() => [
    {
      icon: 'HC',
      label: 'Total HCPs',
      value: stats.total_hcps ?? 0,
      change: 8,
      sparkline: [3, 4, 6, 5, 7, 8]
    },
    {
      icon: 'IN',
      label: 'Interactions',
      value: stats.total_interactions ?? 0,
      change: 12,
      sparkline: trendCounts.slice(-6)
    },
    {
      icon: 'WK',
      label: 'This week',
      value: stats.interactions_this_week ?? 0,
      change: (stats.interactions_this_week ?? 0) > 0 ? 6 : 0,
      sparkline: [2, 3, 2, 5, 4, 6]
    },
    {
      icon: 'CF',
      label: 'Avg confidence',
      value: `${Math.round((stats.average_confidence || 0) * 100)}%`,
      change: Math.round((stats.average_confidence || 0.01) * 10),
      sparkline: [4, 5, 5, 6, 7, 7]
    }
  ], [stats.average_confidence, stats.interactions_this_week, stats.total_hcps, stats.total_interactions, trendCounts]);

  const alertItems = useMemo(() => {
    const missed = (alerts.missed_followups || []).slice(0, 4).map((item) => ({
      id: `missed-${item.interaction_id}`,
      tone: 'danger',
      icon: '!',
      title: 'Missed follow-up',
      description: `HCP #${item.hcp_id}: ${(item.next_steps || []).join(', ') || 'Follow-up pending'}`
    }));
    const inactive = (alerts.inactive_hcps || []).slice(0, 4).map((hcp) => ({
      id: `inactive-${hcp.hcp_id}`,
      tone: 'warning',
      icon: '*',
      title: 'Engagement risk',
      description: `${hcp.name} has no recent interaction.`
    }));
    return [...missed, ...inactive];
  }, [alerts]);

  const recommendations = useMemo(() => (
    (topHcps || []).slice(0, 3).map((hcp, index) => ({
      id: hcp.hcp_id,
      title: `Visit ${hcp.name} within ${index + 3} days`,
      confidence: Math.max(68, 92 - index * 9),
      reason: `${hcp.specialty || 'General'} relationship has ${hcp.interaction_count || 0} logged interactions.`
    }))
  ), [topHcps]);

  const hasNoData = status === 'succeeded' && !stats.total_interactions && (trends || []).length === 0;
  const loading = status === 'loading' && !stats.total_hcps;

  return (
    <div className="page dashboard-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Command center</span>
          <h1>Dashboard</h1>
        </div>
        <button className="btn btn-secondary" onClick={() => refresh(true)} type="button">Refresh</button>
      </header>

      {status === 'failed' && <ErrorBanner message={error} onRetry={() => refresh(true)} />}

      {loading ? (
        <div className="stats-grid"><Skeleton variant="card" count={4} /></div>
      ) : (
        <div className="stats-grid">
          {kpis.map((kpi) => <StatsCard key={kpi.label} {...kpi} />)}
        </div>
      )}

      {hasNoData ? (
        <EmptyState
          title="No dashboard data yet"
          description="Start logging interactions to unlock trends, alerts, and recommendations."
        />
      ) : (
        <>
          <section className="panel">
            <div className="section-heading">
              <h2>30-Day Trend</h2>
              <span>{(trends || []).length} days</span>
            </div>
            {status === 'loading' ? (
              <Skeleton variant="card" />
            ) : (trends || []).length === 0 ? (
              <EmptyState title="No trend data yet" />
            ) : (
              <div className="trend-chart" aria-label="Daily interaction trend">
                {trends.map((item) => (
                  <span
                    data-tooltip={`${item.date}: ${item.count}`}
                    key={item.date}
                    style={{ height: `${Math.max(8, (item.count / maxTrend) * 100)}%` }}
                  />
                ))}
              </div>
            )}
          </section>

          <div className="two-column dashboard-split">
            <section className="panel">
              <div className="section-heading"><h2>Alerts</h2><span>{alertItems.length}</span></div>
              {alertItems.length === 0 ? (
                <EmptyState title="No active alerts" description="Engagement looks healthy right now." />
              ) : (
                <div className="alert-list">
                  {alertItems.map((alert) => (
                    <article className={`alert-card alert-${alert.tone}`} key={alert.id}>
                      <span className="alert-icon" aria-hidden="true">{alert.icon}</span>
                      <div>
                        <strong>{alert.title}</strong>
                        <p>{alert.description}</p>
                      </div>
                      <button className="btn btn-small" type="button">Take Action</button>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="panel ai-recommendations">
              <div className="section-heading"><h2>AI Recommendations</h2><span>Next Best Action</span></div>
              {recommendations.length === 0 ? (
                <EmptyState title="No recommendations yet" />
              ) : (
                <div className="recommendation-stack">
                  {recommendations.map((item) => (
                    <article className="recommendation-card" key={item.id}>
                      <div>
                        <strong>{item.title}</strong>
                        <p>{item.reason}</p>
                      </div>
                      <span className="confidence-badge">{item.confidence}%</span>
                      <button className="btn btn-primary" type="button">Schedule</button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="panel">
            <div className="section-heading"><h2>Recent Activity</h2><span>Last 5</span></div>
            {interactionStatus === 'loading' ? (
              <Skeleton variant="line" count={5} />
            ) : interactions.length === 0 ? (
              <EmptyState title="No recent activity" />
            ) : (
              <div className="timeline">
                {interactions.slice(0, 5).map((item) => (
                  <article key={item.id} className="timeline-entry">
                    <span>{formatDate(item.interaction_date)}</span>
                    <strong>{item.interaction_type || 'interaction'} with HCP #{item.hcp_id}</strong>
                    <p>{item.notes || (item.key_outcomes || []).join(', ') || 'No notes captured.'}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default React.memo(Dashboard);
