import React, { useCallback } from 'react';
import { useApi } from '../hooks/useApi';
import { api } from '../api';
import TopBar from '../components/TopBar';
import { ErrorState, SkeletonBlock } from '../components/ui';
import '../components/ui.css';
import '../components/TopBar.css';
import { formatTimestamp } from '../utils';
import { FileBarChart2, Download } from 'lucide-react';

function ExportButton({ data, filename, label }) {
  const handleExport = () => {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <button className="btn btn-ghost" onClick={handleExport} style={{ fontSize: 12 }}>
      <Download size={13} />
      {label}
    </button>
  );
}

export default function Reports() {
  const fetchReport = useCallback(() => api.reportSummary(), []);
  const { data, loading, error, refresh } = useApi(fetchReport);

  return (
    <div className="page fade-in">
      <TopBar title="Reports" subtitle="Security summary and data export" onRefresh={refresh} />
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

        {error && <ErrorState message={error} />}

        {/* Report summary card */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>Security Summary Report</div>
              {data && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                  Generated: {formatTimestamp(data.generated_at)}
                </div>
              )}
            </div>
            {data && (
              <ExportButton
                data={data}
                filename={`ram-antivirus-report-${new Date().toISOString().split('T')[0]}.json`}
                label="Export JSON"
              />
            )}
          </div>

          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[1,2,3].map(i => <SkeletonBlock key={i} height={20} />)}
            </div>
          ) : data && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16 }}>
              {/* Agents */}
              <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '12px 14px' }}>
                <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-secondary)', marginBottom: 8 }}>Agents</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
                  <div>Total: <strong>{data.agents?.total ?? '—'}</strong></div>
                  <div style={{ color: 'var(--success)' }}>Active: <strong>{data.agents?.active ?? '—'}</strong></div>
                  <div style={{ color: 'var(--critical)' }}>Offline: <strong>{data.agents?.disconnected ?? '—'}</strong></div>
                </div>
              </div>

              {/* Alerts */}
              <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '12px 14px' }}>
                <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-secondary)', marginBottom: 8 }}>Alerts</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
                  <div>Total: <strong>{(data.alerts?.total ?? 0).toLocaleString()}</strong></div>
                  <div style={{ color: 'var(--critical)' }}>Critical: <strong>{data.alerts?.critical ?? 0}</strong></div>
                  <div style={{ color: 'var(--high)' }}>High: <strong>{data.alerts?.high ?? 0}</strong></div>
                  <div style={{ color: 'var(--medium)' }}>Medium: <strong>{data.alerts?.medium ?? 0}</strong></div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Export section */}
        <div className="card">
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 12 }}>Data Exports</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {data && (
              <>
                <ExportButton
                  data={data}
                  filename="ram-antivirus-full-report.json"
                  label="Full Security Report"
                />
                {data.agents && (
                  <ExportButton
                    data={data.agents}
                    filename="ram-antivirus-agents.json"
                    label="Agent Data"
                  />
                )}
                {data.alerts && (
                  <ExportButton
                    data={data.alerts}
                    filename="ram-antivirus-alerts-summary.json"
                    label="Alert Summary"
                  />
                )}
              </>
            )}
          </div>
          <div style={{ marginTop: 14, fontSize: 12, color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
            <strong style={{ color: 'var(--text-secondary)' }}>Note:</strong> For comprehensive PDF reports, use the built-in report generation in the{' '}
            <a href={`https://192.168.0.104`} target="_blank" rel="noopener noreferrer">Wazuh Dashboard</a>.
            This dashboard exports live data snapshots.
          </div>
        </div>
      </div>
    </div>
  );
}
