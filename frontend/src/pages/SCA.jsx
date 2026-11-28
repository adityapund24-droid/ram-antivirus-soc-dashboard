import React, { useCallback, useState } from 'react';
import { useApi } from '../hooks/useApi';
import { api } from '../api';
import TopBar from '../components/TopBar';
import { ErrorState, SkeletonBlock, SkeletonRows } from '../components/ui';
import '../components/ui.css';
import '../components/TopBar.css';
import { formatTimestamp } from '../utils';
import { ClipboardList, CheckCircle, XCircle, MinusCircle } from 'lucide-react';

function ScoreBar({ score }) {
  const color = score >= 80 ? 'var(--success)' : score >= 50 ? 'var(--medium)' : 'var(--critical)';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div className="progress-bar" style={{ flex: 1 }}>
        <div className="progress-fill" style={{ width: `${score}%`, background: color }} />
      </div>
      <span className="mono" style={{ fontSize: 12, color, minWidth: 36, textAlign: 'right' }}>{score}%</span>
    </div>
  );
}

export default function SCA() {
  const [selectedPolicy, setSelectedPolicy] = useState(null);

  const fetchSca = useCallback(() => api.sca(), []);
  const { data, loading, error, refresh } = useApi(fetchSca);

  const policies = data?.policies || [];

  return (
    <div className="page fade-in">
      <TopBar title="Security Assessment" subtitle="CIS benchmark compliance results" onRefresh={refresh} />
      <div className="page-content" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

        {error && <ErrorState message={error} />}

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[1,2].map(i => <SkeletonBlock key={i} height={120} />)}
          </div>
        ) : !policies.length ? (
          <div className="empty-state">
            <ClipboardList size={32} />
            <span>No SCA results available</span>
            <small style={{ color: 'var(--text-muted)' }}>SCA results appear after the first scan runs</small>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {policies.map((policy, i) => (
              <div key={i} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 2 }}>{policy.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      Agent: {policy.agent_name || policy.agent_id} · Policy: {policy.policy_id}
                    </div>
                    {policy.end_scan && (
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        Last scan: {formatTimestamp(policy.end_scan)}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 16, fontSize: 13 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--success)' }}>
                      <CheckCircle size={13} /> {policy.pass} passed
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--critical)' }}>
                      <XCircle size={13} /> {policy.fail} failed
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text-muted)' }}>
                      <MinusCircle size={13} /> {policy.invalid} N/A
                    </span>
                  </div>
                </div>

                <ScoreBar score={policy.score || 0} />

                {policy.description && (
                  <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {policy.description}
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
