import React, { useCallback } from 'react';
import { RefreshCw, Wifi, WifiOff, Clock } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { api } from '../api';
import { formatRelative } from '../utils';

export default function TopBar({ title, subtitle, onRefresh, lastUpdated }) {
  const fetchHealth = useCallback(() => api.health(), []);
  const { data: health } = useApi(fetchHealth, [], { pollInterval: 30000 });

  const connected = health?.wazuh_connected;

  return (
    <header className="topbar">
      <div className="topbar-left">
        <h1 className="topbar-title">{title}</h1>
        {subtitle && <p className="topbar-subtitle">{subtitle}</p>}
      </div>

      <div className="topbar-right">
        {/* Connection status */}
        <div className={`connection-status ${connected ? 'connected' : 'disconnected'}`}>
          {connected
            ? <><Wifi size={13} /> <span>Wazuh Connected</span></>
            : <><WifiOff size={13} /> <span>{health === null ? 'Connecting…' : 'Wazuh Unavailable'}</span></>
          }
        </div>

        {/* Last updated */}
        {lastUpdated && (
          <div className="topbar-meta">
            <Clock size={12} />
            <span>{formatRelative(lastUpdated)}</span>
          </div>
        )}

        {/* Refresh */}
        {onRefresh && (
          <button className="btn btn-ghost topbar-refresh" onClick={onRefresh} title="Refresh data">
            <RefreshCw size={13} />
            Refresh
          </button>
        )}
      </div>
    </header>
  );
}
