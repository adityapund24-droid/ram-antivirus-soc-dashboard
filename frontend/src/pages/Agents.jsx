import React, { useCallback } from 'react';
import { useApi } from '../hooks/useApi';
import { api } from '../api';
import TopBar from '../components/TopBar';
import { SeverityBadge, StatusBadge, ErrorState, SkeletonRows, SectionHeader } from '../components/ui';
import '../components/ui.css';
import '../components/TopBar.css';
import { formatTimestamp, formatRelative } from '../utils';
import { Monitor, Server, Cpu, MemoryStick } from 'lucide-react';

export default function Agents() {
  const fetchAgents = useCallback(() => api.agents(), []);
  const { data, loading, error, refresh } = useApi(fetchAgents, [], { pollInterval: 30000 });
  const agents = data?.agents || [];

  return (
    <div className="page fade-in">
      <TopBar title="Agents" subtitle="Connected endpoint inventory" onRefresh={refresh} />
      <div className="page-content">
        {/* Summary bar */}
        {data?.summary && (
          <div style={{ display: 'flex', gap: 16, marginBottom: 16, flexWrap: 'wrap' }}>
            {[
              { label: 'Total', value: data.summary.total, color: 'var(--text-primary)' },
              { label: 'Active', value: data.summary.active, color: 'var(--success)' },
              { label: 'Disconnected', value: data.summary.disconnected, color: 'var(--critical)' },
            ].map(s => (
              <div key={s.label} style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                padding: '8px 16px',
                display: 'flex',
                gap: 8,
                alignItems: 'center',
              }}>
                <span style={{ fontSize: 18, fontWeight: 700, color: s.color }}>{s.value}</span>
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{s.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* Agent cards */}
        {error ? (
          <ErrorState message={error} />
        ) : loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 12 }}>
            {[1,2,3].map(i => (
              <div key={i} className="card skeleton" style={{ height: 160 }} />
            ))}
          </div>
        ) : !agents.length ? (
          <div className="empty-state">
            <Server size={32} />
            <span>No agents found</span>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 12 }}>
            {agents.map(agent => (
              <div key={agent.agent_id} className="card" style={{
                borderLeft: `3px solid ${agent.status === 'active' ? 'var(--success)' : 'var(--critical)'}`,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{agent.name}</div>
                    <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      Agent ID: {agent.agent_id}
                    </div>
                  </div>
                  <StatusBadge status={agent.status} />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
                  {[
                    ['IP Address', agent.ip],
                    ['OS', agent.os_name || agent.os_platform || '—'],
                    ['Version', agent.wazuh_version || '—'],
                    ['Manager', agent.manager || '—'],
                    ['Last Seen', formatRelative(agent.last_keepalive)],
                    ['Registered', agent.date_add ? formatTimestamp(agent.date_add) : '—'],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <div style={{ color: 'var(--text-muted)', fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 2 }}>{k}</div>
                      <div className={['IP Address','Version'].includes(k) ? 'mono' : ''} style={{ color: 'var(--text-primary)', fontSize: 12 }} title={String(v)}>{v}</div>
                    </div>
                  ))}
                </div>

                {agent.group?.length > 0 && (
                  <div style={{ marginTop: 10, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {agent.group.map(g => (
                      <span key={g} className="badge badge-info" style={{ fontSize: 10 }}>{g}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
