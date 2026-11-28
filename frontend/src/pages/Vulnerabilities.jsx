import React, { useCallback, useState } from 'react';
import { useApi } from '../hooks/useApi';
import { api } from '../api';
import TopBar from '../components/TopBar';
import { SeverityBadge, ErrorState, SkeletonRows } from '../components/ui';
import '../components/ui.css';
import '../components/TopBar.css';
import { Bug } from 'lucide-react';

const SEVERITY_FILTERS = ['all', 'critical', 'high', 'medium', 'low'];

export default function Vulnerabilities() {
  const [severityFilter, setSeverityFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState('severity');

  const fetchVulns = useCallback(() =>
    api.vulnerabilities({ severity: severityFilter === 'all' ? undefined : severityFilter }),
    [severityFilter]
  );

  const { data, loading, error, refresh } = useApi(fetchVulns, [severityFilter]);
  const allVulns = data?.vulnerabilities || [];
  const summary = data?.summary;

  const severityOrder = { critical: 0, high: 1, medium: 2, low: 3, unknown: 4 };

  const filtered = allVulns
    .filter(v =>
      !search || v.cve?.toLowerCase().includes(search.toLowerCase()) ||
      v.name?.toLowerCase().includes(search.toLowerCase()) ||
      v.title?.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => {
      if (sortField === 'severity') return (severityOrder[a.severity] ?? 9) - (severityOrder[b.severity] ?? 9);
      if (sortField === 'cve') return (a.cve || '').localeCompare(b.cve || '');
      return 0;
    });

  return (
    <div className="page fade-in">
      <TopBar title="Vulnerabilities" subtitle="Vulnerability detection results" onRefresh={refresh} />
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

        {/* Summary */}
        {summary && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
            {[
              { label: 'Total', value: summary.total, color: 'var(--text-primary)' },
              { label: 'Critical', value: summary.critical, color: 'var(--critical)' },
              { label: 'High', value: summary.high, color: 'var(--high)' },
              { label: 'Medium', value: summary.medium, color: 'var(--medium)' },
              { label: 'Low', value: summary.low, color: 'var(--low)' },
            ].map(s => (
              <div key={s.label} className="card">
                <div style={{ fontSize: 10, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, marginBottom: 6 }}>{s.label}</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: s.color }}>{s.value ?? 0}</div>
              </div>
            ))}
          </div>
        )}

        {/* Controls */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            className="input"
            placeholder="Search CVE, package…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ width: 220 }}
          />
          <div style={{ display: 'flex', gap: 4 }}>
            {SEVERITY_FILTERS.map(s => (
              <button
                key={s}
                className={`btn btn-ghost ${severityFilter === s ? 'active' : ''}`}
                style={{ padding: '3px 10px', fontSize: 12, textTransform: 'capitalize' }}
                onClick={() => setSeverityFilter(s)}
              >
                {s}
              </button>
            ))}
          </div>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Sort:</span>
            <select className="select" value={sortField} onChange={e => setSortField(e.target.value)}>
              <option value="severity">Severity</option>
              <option value="cve">CVE</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>CVE</th>
                  <th>Package</th>
                  <th>Version</th>
                  <th>Severity</th>
                  <th>Agent</th>
                  <th>Status</th>
                  <th>Score</th>
                </tr>
              </thead>
              <tbody>
                {loading ? <SkeletonRows rows={12} cols={7} /> :
                 error ? <tr><td colSpan={7}><ErrorState message={error} /></td></tr> :
                 !filtered.length ? (
                   <tr><td colSpan={7}>
                     <div className="empty-state">
                       <Bug size={28} />
                       <span>No vulnerabilities found</span>
                     </div>
                   </td></tr>
                 ) : filtered.map((v, i) => (
                   <tr key={`${v.cve}-${v.name}-${i}`}>
                     <td>
                       <a
                         href={`https://nvd.nist.gov/vuln/detail/${v.cve}`}
                         target="_blank"
                         rel="noopener noreferrer"
                         className="mono"
                         style={{ fontSize: 12 }}
                         onClick={e => e.stopPropagation()}
                       >
                         {v.cve || '—'}
                       </a>
                     </td>
                     <td style={{ fontWeight: 500 }}>{v.name}</td>
                     <td className="mono" style={{ fontSize: 11 }}>{v.version}</td>
                     <td><SeverityBadge severity={v.severity} /></td>
                     <td>{v.agent_name || v.agent_id}</td>
                     <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{v.status || '—'}</td>
                     <td className="mono" style={{ fontSize: 11 }}>
                       {v.cvss3_score ?? v.cvss2_score ?? '—'}
                     </td>
                   </tr>
                 ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
