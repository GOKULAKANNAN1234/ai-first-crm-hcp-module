import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import AuditTrail from '../components/AuditTrail.jsx';
import ConfidenceIndicator from '../components/ConfidenceIndicator.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import Skeleton from '../components/Skeleton.jsx';
import { loadHcps } from '../redux/slices/hcpSlice.js';
import {
  deleteInteraction,
  loadInteractionHistory,
  loadInteractions
} from '../redux/slices/interactionSlice.js';
import { addToast } from '../redux/slices/uiSlice.js';

const pageSize = 10;

const formatDate = (value) => {
  if (!value) return 'No date';
  return new Date(value).toLocaleDateString();
};

function InteractionHistory() {
  const dispatch = useDispatch();
  const { items, total, status, error, historyByInteraction, deleteStatus } = useSelector((state) => state.interactions);
  const hcps = useSelector((state) => state.hcps.items);
  const [filters, setFilters] = useState({ type: '', start: '', end: '', confidence: 0 });
  const [sortConfig, setSortConfig] = useState({ key: 'interaction_date', direction: 'desc' });
  const [page, setPage] = useState(0);
  const [expandedId, setExpandedId] = useState(null);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);

  useEffect(() => {
    dispatch(loadInteractions({ limit: 100 }));
    dispatch(loadHcps({ limit: 100 }));
  }, [dispatch]);

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setExpandedId(null);
        setPendingDeleteId(null);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

  const hcpById = useMemo(() => (
    new Map((hcps || []).map((hcp) => [String(hcp.id), hcp.name]))
  ), [hcps]);

  const handleFilter = useCallback((key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(0);
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({ type: '', start: '', end: '', confidence: 0 });
    setPage(0);
  }, []);

  const sortBy = useCallback((key) => {
    setSortConfig((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  }, []);

  const toggleExpanded = useCallback((id) => {
    setExpandedId((current) => {
      const next = current === id ? null : id;
      if (next) dispatch(loadInteractionHistory(next));
      return next;
    });
  }, [dispatch]);

  const retry = useCallback(() => {
    dispatch(loadInteractions({ limit: 100, force: true }));
  }, [dispatch]);

  const confirmDelete = useCallback(async (id) => {
    if (deleteStatus === 'loading') return;
    try {
      await dispatch(deleteInteraction(id)).unwrap();
      dispatch(addToast({ type: 'success', message: 'Interaction deleted.' }));
      setPendingDeleteId(null);
      setExpandedId(null);
    } catch (deleteError) {
      dispatch(addToast({ type: 'error', message: deleteError.message || 'Delete failed.' }));
    }
  }, [deleteStatus, dispatch]);

  const filtered = useMemo(() => {
    return (items || []).filter((item) => {
      const confidence = Math.round((item.confidence_score || 0) * 100);
      const itemDate = item.interaction_date ? new Date(item.interaction_date) : null;
      const matchesType = !filters.type || item.interaction_type === filters.type;
      const matchesStart = !filters.start || (itemDate && itemDate >= new Date(filters.start));
      const matchesEnd = !filters.end || (itemDate && itemDate <= new Date(`${filters.end}T23:59:59`));
      const matchesConfidence = confidence >= Number(filters.confidence || 0);
      return matchesType && matchesStart && matchesEnd && matchesConfidence;
    });
  }, [filters, items]);

  const sorted = useMemo(() => {
    const next = [...filtered];
    next.sort((a, b) => {
      const aValue = a[sortConfig.key] ?? '';
      const bValue = b[sortConfig.key] ?? '';
      if (sortConfig.key === 'interaction_date') {
        return sortConfig.direction === 'asc'
          ? new Date(aValue) - new Date(bValue)
          : new Date(bValue) - new Date(aValue);
      }
      return sortConfig.direction === 'asc'
        ? String(aValue).localeCompare(String(bValue))
        : String(bValue).localeCompare(String(aValue));
    });
    return next;
  }, [filtered, sortConfig]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const pageItems = useMemo(() => (
    sorted.slice(page * pageSize, page * pageSize + pageSize)
  ), [page, sorted]);

  const typeOptions = useMemo(() => (
    Array.from(new Set((items || []).map((item) => item.interaction_type).filter(Boolean)))
  ), [items]);

  const loading = status === 'loading' && items.length === 0;

  return (
    <div className="page history-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Audit-ready activity</span>
          <h1>Interaction History</h1>
        </div>
        <button className="btn btn-secondary" onClick={retry} type="button">Refresh</button>
      </header>

      {status === 'failed' && <ErrorBanner message={error} onRetry={retry} />}

      <section className="panel filter-bar" aria-label="Interaction filters">
        <label htmlFor="type-filter">
          Type
          <select id="type-filter" value={filters.type} onChange={(event) => handleFilter('type', event.target.value)}>
            <option value="">All types</option>
            {typeOptions.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
        <label htmlFor="start-filter">
          Start date
          <input id="start-filter" type="date" value={filters.start} onChange={(event) => handleFilter('start', event.target.value)} />
        </label>
        <label htmlFor="end-filter">
          End date
          <input id="end-filter" type="date" value={filters.end} onChange={(event) => handleFilter('end', event.target.value)} />
        </label>
        <label htmlFor="confidence-filter">
          Min confidence: {filters.confidence}%
          <input
            id="confidence-filter"
            max="100"
            min="0"
            onChange={(event) => handleFilter('confidence', event.target.value)}
            type="range"
            value={filters.confidence}
          />
        </label>
        <button className="btn btn-secondary" onClick={clearFilters} type="button">Clear Filters</button>
      </section>

      <section className="panel">
        {loading ? (
          <Skeleton variant="line" count={8} />
        ) : sorted.length === 0 ? (
          <EmptyState
            action={<button className="btn btn-primary" onClick={clearFilters} type="button">Clear Filters</button>}
            title="No interactions match your filters"
          />
        ) : (
          <>
            <div className="table-wrap history-table">
              <table>
                <thead>
                  <tr>
                    <th scope="col"><button className="table-sort" onClick={() => sortBy('interaction_date')} type="button">Date</button></th>
                    <th scope="col">HCP</th>
                    <th scope="col"><button className="table-sort" onClick={() => sortBy('interaction_type')} type="button">Type</button></th>
                    <th scope="col">Topics</th>
                    <th scope="col">Confidence</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((item) => {
                    const isExpanded = expandedId === item.id;
                    return (
                      <React.Fragment key={item.id}>
                        <tr className={isExpanded ? 'selected-row' : ''} onClick={() => toggleExpanded(item.id)}>
                          <td>{formatDate(item.interaction_date)}</td>
                          <td>{hcpById.get(String(item.hcp_id)) || `#${item.hcp_id}`}</td>
                          <td><span className="badge">{item.interaction_type}</span></td>
                          <td>{(item.topics_discussed || []).join(', ') || 'No topics'}</td>
                          <td><ConfidenceIndicator value={item.confidence_score || 0} label="AI" /></td>
                          <td>
                            <div className="row-actions">
                              <button
                                className="btn btn-small"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  toggleExpanded(item.id);
                                }}
                                type="button"
                              >
                                Changes
                              </button>
                              {pendingDeleteId === item.id ? (
                                <span className="confirm-inline" onClick={(event) => event.stopPropagation()}>
                                  Are you sure?
                                  <button className="btn btn-small" disabled={deleteStatus === 'loading'} onClick={() => confirmDelete(item.id)} type="button">Yes</button>
                                  <button className="btn btn-small" onClick={() => setPendingDeleteId(null)} type="button">Cancel</button>
                                </span>
                              ) : (
                                <button
                                  className="btn btn-small btn-danger"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    setPendingDeleteId(item.id);
                                  }}
                                  type="button"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="expandable-row">
                            <td colSpan="6">
                              <div className="expanded-detail">
                                <div>
                                  <h2>Full Details</h2>
                                  <p>{item.notes || 'No notes recorded.'}</p>
                                  <dl className="meta-grid">
                                    <div><dt>Outcomes</dt><dd>{(item.key_outcomes || []).join(', ') || 'None'}</dd></div>
                                    <div><dt>Next steps</dt><dd>{(item.next_steps || []).join(', ') || 'None'}</dd></div>
                                    <div><dt>Duration</dt><dd>{item.duration_minutes || 0} min</dd></div>
                                    <div><dt>Source</dt><dd>{item.source || 'form'}</dd></div>
                                  </dl>
                                </div>
                                <div>
                                  <h2>Changes</h2>
                                  <AuditTrail records={historyByInteraction[item.id] || []} />
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <button className="btn btn-secondary" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))} type="button">Previous</button>
              <span>Page {page + 1} of {pages} ({total} total)</span>
              <button className="btn btn-secondary" disabled={page + 1 >= pages} onClick={() => setPage((value) => Math.min(pages - 1, value + 1))} type="button">Next</button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export default React.memo(InteractionHistory);
