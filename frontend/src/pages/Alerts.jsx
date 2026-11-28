import React, { useCallback, useState } from 'react';
import { useApi } from '../hooks/useApi';
import { api } from '../api';
import TopBar from '../components/TopBar';
import { SeverityBadge, ErrorState, SkeletonRows, Modal } from '../components/ui';
import '../components/ui.css';
import '../components/TopBar.css';
import { formatTimestamp, formatRelative } from '../utils';
import { Bell } from 'lucide-react';

const SEVERITY_FILTERS = ['all', 'critical', 'high', 'medium', 'low'];
const TIME_RANGES = [
  { label: '1h', value: '1h' },
  { label: '24h', value: '24h' },
  { label: '7d', value: '7d' },
  { label: '30d', value: '30d' },
  { label: 'All', value: 'all' },
];

export default function Alerts() {
  const [severityFilter, setSeverityFilter] = useState('all');
  const [timeRange, setTimeRange] = useState('24h');
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [page, setPage] = useState(0);
  const LIMIT = 50;

  const fetchAlerts = useCallback(() =>
    api.alerts({
      limit: LIMIT,
      offset: page * LIMIT,
      range: timeRange,
      severity: severityFilter === 'all' ? undefined : severityFilter,
    }),
    [severityFilter, timeRange, page]
  );

  // Auto-refresh every 15 seconds
  const { data, loading, error, refresh } = useApi(
    fetchAlerts,
    [severityFilter, timeRange, page],
    { pollInterval: 15000 }
  );
  const alerts = data?.alerts || [];

  return (
    <div className="page fade-in">
      <TopBar title="Alerts" subtitle="Security alert stream" onRefresh={refresh} />
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

        {/* Filters */}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', marginRight: 4 }}>Severity:</span>
          {SEVERITY_FILTERS.map(s => (
            <button
              key={s}
              className={`btn btn-ghost ${severityFilter === s ? 'active' : ''}`}
              style={{ padding: '3px 10px', fontSize: 12, textTransform: 'capitalize' }}
              onClick={() => { setSeverityFilter(s); setPage(0); }}
            >
              {s}
            </button>
          ))}

          <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 12, marginRight: 4 }}>Range:</span>
          <select
            className="select"
            value={timeRange}
            onChange={e => { setTimeRange(e.target.value); setPage(0); }}
            style={{ padding: '3px 8px', fontSize: 12 }}
          >
            {TIME_RANGES.map(r => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>

          <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>
            {data?.total !== undefined ? `${data.total.toLocaleString()} total` : ''}
          </span>
        </div>

        {/* Table */}
        <div className="card" style={{ padding: 0, overflow: 'hidden', flex: 1 }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Agent</th>
                  <th>Severity</th>
                  <th>Level</th>
                  <th>Rule</th>
                  <th>Description</th>
                  <th>Category</th>
                </tr>
              </thead>
              <tbody>
                {loading ? <SkeletonRows rows={15} cols={7} /> :
                 error ? <tr><td colSpan={7}><ErrorState message={error} /></td></tr> :
                 !alerts.length ? (
                   <tr><td colSpan={7}>
                     <div className="empty-state">
                       <Bell size={28} />
                       <span>No alerts found for this filter</span>
                     </div>
                   </td></tr>
                 ) : alerts.map((a, i) => (
                   <tr key={a.id || i} onClick={() => setSelectedAlert(a)}>
                     <td className="mono" style={{ fontSize: 11, whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                       {formatRelative(a.timestamp)}
                     </td>
                     <td style={{ fontWeight: 500 }}>{a.agent_name}</td>
                     <td><SeverityBadge severity={a.severity} /></td>
                     <td className="mono" style={{ fontSize: 11 }}>{a.rule_level}</td>
                     <td className="mono" style={{ fontSize: 11 }}>{a.rule_id}</td>
                     <td style={{ maxWidth: 260 }} className="truncate" title={a.rule_description}>{a.rule_description}</td>
                     <td style={{ maxWidth: 120 }} className="truncate" title={(a.groups || []).join(', ')}>
                       <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                         {(a.groups || []).slice(0, 2).join(', ')}
                       </span>
                     </td>
                   </tr>
                 ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagination */}
        {!loading && !error && data?.total > LIMIT && (
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', alignItems: 'center', fontSize: 13 }}>
            <button className="btn btn-ghost" disabled={page === 0} onClick={() => setPage(p => p - 1)}>← Prev</button>
            <span style={{ color: 'var(--text-secondary)' }}>
              Page {page + 1} of {Math.ceil(data.total / LIMIT)}
            </span>
            <button className="btn btn-ghost"
              disabled={(page + 1) * LIMIT >= data.total}
              onClick={() => setPage(p => p + 1)}
            >Next →</button>
          </div>
        )}
      </div>

      {/* Detail modal */}
      {selectedAlert && (
        <Modal open onClose={() => setSelectedAlert(null)} title={`Alert — Rule ${selectedAlert.rule_id}`}>
          <table className="data-table">
            <tbody>
              {[
                ['Timestamp', formatTimestamp(selectedAlert.timestamp)],
                ['Agent', `${selectedAlert.agent_name} (${selectedAlert.agent_id})`],
                ['Agent IP', selectedAlert.agent_ip || '—'],
                ['Rule ID', selectedAlert.rule_id],
                ['Level', selectedAlert.rule_level],
                ['Severity', <SeverityBadge key="sv" severity={selectedAlert.severity} />],
                ['Description', selectedAlert.rule_description],
                ['Groups', (selectedAlert.groups || []).join(', ') || '—'],
                ['Decoder', selectedAlert.decoder_name || '—'],
                ['Location', selectedAlert.location || '—'],
                ['MITRE Tactics', (selectedAlert.mitre_tactics || []).join(', ') || '—'],
                ['MITRE Techniques', (selectedAlert.mitre_techniques || []).join(', ') || '—'],
              ].map(([k, v]) => (
                <tr key={k}>
                  <td style={{ color: 'var(--text-secondary)', width: 140, fontWeight: 500 }}>{k}</td>
                  <td style={{ fontFamily: typeof v === 'string' ? 'var(--font-mono)' : undefined, fontSize: 12 }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {selectedAlert.full_log && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontWeight: 600, fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>RAW LOG</div>
              <pre style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                padding: '10px',
                fontSize: 11,
                fontFamily: 'var(--font-mono)',
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-all',
                color: 'var(--text-secondary)',
                maxHeight: 200,
                overflowY: 'auto',
              }}>{selectedAlert.full_log}</pre>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
