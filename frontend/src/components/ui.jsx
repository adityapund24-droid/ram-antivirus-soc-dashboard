import React from 'react';
import { AlertTriangle } from 'lucide-react';

/** Generic error display for failed API calls */
export function ErrorState({ message }) {
  return (
    <div className="error-state">
      <AlertTriangle size={14} />
      <span>{message || 'Failed to load data'}</span>
    </div>
  );
}

/** Skeleton block for loading states */
export function SkeletonBlock({ height = 16, width = '100%', style }) {
  return (
    <div
      className="skeleton"
      style={{ height, width, ...style }}
      aria-hidden="true"
    />
  );
}

/** Skeleton rows for table loading */
export function SkeletonRows({ rows = 5, cols = 5 }) {
  return Array.from({ length: rows }).map((_, i) => (
    <tr key={i}>
      {Array.from({ length: cols }).map((_, j) => (
        <td key={j}>
          <SkeletonBlock height={12} width={j === 0 ? '60%' : '80%'} />
        </td>
      ))}
    </tr>
  ));
}

/** Severity badge */
export function SeverityBadge({ severity }) {
  const s = (severity || 'unknown').toLowerCase();
  const cls =
    s === 'critical' ? 'badge badge-critical' :
    s === 'high'     ? 'badge badge-high'     :
    s === 'medium'   ? 'badge badge-medium'   :
    s === 'low'      ? 'badge badge-low'      :
                       'badge badge-info';
  return <span className={cls}>{s}</span>;
}

/** Agent status badge */
export function StatusBadge({ status }) {
  const s = (status || '').toLowerCase();
  const cls =
    s === 'active'       ? 'badge badge-success' :
    s === 'disconnected' ? 'badge badge-critical' :
    s === 'pending'      ? 'badge badge-medium'   :
                           'badge badge-info';
  return <span className={cls}>{s}</span>;
}

/** KPI card */
export function KpiCard({ title, value, sub, icon: Icon, accent, loading }) {
  return (
    <div className="kpi-card" style={accent ? { '--accent-color': accent } : {}}>
      <div className="kpi-header">
        <span className="kpi-title">{title}</span>
        {Icon && (
          <div className="kpi-icon" style={accent ? { color: accent } : {}}>
            <Icon size={15} />
          </div>
        )}
      </div>
      <div className="kpi-value">
        {loading ? <SkeletonBlock height={28} width={60} /> : value ?? '—'}
      </div>
      {sub && !loading && (
        <div className="kpi-sub">{sub}</div>
      )}
    </div>
  );
}

/** Section header */
export function SectionHeader({ title, action }) {
  return (
    <div className="section-header">
      <h2 className="section-title">{title}</h2>
      {action && <div className="section-action">{action}</div>}
    </div>
  );
}

/** Modal */
export function Modal({ open, onClose, title, children }) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">{title}</h3>
          <button className="modal-close" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
