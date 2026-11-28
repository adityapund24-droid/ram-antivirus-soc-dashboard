import React, { useState, useCallback } from 'react';
import { useApi } from '../hooks/useApi';
import { api } from '../api';
import TopBar from '../components/TopBar';
import { SeverityBadge, ErrorState, SkeletonRows } from '../components/ui';
import '../components/ui.css';
import '../components/TopBar.css';
import { formatTimestamp } from '../utils';
import { Search } from 'lucide-react';

export default function ThreatHunting() {
  const [query, setQuery] = useState({ agent: '', severity: 'all', keyword: '', limit: 100, range: 'all' });
  const [submitted, setSubmitted] = useState(false);

  const fetchAlerts = useCallback(() => {
    if (!submitted) return Promise.resolve({ alerts: [], total: 0 });
    return api.alerts({
      limit: query.limit,
      severity: query.severity === 'all' ? undefined : query.severity,
      agent_id: query.agent || undefined,
      range: query.range,
      q: query.keyword || undefined,
    });
  }, [submitted, query]);

  const { data, loading, error, refresh } = useApi(fetchAlerts, [submitted, query]);

  const allResults = data?.alerts || [];
  const filtered = allResults;

  const handleSearch = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (submitted) refresh();
  };

  return (
    <div className="page fade-in">
      <TopBar title="Threat Hunting" subtitle="Search and investigate security events" />
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

        {/* Search form */}
        <div className="card">
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Hunt Query
          </div>
          <form onSubmit={handleSearch} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Keyword</label>
              <input
                className="input"
                placeholder="rule description, log content…"
                value={query.keyword}
                onChange={e => setQuery(q => ({ ...q, keyword: e.target.value }))}
                style={{ width: 260 }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Severity</label>
              <select className="select" value={query.severity} onChange={e => setQuery(q => ({ ...q, severity: e.target.value }))}>
                {['all','critical','high','medium','low'].map(s => (
                  <option key={s} value={s} style={{ textTransform: 'capitalize' }}>{s}</option>
                ))}
              </select>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Agent ID</label>
              <input
                className="input"
                placeholder="e.g. 001"
                value={query.agent}
                onChange={e => setQuery(q => ({ ...q, agent: e.target.value }))}
                style={{ width: 100 }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Time Range</label>
              <select className="select" value={query.range} onChange={e => setQuery(q => ({ ...q, range: e.target.value }))}>
                {[
                  { label: 'All Time', value: 'all' },
                  { label: 'Last 1 hour', value: '1h' },
                  { label: 'Last 24 hours', value: '24h' },
                  { label: 'Last 7 days', value: '7d' },
                  { label: 'Last 30 days', value: '30d' },
                ].map(r => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Limit</label>
              <select className="select" value={query.limit} onChange={e => setQuery(q => ({ ...q, limit: parseInt(e.target.value) }))}>
                {[50, 100, 200, 500].map(n => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btn-primary">
              <Search size={13} />
              Hunt
            </button>
          </form>
        </div>

        {/* Results */}
        {submitted && (
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>
              {loading ? 'Searching…' : `${filtered.length} result${filtered.length !== 1 ? 's' : ''} found`}
              {query.keyword && !loading && ` (keyword filter: "${query.keyword}")`}
            </div>

            <div className="card" style={{ padding: 0 }}>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Timestamp</th>
                      <th>Agent</th>
                      <th>Severity</th>
                      <th>Rule</th>
                      <th>Description</th>
                      <th>Groups</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? <SkeletonRows rows={8} cols={6} /> :
                     error ? <tr><td colSpan={6}><ErrorState message={error} /></td></tr> :
                     !filtered.length ? (
                       <tr><td colSpan={6}>
                         <div className="empty-state">
                           <Search size={28} />
                           <span>No results matching your hunt query</span>
                         </div>
                       </td></tr>
                     ) : filtered.map((a, i) => (
                       <tr key={a.id || i}>
                         <td className="mono" style={{ fontSize: 11, whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                           {formatTimestamp(a.timestamp)}
                         </td>
                         <td>{a.agent_name}</td>
                         <td><SeverityBadge severity={a.severity} /></td>
                         <td className="mono" style={{ fontSize: 11 }}>{a.rule_id}</td>
                         <td style={{ maxWidth: 240 }} className="truncate" title={a.rule_description}>
                           {a.rule_description}
                         </td>
                         <td style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                           {(a.groups || []).slice(0, 3).join(', ')}
                         </td>
                       </tr>
                     ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {!submitted && (
          <div className="empty-state" style={{ padding: '60px 24px' }}>
            <Search size={40} />
            <div style={{ fontWeight: 600, fontSize: 14 }}>Start a Threat Hunt</div>
            <div style={{ color: 'var(--text-muted)', maxWidth: 400, textAlign: 'center' }}>
              Use the query form above to search through Wazuh security events.
              Filter by severity, agent, or keyword to find suspicious activity.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
