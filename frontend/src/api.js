/**
 * Frontend API client — communicates with our FastAPI backend.
 * The backend proxies all Wazuh requests, so credentials never touch the browser.
 */

const BASE = '/api';

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const res = await fetch(`${BASE}${path}`, {
      ...options,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });

    clearTimeout(timeout);

    if (!res.ok) {
      const text = await res.text().catch(() => 'Unknown error');
      let msg = text;
      try { msg = JSON.parse(text).detail || text; } catch {}
      throw new ApiError(res.status, msg);
    }

    return await res.json();
  } catch (err) {
    clearTimeout(timeout);
    if (err.name === 'AbortError') throw new ApiError(504, 'Request timed out');
    if (err instanceof ApiError) throw err;
    throw new ApiError(0, err.message || 'Network error');
  }
}

const get = (path, params = {}) => {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  ).toString();
  return request(qs ? `${path}?${qs}` : path);
};

export const api = {
  health: () => get('/health'),

  agents: (params) => get('/agents', params),

  alerts: (params) => get('/alerts', params),
  alertsSummary: () => get('/alerts/summary'),
  alertsTimeline: (hours) => get('/alerts/timeline', { hours }),

  fim: (params) => get('/fim', params),
  fimSummary: () => get('/fim/summary'),

  vulnerabilities: (params) => get('/vulnerabilities', params),

  mitre: () => get('/mitre'),

  sca: (params) => get('/sca', params),
  scaChecks: (agentId, policyId, params) =>
    get(`/sca/${agentId}/checks`, { policy_id: policyId, ...params }),

  reportSummary: () => get('/reports/summary'),
};

export { ApiError };
