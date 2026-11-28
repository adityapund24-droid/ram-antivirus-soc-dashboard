import React, { useCallback, useState } from 'react';
import { useApi } from '../hooks/useApi';
import { api } from '../api';
import TopBar from '../components/TopBar';
import { ErrorState, SkeletonRows, SectionHeader } from '../components/ui';
import '../components/ui.css';
import '../components/TopBar.css';
import { formatTimestamp } from '../utils';
import { FileText, Plus, Edit, Trash2 } from 'lucide-react';

const EVENT_TYPES = ['all', 'added', 'modified', 'deleted'];
const EVENT_ICONS = { added: Plus, modified: Edit, deleted: Trash2 };
const EVENT_COLORS = { added: 'var(--success)', modified: 'var(--medium)', deleted: 'var(--critical)' };

export default function FIM() {
  const [eventType, setEventType] = useState('all');

  const fetchFim = useCallback(() =>
    api.fim({ event_type: eventType === 'all' ? undefined : eventType, limit: 100 }),
    [eventType]
  );
  const fetchSummary = useCallback(() => api.fimSummary(), []);

  const { data, loading, error, refresh } = useApi(fetchFim, [eventType]);
  const { data: summary } = useApi(fetchSummary, []);

  const events = data?.events || [];

  return (
    <div className="page fade-in">
      <TopBar title="File Integrity Monitoring" subtitle="Syscheck file change detection" onRefresh={refresh} />
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

        {/* Summary cards */}
        {summary && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
            {[
              { label: 'Total', value: summary.total, color: 'var(--text-primary)' },
              { label: 'Added', value: summary.added, color: 'var(--success)', icon: Plus },
              { label: 'Modified', value: summary.modified, color: 'var(--medium)', icon: Edit },
              { label: 'Deleted', value: summary.deleted, color: 'var(--critical)', icon: Trash2 },
            ].map(s => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>{s.label}</span>
                    {Icon && <Icon size={13} style={{ color: s.color }} />}
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 700, color: s.color }}>{s.value}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* Filters */}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Type:</span>
          {EVENT_TYPES.map(t => (
            <button
              key={t}
              className={`btn btn-ghost ${eventType === t ? 'active' : ''}`}
              style={{ padding: '3px 10px', fontSize: 12, textTransform: 'capitalize' }}
              onClick={() => setEventType(t)}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Events table */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>File Path</th>
                  <th>Agent</th>
                  <th>Timestamp</th>
                  <th>Rule Level</th>
                </tr>
              </thead>
              <tbody>
                {loading ? <SkeletonRows rows={10} cols={5} /> :
                 error ? <tr><td colSpan={5}><ErrorState message={error} /></td></tr> :
                 !events.length ? (
                   <tr><td colSpan={5}>
                     <div className="empty-state">
                       <FileText size={28} />
                       <span>No FIM events found</span>
                       <small style={{ color: 'var(--text-muted)' }}>
                         Try modifying C:\WazuhTest\test.txt to generate events
                       </small>
                     </div>
                   </td></tr>
                 ) : events.map((e, i) => {
                   const color = EVENT_COLORS[e.event_type] || 'var(--text-secondary)';
                   const Icon = EVENT_ICONS[e.event_type];
                   return (
                     <tr key={e.id || i}>
                       <td>
                         <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                           {Icon && <Icon size={12} style={{ color }} />}
                           <span className="badge" style={{
                             background: `${color}15`,
                             color,
                             border: `1px solid ${color}40`,
                             textTransform: 'capitalize',
                           }}>{e.event_type}</span>
                         </span>
                       </td>
                       <td>
                         <code style={{
                           fontFamily: 'var(--font-mono)',
                           fontSize: 11,
                           color: 'var(--text-primary)',
                           background: 'var(--bg-overlay)',
                           padding: '1px 4px',
                           borderRadius: 2,
                         }}>{e.file_path}</code>
                       </td>
                       <td>{e.agent_name || e.agent_id}</td>
                       <td className="mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                         {formatTimestamp(e.timestamp)}
                       </td>
                       <td>
                         <span className="mono" style={{ fontSize: 12 }}>{e.rule_level}</span>
                       </td>
                     </tr>
                   );
                 })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
