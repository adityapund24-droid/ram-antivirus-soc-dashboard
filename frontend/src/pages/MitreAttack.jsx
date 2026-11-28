import React, { useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useApi } from '../hooks/useApi';
import { api } from '../api';
import TopBar from '../components/TopBar';
import { ErrorState, SkeletonBlock } from '../components/ui';
import '../components/ui.css';
import '../components/TopBar.css';
import { Crosshair } from 'lucide-react';

export default function MitreAttack() {
  const fetchMitre = useCallback(() => api.mitre(), []);
  const { data, loading, error, refresh } = useApi(fetchMitre);

  const tactics = data?.tactics || [];
  const techniques = data?.techniques || [];

  return (
    <div className="page fade-in">
      <TopBar title="MITRE ATT&CK" subtitle="Tactic and technique distribution" onRefresh={refresh} />
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

        {error && <ErrorState message={error} />}

        {/* Stats bar */}
        {!loading && !error && (
          <div style={{ display: 'flex', gap: 16 }}>
            <div className="card" style={{ padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent-light)' }}>{tactics.length}</span>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Tactics Detected</span>
            </div>
            <div className="card" style={{ padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: 'var(--medium)' }}>{techniques.length}</span>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Techniques</span>
            </div>
            <div className="card" style={{ padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 22, fontWeight: 700 }}>{data?.total_alerts_with_mitre ?? 0}</span>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Alerts with MITRE data</span>
            </div>
          </div>
        )}

        {/* Tactic bar chart */}
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
            Alerts by Tactic
          </div>
          <div className="card" style={{ padding: '16px 8px 8px' }}>
            {loading ? <SkeletonBlock height={220} width="100%" /> :
             !tactics.length ? (
               <div className="empty-state" style={{ height: 220 }}>
                 <Crosshair size={28} />
                 <span>No MITRE ATT&CK data found in recent alerts</span>
                 <small style={{ color: 'var(--text-muted)' }}>MITRE data appears when Wazuh rules have MITRE mappings</small>
               </div>
             ) : (
               <ResponsiveContainer width="100%" height={220}>
                 <BarChart data={tactics} margin={{ top: 4, right: 16, left: 0, bottom: 40 }}>
                   <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                   <XAxis
                     dataKey="tactic"
                     tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                     angle={-35} textAnchor="end" height={60}
                     axisLine={false} tickLine={false}
                   />
                   <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                   <Tooltip
                     contentStyle={{ background: 'var(--bg-overlay)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 12 }}
                     cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                   />
                   <Bar dataKey="count" fill="var(--accent)" radius={[3, 3, 0, 0]} />
                 </BarChart>
               </ResponsiveContainer>
             )}
          </div>
        </div>

        {/* Techniques table */}
        {!loading && techniques.length > 0 && (
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
              Top Techniques
            </div>
            <div className="card" style={{ padding: 0 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Technique</th>
                    <th>Tactic</th>
                    <th>Alerts</th>
                    <th>Affected Agents</th>
                  </tr>
                </thead>
                <tbody>
                  {techniques.slice(0, 20).map((t, i) => (
                    <tr key={i}>
                      <td>
                        {t.id ? (
                          <a href={`https://attack.mitre.org/techniques/${t.id.replace('.', '/')}/`}
                             target="_blank" rel="noopener noreferrer"
                             className="mono" style={{ fontSize: 11 }}>
                            {t.id}
                          </a>
                        ) : <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>—</span>}
                      </td>
                      <td style={{ fontWeight: 500 }}>{t.technique}</td>
                      <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{t.tactic}</td>
                      <td className="mono" style={{ fontSize: 12 }}>{t.count}</td>
                      <td style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{t.agents.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tactic cards */}
        {!loading && tactics.length > 0 && (
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
              Tactic Cards
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
              {tactics.map((t, i) => (
                <div key={i} className="card" style={{ padding: '12px 14px' }}>
                  <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 6 }}>{t.tactic}</div>
                  <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent-light)', marginBottom: 6 }}>{t.count}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {t.techniques.length} technique{t.techniques.length !== 1 ? 's' : ''}
                    {' · '}
                    {t.agents.length} agent{t.agents.length !== 1 ? 's' : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
