/** Severity utilities */
export const SEVERITY_COLORS = {
  critical: 'var(--critical)',
  high:     'var(--high)',
  medium:   'var(--medium)',
  low:      'var(--low)',
};

export const SEVERITY_ORDER = ['critical', 'high', 'medium', 'low'];

export function severityBadgeClass(sev) {
  const s = (sev || '').toLowerCase();
  if (s === 'critical') return 'badge badge-critical';
  if (s === 'high')     return 'badge badge-high';
  if (s === 'medium')   return 'badge badge-medium';
  return 'badge badge-low';
}

export function ruleLevelToSeverity(level) {
  const l = parseInt(level, 10) || 0;
  if (l >= 12) return 'critical';
  if (l >= 7)  return 'high';
  if (l >= 4)  return 'medium';
  return 'low';
}

/** Format timestamps */
export function formatTimestamp(ts) {
  if (!ts) return '—';
  try {
    const d = new Date(ts);
    if (isNaN(d)) return ts;
    return d.toLocaleString('en-US', {
      month: 'short', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hour12: false,
    });
  } catch { return ts; }
}

export function formatRelative(ts) {
  if (!ts) return '—';
  try {
    const diff = Date.now() - new Date(ts).getTime();
    if (diff < 60000) return 'just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return `${Math.floor(diff / 86400000)}d ago`;
  } catch { return ts; }
}

/** Number formatting */
export function formatCount(n) {
  if (n === undefined || n === null) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}
