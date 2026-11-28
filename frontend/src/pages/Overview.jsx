import React, { useCallback, useState } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend
} from 'recharts';
import {
  Users, Bell, Bug, FileText, AlertTriangle,
  Activity, Server
} from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { api } from '../api';
import { SeverityBadge, KpiCard, ErrorState, SkeletonBlock, SkeletonRows, Modal, SectionHeader } from '../components/ui';
import TopBar from '../components/TopBar';
import '../components/ui.css';
import '../components/TopBar.css';
import { formatTimestamp, formatRelative, formatCount, SEVERITY_COLORS } from '../utils';

/* ─── Alert timeline chart ─────────────────────────────────────────────────── */
const TIME_RANGES = [
  { label: '1h', hours: 1 },
  { label: '6h', hours: 6 },
  { label: '24h', hours: 24 },
  { label: '7d', hours: 168 },
];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'var(--bg-overlay)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md)',
      padding: '10px 14px',
      fontSize: 12,
    }}>
      <p style={{ color: 'var(--text-muted)', marginBottom: 6 }}>{label}</p>
      {payload.map(p => (
        <p key={p.dataKey} style={{ color: p.color, marginBottom: 2 }}>
          {p.name}: <strong>{p.value}</strong>
        </p>
      ))}
    </div>
  );
};

/* ─── Event detail modal ───────────────────────────────────────────────────── */
function EventDetailModal({ event, onClose }) {
  if (!event) return null;
  const rows = [
    ['Timestamp', formatTimestamp(event.timestamp)],
    ['Agent', `${event.agent_name} (${event.agent_id})`],
    ['Agent IP', event.agent_ip || '—'],
    ['Rule ID', event.rule_id],
    ['Rule Level', event.rule_level],
    ['Severity', <SeverityBadge key="s" severity={event.severity} />],
    ['Description', event.rule_description],
    ['Groups', (event.groups || []).join(', ') || '—'],
    ['Location', event.location || '—'],
    ['Decoder', event.decoder_name || '—'],
  ];

  if (event.mitre_tactics?.length) {
    rows.push(['MITRE Tactics', event.mitre_tactics.join(', ')]);
    rows.push(['MITRE Techniques', event.mitre_techniques.join(', ')]);
  }

  return (
    <Modal open onClose={onClose} title={`Event — Rule ${event.rule_id}`}>
      <table className="data-table">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <td style={{ color: 'var(--text-secondary)', width: 130, fontWeight: 500 }}>{k}</td>
              <td style={{ fontFamily: typeof v === 'string' ? 'var(--font-mono)' : undefined, fontSize: 12 }}>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {event.full_log && (
        <>
          <div style={{ margin: '16px 0 8px', fontWeight: 600, fontSize: 12, color: 'var(--text-secondary)' }}>RAW LOG</div>
          <pre style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
            padding: '10px 12px',
            fontSize: 11,
            fontFamily: 'var(--font-mono)',
            overflowX: 'auto',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-all',
            color: 'var(--text-secondary)',
            maxHeight: 200,
            overflowY: 'auto',
          }}>{event.full_log}</pre>
        </>
      )}
    </Modal>
  );
}

/* ─── Overview page ─────────────────────────────────────────────────────────── */
export default function Overview() {
  const [timeRange, setTimeRange] = useState(24);
  const [selectedEvent, setSelectedEvent] = useState(null);

  const fetchAgents = useCallback(() => api.agents(), []);
  const fetchAlertSummary = useCallback(() => api.alertsSummary(), []);
  const fetchTimeline = useCallback(() => api.alertsTimeline(timeRange), [timeRange]);
  const fetchAlerts = useCallback(() => api.alerts({ limit: 50 }), []);
  const fetchFimSummary = useCallback(() => api.fimSummary(), []);
  const fetchVulns = useCallback(() => api.vulnerabilities({ limit: 1 }), []);

  const agents = useApi(fetchAgents, [], { pollInterval: 30000 });
  const alertSummary = useApi(fetchAlertSummary, [], { pollInterval: 30000 });
  const timeline = useApi(fetchTimeline, [timeRange]);
  const alerts = useApi(fetchAlerts, [], { pollInterval: 30000 });
  const fimSummary = useApi(fetchFimSummary, [], { pollInterval: 60000 });
  const vulns = useApi(fetchVulns, [], { pollInterval: 120000 });

  const handleRefresh = () => {
    agents.refresh();
    alertSummary.refresh();
    timeline.refresh();
    alerts.refresh();
    fimSummary.refresh();
    vulns.refresh();
  };

  const agentData = agents.data;
  const alertData = alertSummary.data;
  const fimData = fimSummary.data;
  const vulnData = vulns.data?.summary;

  return (
    <div className="page fade-in">
      <TopBar
        title="Overview"
        subtitle="Security Operations Center"
        onRefresh={handleRefresh}
        lastUpdated={new Date().toISOString()}
      />

      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

        {/* ── KPI Cards ── */}
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>

            {/* Agents */}
            <div className="kpi-card" style={{ borderColor: agents.error ? 'rgba(255,59,48,0.3)' : undefined }}>
              <div className="kpi-header">
                <span className="kpi-title">Agents</span>
                <Server size={15} style={{ color: 'var(--success)' }} />
              </div>
              {agents.loading ? (
                <SkeletonBlock height={28} width={60} />
              ) : agents.error ? (
                <ErrorState message={agents.error} />
              ) : (
                <>
                  <div className="kpi-value" style={{ color: 'var(--success)' }}>
                    {agentData?.summary?.active ?? 0}
                  </div>
                  <div className="kpi-sub" style={{ display: 'flex', gap: 12 }}>
                    <span><span style={{ color: 'var(--success)' }}>●</span> {agentData?.summary?.active} active</span>
                    <span><span style={{ color: 'var(--critical)' }}>●</span> {agentData?.summary?.disconnected} disconnected</span>
                  </div>
                </>
              )}
            </div>

            {/* Critical Alerts */}
            <div className="kpi-card">
              <div className="kpi-header">
                <span className="kpi-title">Critical Alerts</span>
                <AlertTriangle size={15} style={{ color: 'var(--critical)' }} />
              </div>
              {alertSummary.loading ? <SkeletonBlock height={28} width={60} /> : (
                <>
                  <div className="kpi-value" style={{ color: 'var(--critical)' }}>
                    {formatCount(alertData?.critical ?? 0)}
                  </div>
                  <div className="kpi-sub">
                    <span style={{ color: 'var(--high)' }}>{formatCount(alertData?.high ?? 0)} high</span>{' · '}
                    <span style={{ color: 'var(--medium)' }}>{formatCount(alertData?.medium ?? 0)} medium</span>{' · '}
                    <span style={{ color: 'var(--low)' }}>{formatCount(alertData?.low ?? 0)} low</span>
                  </div>
                </>
              )}
            </div>

            {/* Critical Vulnerabilities */}
            <div className="kpi-card">
              <div className="kpi-header">
                <span className="kpi-title">Vulnerabilities</span>
                <Bug size={15} style={{ color: 'var(--high)' }} />
              </div>
              {vulns.loading ? <SkeletonBlock height={28} width={60} /> : vulns.error ? (
                <div className="kpi-sub" style={{ color: 'var(--text-muted)' }}>Unavailable</div>
              ) : (
                <>
                  <div className="kpi-value" style={{ color: 'var(--critical)' }}>
                    {formatCount(vulnData?.critical ?? 0)}
                  </div>
                  <div className="kpi-sub">
                    <span style={{ color: 'var(--high)' }}>{formatCount(vulnData?.high ?? 0)} high</span>{' · '}
                    <span style={{ color: 'var(--medium)' }}>{formatCount(vulnData?.medium ?? 0)} medium</span>{' · '}
                    <span style={{ color: 'var(--low)' }}>{formatCount(vulnData?.low ?? 0)} low</span>
                  </div>
                </>
              )}
            </div>

            {/* FIM */}
            <div className="kpi-card">
              <div className="kpi-header">
                <span className="kpi-title">File Integrity</span>
                <FileText size={15} style={{ color: 'var(--medium)' }} />
              </div>
              {fimSummary.loading ? <SkeletonBlock height={28} width={60} /> : fimSummary.error ? (
                <div className="kpi-sub" style={{ color: 'var(--text-muted)' }}>Unavailable</div>
              ) : (
                <>
                  <div className="kpi-value" style={{ color: 'var(--medium)' }}>
                    {formatCount(fimData?.total ?? 0)}
                  </div>
                  <div className="kpi-sub">
                    <span style={{ color: 'var(--success)' }}>+{fimData?.added ?? 0}</span>{' '}
                    <span style={{ color: 'var(--medium)' }}>~{fimData?.modified ?? 0}</span>{' '}
                    <span style={{ color: 'var(--critical)' }}>-{fimData?.deleted ?? 0}</span>
                  </div>
                </>
              )}
            </div>

          </div>
        </div>

        {/* ── Alert Timeline ── */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Activity size={14} style={{ color: 'var(--text-secondary)' }} />
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Alert Timeline
              </span>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {TIME_RANGES.map(r => (
                <button
                  key={r.hours}
                  className={`btn btn-ghost ${timeRange === r.hours ? 'active' : ''}`}
                  style={{ padding: '3px 9px', fontSize: 12 }}
                  onClick={() => setTimeRange(r.hours)}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="card" style={{ padding: '16px 8px 8px' }}>
            {timeline.loading ? (
              <SkeletonBlock height={200} width="100%" />
            ) : timeline.error ? (
              <ErrorState message={timeline.error} />
            ) : !timeline.data?.timeline?.length ? (
              <div className="empty-state" style={{ height: 200 }}>
                <Bell size={32} />
                <span>No alert data for this time range</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={timeline.data.timeline} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                  <defs>
                    {['critical','high','medium','low'].map(s => (
                      <linearGradient key={s} id={`grad-${s}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={SEVERITY_COLORS[s]} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={SEVERITY_COLORS[s]} stopOpacity={0} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                    tickFormatter={v => {
                      try { return new Date(v).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }); }
                      catch { return v; }
                    }}
                    axisLine={false} tickLine={false}
                  />
                  <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                  {['critical','high','medium','low'].map(s => (
                    <Area
                      key={s}
                      type="monotone"
                      dataKey={s}
                      stroke={SEVERITY_COLORS[s]}
                      fill={`url(#grad-${s})`}
                      strokeWidth={1.5}
                      dot={false}
                      activeDot={{ r: 3 }}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* ── Bottom row: Recent Events + Agent Health ── */}
        <div className="grid-2">

          {/* Recent Security Events */}
          <div>
            <SectionHeader title="Recent Events" />
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Agent</th>
                      <th>Severity</th>
                      <th>Rule</th>
                      <th>Event</th>
                    </tr>
                  </thead>
                  <tbody>
                    {alerts.loading ? (
                      <SkeletonRows rows={8} cols={5} />
                    ) : alerts.error ? (
                      <tr><td colSpan={5}><ErrorState message={alerts.error} /></td></tr>
                    ) : !alerts.data?.alerts?.length ? (
                      <tr>
                        <td colSpan={5}>
                          <div className="empty-state">
                            <Bell size={24} />
                            <span>No recent events</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      alerts.data.alerts.slice(0, 12).map((evt, i) => (
                        <tr key={evt.id || i} onClick={() => setSelectedEvent(evt)}>
                          <td className="mono" style={{ fontSize: 11, whiteSpace: 'nowrap', color: 'var(--text-secondary)' }}>
                            {formatRelative(evt.timestamp)}
                          </td>
                          <td style={{ maxWidth: 100 }} className="truncate">{evt.agent_name}</td>
                          <td><SeverityBadge severity={evt.severity} /></td>
                          <td className="mono" style={{ fontSize: 11 }}>{evt.rule_id}</td>
                          <td style={{ maxWidth: 180 }} className="truncate" title={evt.rule_description}>
                            {evt.rule_description}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Agent Health */}
          <div>
            <SectionHeader title="Agent Health" />
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Agent</th>
                    <th>IP</th>
                    <th>Status</th>
                    <th>Last Seen</th>
                  </tr>
                </thead>
                <tbody>
                  {agents.loading ? (
                    <SkeletonRows rows={3} cols={4} />
                  ) : agents.error ? (
                    <tr><td colSpan={4}><ErrorState message={agents.error} /></td></tr>
                  ) : !agentData?.agents?.length ? (
                    <tr>
                      <td colSpan={4}>
                        <div className="empty-state">
                          <Users size={24} />
                          <span>No agents connected</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    agentData.agents.map(agent => (
                      <tr key={agent.agent_id}>
                        <td>
                          <div style={{ fontWeight: 500 }}>{agent.name}</div>
                          <div className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                            ID: {agent.agent_id}
                          </div>
                        </td>
                        <td className="mono" style={{ fontSize: 11 }}>{agent.ip}</td>
                        <td>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                            <span className={`status-dot ${agent.status}`} />
                            <span style={{ fontSize: 12 }}>{agent.status}</span>
                          </span>
                        </td>
                        <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          {formatRelative(agent.last_keepalive)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>

      {/* Event Detail Modal */}
      {selectedEvent && (
        <EventDetailModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </div>
  );
}
