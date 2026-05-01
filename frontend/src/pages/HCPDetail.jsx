import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import AuditTrail from '../components/AuditTrail.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import Skeleton from '../components/Skeleton.jsx';
import { loadHcp } from '../redux/slices/hcpSlice.js';
import { loadInteractionHistory, loadInteractions } from '../redux/slices/interactionSlice.js';

const formatDate = (value) => {
  if (!value) return 'Never';
  return new Date(value).toLocaleDateString();
};

const initials = (name = 'HCP') => name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();

function HCPDetail() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const [activeTab, setActiveTab] = useState('timeline');
  const { selected: hcp, selectedStatus, error } = useSelector((state) => state.hcps);
  const { items: allInteractions, historyByInteraction, status: interactionStatus } = useSelector((state) => state.interactions);

  useEffect(() => {
    dispatch(loadHcp(id));
    dispatch(loadInteractions({ limit: 100 }));
  }, [dispatch, id]);

  const interactions = useMemo(() => (
    (allInteractions || [])
      .filter((item) => String(item.hcp_id) === String(id))
      .sort((a, b) => new Date(b.interaction_date) - new Date(a.interaction_date))
  ), [allInteractions, id]);

  const latest = interactions[0];

  useEffect(() => {
    if (latest?.id) {
      dispatch(loadInteractionHistory(latest.id));
    }
  }, [dispatch, latest?.id]);

  const stats = useMemo(() => {
    const lastContact = latest?.interaction_date;
    const score = Math.min(100, interactions.length * 15 + (lastContact ? 20 : 0));
    const preferred = interactions.find((item) => item.interaction_type)?.interaction_type || 'meeting';
    return { total: interactions.length, lastContact, score, preferred };
  }, [interactions, latest]);

  const recommendations = useMemo(() => {
    const nextSteps = interactions.flatMap((item) => item.next_steps || []).slice(0, 4);
    if (nextSteps.length) return nextSteps;
    return ['Confirm next discussion topic', 'Schedule a concise follow-up', 'Review recent engagement history'];
  }, [interactions]);

  const selectTab = useCallback((tab) => setActiveTab(tab), []);
  const retry = useCallback(() => {
    dispatch(loadHcp(id));
    dispatch(loadInteractions({ limit: 100, force: true }));
  }, [dispatch, id]);

  const loading = selectedStatus === 'loading' || !hcp || String(hcp.id) !== String(id);

  if (loading) {
    return (
      <div className="page">
        <Skeleton variant="card" count={3} />
      </div>
    );
  }

  return (
    <div className="page hcp-detail-page">
      <header className="profile-hero">
        <div className="avatar xlarge" aria-hidden="true">{initials(hcp.name)}</div>
        <div>
          <span className="eyebrow">HCP profile</span>
          <h1>{hcp.name}</h1>
          <span className="badge">{hcp.specialty || 'Specialty not set'}</span>
        </div>
        <div className="profile-kpis">
          <article><small>Total interactions</small><strong>{stats.total}</strong></article>
          <article><small>Last contact</small><strong>{formatDate(stats.lastContact)}</strong></article>
          <article><small>Engagement</small><strong>{stats.score}%</strong></article>
        </div>
      </header>

      {selectedStatus === 'failed' && <ErrorBanner message={error} onRetry={retry} />}

      <section className="panel profile-grid">
        <div><small>Email</small><strong>{hcp.email}</strong></div>
        <div><small>Phone</small><strong>{hcp.phone || 'Not set'}</strong></div>
        <div><small>Organization</small><strong>{hcp.organization || 'Not set'}</strong></div>
        <div><small>Territory</small><strong>{hcp.territory || 'Not set'}</strong></div>
      </section>

      <section className="panel tabs-panel">
        <div className="tab-list" role="tablist" aria-label="HCP profile sections">
          {[
            ['timeline', 'Timeline'],
            ['insights', 'AI Insights'],
            ['recommendations', 'Recommendations']
          ].map(([key, label]) => (
            <button
              aria-controls={`${key}-panel`}
              aria-selected={activeTab === key}
              className={activeTab === key ? 'active' : ''}
              id={`${key}-tab`}
              key={key}
              onClick={() => selectTab(key)}
              role="tab"
              type="button"
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'timeline' && (
          <div aria-labelledby="timeline-tab" className="tab-panel active" id="timeline-panel" role="tabpanel">
            <h2>Interaction Timeline</h2>
            {interactionStatus === 'loading' ? (
              <Skeleton variant="line" count={5} />
            ) : interactions.length === 0 ? (
              <EmptyState title="No interactions for this HCP" />
            ) : (
              <div className="timeline">
                {interactions.map((item) => (
                  <article key={item.id} className="timeline-entry">
                    <span className="timeline-dot" aria-hidden="true">{(item.interaction_type || 'i').slice(0, 1).toUpperCase()}</span>
                    <span>{formatDate(item.interaction_date)}</span>
                    <strong>{item.interaction_type || 'interaction'}</strong>
                    <p>{item.notes || (item.key_outcomes || []).join(', ') || 'No summary recorded.'}</p>
                    <span className={`sentiment-dot ${item.confidence_score >= 0.7 ? 'good' : item.confidence_score >= 0.4 ? 'warn' : 'bad'}`} aria-hidden="true" />
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'insights' && (
          <div aria-labelledby="insights-tab" className="tab-panel active" id="insights-panel" role="tabpanel">
            <h2>Relationship Health</h2>
            <div className="insight-layout">
              <div className="gauge-card">
                <div
                  aria-valuemax="100"
                  aria-valuemin="0"
                  aria-valuenow={stats.score}
                  className="circular-gauge"
                  role="progressbar"
                  style={{ '--score': `${stats.score}%` }}
                >
                  <strong>{stats.score}%</strong>
                  <span>health</span>
                </div>
              </div>
              <div className="insight-facts">
                <article><small>Preferred contact</small><strong>{stats.preferred}</strong></article>
                <article><small>Risk flags</small><strong>{stats.score < 45 ? 'Follow-up overdue' : 'No major risk'}</strong></article>
                <article><small>Opportunity</small><strong>{recommendations[0]}</strong></article>
              </div>
            </div>
            <div className="section-heading"><h2>History</h2><span>Latest interaction</span></div>
            <AuditTrail records={(historyByInteraction[latest?.id] || []).slice(0, 3)} />
          </div>
        )}

        {activeTab === 'recommendations' && (
          <div aria-labelledby="recommendations-tab" className="tab-panel active" id="recommendations-panel" role="tabpanel">
            <h2>Recommended Follow-ups</h2>
            <div className="recommendation-stack">
              {recommendations.map((item, index) => (
                <article className="recommendation-card" key={`${item}-${index}`}>
                  <div>
                    <strong>{item}</strong>
                    <p>Derived from recent outcomes and next steps for this HCP.</p>
                  </div>
                  <span className="badge">{index === 0 ? 'High' : 'Medium'}</span>
                  <button className="btn btn-primary" type="button">Review</button>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default React.memo(HCPDetail);
