import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import ConfidenceIndicator from '../components/ConfidenceIndicator.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import Skeleton from '../components/Skeleton.jsx';
import { loadEngagement } from '../redux/slices/dashboardSlice.js';
import { loadInsights, loadInsightsSummary } from '../redux/slices/insightsSlice.js';
import { addToast } from '../redux/slices/uiSlice.js';

const contentText = (content) => {
  if (!content) return 'No insight detail available.';
  if (typeof content === 'string') return content;
  return content.text || content.summary || content.recommendation || content.insight || content.strategy || JSON.stringify(content);
};

function AIInsights() {
  const dispatch = useDispatch();
  const [expanded, setExpanded] = useState({});
  const { engagement } = useSelector((state) => state.dashboard);
  const { error, items, status, summary, summaryError, summaryStatus } = useSelector((state) => state.insights);

  useEffect(() => {
    dispatch(loadInsights({ limit: 20, offset: 0 }));
    dispatch(loadInsightsSummary());
    dispatch(loadEngagement());
  }, [dispatch]);

  const retry = useCallback(() => {
    dispatch(loadInsights({ limit: 20, offset: 0, force: true }));
    dispatch(loadInsightsSummary({ force: true }));
    dispatch(loadEngagement({ force: true }));
  }, [dispatch]);

  const toggleWhy = useCallback((id) => {
    setExpanded((current) => ({ ...current, [id]: !current[id] }));
  }, []);

  const handleAction = useCallback((label) => {
    dispatch(addToast({ type: 'info', message: `${label} action queued.` }));
  }, [dispatch]);

  const summaryCards = useMemo(() => [
    { label: 'Total insights', value: summary.total_insights || 0, icon: 'AI' },
    { label: 'Recommendations', value: summary.by_type?.recommendation || 0, icon: 'RE' },
    { label: 'Patterns', value: (summary.by_type?.pattern || 0) + (summary.by_type?.insight || 0), icon: 'PT' }
  ], [summary]);

  const riskAlerts = useMemo(() => (
    (engagement || []).filter((hcp) => hcp.risk_level === 'high').slice(0, 5)
  ), [engagement]);

  const loading = status === 'loading' && items.length === 0;

  return (
    <div className="page insights-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Explainable intelligence</span>
          <h1>AI Insights</h1>
        </div>
        <button className="btn btn-secondary" onClick={retry} type="button">Refresh</button>
      </header>

      {(status === 'failed' || summaryStatus === 'failed') && (
        <ErrorBanner message={error || summaryError} onRetry={retry} />
      )}

      <div className="stats-grid">
        {summaryStatus === 'loading' && !summary.total_insights ? (
          <Skeleton variant="card" count={3} />
        ) : summaryCards.map((card) => (
          <section className="stat-card" key={card.label}>
            <div className="stat-card-top"><span className="stat-icon">{card.icon}</span><span>{card.label}</span></div>
            <strong>{card.value}</strong>
          </section>
        ))}
      </div>

      <section className="panel">
        <div className="section-heading"><h2>Insight Cards</h2><span>{items.length}</span></div>
        {loading ? (
          <div className="insight-card-grid"><Skeleton variant="card" count={4} /></div>
        ) : items.length === 0 ? (
          <EmptyState title="No AI insights generated yet" description="Log interactions to generate recommendations and patterns." />
        ) : (
          <div className="insight-card-grid">
            {items.map((insight) => {
              const insightType = insight.insight_type || 'insight';
              const confidence = insight.confidence_score || insight.insight_content?.confidence || 0.72;
              const actionLabel = insightType === 'recommendation' ? 'Schedule Visit' : 'Review';
              return (
                <article className="insight-card" key={insight.id}>
                  <div className="section-heading">
                    <span className={`badge badge-${insightType}`}>{insightType}</span>
                    <small>{new Date(insight.generated_at).toLocaleDateString()}</small>
                  </div>
                  <p>{contentText(insight.insight_content)}</p>
                  <ConfidenceIndicator value={confidence} />
                  <Link to={`/hcps/${insight.hcp_id}`}>{insight.hcp_name || `HCP #${insight.hcp_id}`}</Link>
                  <button className="text-button" onClick={() => toggleWhy(insight.id)} type="button">
                    Why this insight?
                  </button>
                  {expanded[insight.id] && (
                    <pre className="insight-json">{JSON.stringify(insight.insight_content || {}, null, 2)}</pre>
                  )}
                  <div className="button-row">
                    <button className="btn btn-primary" onClick={() => handleAction(actionLabel)} type="button">{actionLabel}</button>
                    <button className="btn btn-secondary" onClick={() => handleAction('Dismiss')} type="button">Dismiss</button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="section-heading"><h2>Risk Alerts</h2><span>{riskAlerts.length}</span></div>
        {riskAlerts.length === 0 ? (
          <EmptyState title="No high-risk HCPs" description="Engagement risk is currently under control." />
        ) : (
          <div className="alert-list">
            {riskAlerts.map((hcp) => (
              <article className="alert-card alert-danger" key={hcp.hcp_id}>
                <span className="alert-icon" aria-hidden="true">!</span>
                <div>
                  <strong>{hcp.name}</strong>
                  <p>{hcp.specialty || 'Specialty not set'} needs follow-up. Last interaction: {hcp.last_interaction ? new Date(hcp.last_interaction).toLocaleDateString() : 'never'}.</p>
                </div>
                <Link className="btn btn-small" to={`/hcps/${hcp.hcp_id}`}>Review</Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default React.memo(AIInsights);
