import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import EmptyState from '../components/EmptyState.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import Skeleton from '../components/Skeleton.jsx';
import { loadHcps, setSearch } from '../redux/slices/hcpSlice.js';

const engagementFor = (hcp) => Math.min(100, 28 + ((hcp.id || 1) * 17) % 72);

function EngagementIndicator({ value }) {
  const tone = value > 70 ? 'good' : value > 40 ? 'warn' : 'bad';
  return (
    <div className={`engagement engagement-${tone}`}>
      <span style={{ width: `${value}%` }} />
      <small>{value}%</small>
    </div>
  );
}

function HCPList() {
  const dispatch = useDispatch();
  const { items, search, total, status, error } = useSelector((state) => state.hcps);
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [view, setView] = useState('table');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    dispatch(loadHcps({ name: debouncedSearch, limit: 100 }));
  }, [debouncedSearch, dispatch]);

  const retry = useCallback(() => {
    dispatch(loadHcps({ name: debouncedSearch, limit: 100, force: true }));
  }, [debouncedSearch, dispatch]);

  const handleSearch = useCallback((event) => {
    dispatch(setSearch(event.target.value));
  }, [dispatch]);

  const filteredHCPs = useMemo(() => {
    const term = debouncedSearch.toLowerCase();
    return (items || []).filter((hcp) => {
      const text = `${hcp.name || ''} ${hcp.specialty || ''} ${hcp.organization || ''}`.toLowerCase();
      return text.includes(term);
    });
  }, [debouncedSearch, items]);

  const loading = status === 'loading' && items.length === 0;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Accounts</span>
          <h1>HCP List</h1>
        </div>
        <div className="toolbar">
          <label className="search-field" htmlFor="hcp-search">
            <span className="sr-only">Search HCPs</span>
            <input
              aria-label="Search HCPs"
              className="search"
              id="hcp-search"
              onChange={handleSearch}
              placeholder="Search HCPs"
              value={search}
            />
          </label>
          <div className="segmented compact" role="group" aria-label="View mode">
            <button
              aria-label="Table view"
              className={view === 'table' ? 'active' : ''}
              onClick={() => setView('table')}
              type="button"
            >
              Table
            </button>
            <button
              aria-label="Grid view"
              className={view === 'grid' ? 'active' : ''}
              onClick={() => setView('grid')}
              type="button"
            >
              Grid
            </button>
          </div>
        </div>
      </header>

      {status === 'failed' && <ErrorBanner message={error} onRetry={retry} />}

      <section className="panel">
        {loading ? (
          <Skeleton variant="line" count={8} />
        ) : filteredHCPs.length === 0 ? (
          <EmptyState title="No HCPs found" description="Adjust your search or create a new HCP in the backend seed data." />
        ) : view === 'table' ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Specialty</th>
                  <th scope="col">Organization</th>
                  <th scope="col">Territory</th>
                  <th scope="col">Engagement</th>
                </tr>
              </thead>
              <tbody>
                {filteredHCPs.map((hcp) => {
                  const engagement = engagementFor(hcp);
                  return (
                    <tr key={hcp.id}>
                      <td><Link to={`/hcps/${hcp.id}`}>{hcp.name}</Link></td>
                      <td>{hcp.specialty || 'Not set'}</td>
                      <td>{hcp.organization || 'Not set'}</td>
                      <td>{hcp.territory || 'Not set'}</td>
                      <td><EngagementIndicator value={engagement} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="hcp-grid">
            {filteredHCPs.map((hcp) => {
              const engagement = engagementFor(hcp);
              return (
                <article className="hcp-card" key={hcp.id}>
                  <div className="avatar large" aria-hidden="true">{(hcp.name || 'H').slice(0, 1)}</div>
                  <div>
                    <h2><Link to={`/hcps/${hcp.id}`}>{hcp.name}</Link></h2>
                    <p>{hcp.specialty || 'Specialty not set'}</p>
                  </div>
                  <dl className="meta-grid">
                    <div><dt>Organization</dt><dd>{hcp.organization || 'Not set'}</dd></div>
                    <div><dt>Territory</dt><dd>{hcp.territory || 'Not set'}</dd></div>
                  </dl>
                  <EngagementIndicator value={engagement} />
                </article>
              );
            })}
          </div>
        )}
        <p className="muted">{total} HCPs</p>
      </section>
    </div>
  );
}

export default React.memo(HCPList);
