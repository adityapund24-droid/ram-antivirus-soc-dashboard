# Ram Antivirus — SOC Dashboard

A professional **Security Operations Center (SOC) dashboard** built on top of [Wazuh](https://wazuh.com/).  
Visualises real-time alerts, file integrity events, vulnerabilities, MITRE ATT&CK coverage, and agent status — all from a clean React UI backed by a FastAPI proxy.

---

## Quick navigation

| Document | Purpose |
|---|---|
| **This file** | Project overview, quick start, API reference |
| [`SETUP_VIRTUALBOX_WAZUH.md`](SETUP_VIRTUALBOX_WAZUH.md) | Full VirtualBox + Wazuh server installation guide |
| [`SETUP_WINDOWS_AGENT.md`](SETUP_WINDOWS_AGENT.md) | Enrolling a Windows machine as a Wazuh agent |
| [`START.md`](START.md) | One-line commands to run the dashboard |

---

## Architecture

```
Browser  ──→  React / Vite  (port 5173)
                   │  /api/*  proxy
                   ▼
           FastAPI Backend  (port 8000)
                   │
         ┌─────────┴─────────┐
         ▼                   ▼
  Wazuh API :55000     Wazuh Indexer :9200
  (agent list,         (alerts, FIM, MITRE,
   agent status)        vulnerabilities)
         │
   VirtualBox VM  ←  Windows Agent (enrolled)
   Ubuntu 22.04
   IP: 192.168.56.10  (Host-Only Adapter)
```

---

## Prerequisites

| Tool | Minimum version | Install |
|---|---|---|
| Python | 3.10+ | [python.org](https://www.python.org/downloads/) |
| Node.js | 18+ | [nodejs.org](https://nodejs.org/) |
| Git | any | [git-scm.com](https://git-scm.com/) |
| VirtualBox | 7.0+ | [virtualbox.org](https://www.virtualbox.org/) — **only needed for Wazuh server** |
| Wazuh OVA | 4.x | Download link in `SETUP_VIRTUALBOX_WAZUH.md` |

---

## Clone & Run (all platforms)

### 1 · Clone the repository

```bash
git clone https://github.com/adityapund24-droid/ram-antivirus-soc-dashboard.git
cd ram-antivirus-soc-dashboard
```

### 2 · Configure the backend

```bash
cd backend

# Copy the template — then edit .env with real values
cp .env.example .env      # Windows: copy .env.example .env
notepad .env              # or any text editor
```

Fill in these values in `.env`:

```
WAZUH_URL=https://192.168.56.10:55000      ← your VM's host-only IP
WAZUH_USERNAME=wazuh-wui
WAZUH_PASSWORD=<your wazuh-wui password>
WAZUH_VERIFY_SSL=false

INDEXER_URL=https://192.168.56.10:9200
INDEXER_USERNAME=admin
INDEXER_PASSWORD=<your indexer admin password>
INDEXER_VERIFY_SSL=false
```

> **Finding your passwords:** See `SETUP_VIRTUALBOX_WAZUH.md` → "Default credentials".

### 3 · Start the backend

```bash
# From the backend/ folder:
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 4 · Start the frontend

```bash
# Open a NEW terminal window, from the frontend/ folder:
cd ../frontend
npm install        # first time only
npm run dev
```

### 5 · Open the dashboard

```
http://localhost:5173
```

API docs (Swagger UI):
```
http://localhost:8000/docs
```

---

## Environment Variables

All variables live in `backend/.env` (never committed to git).

| Variable | Example value | Description |
|---|---|---|
| `WAZUH_URL` | `https://192.168.56.10:55000` | Wazuh Manager REST API URL |
| `WAZUH_USERNAME` | `wazuh-wui` | Wazuh API service account |
| `WAZUH_PASSWORD` | *(set in .env)* | Wazuh API password |
| `WAZUH_VERIFY_SSL` | `false` | Set `true` in production |
| `INDEXER_URL` | `https://192.168.56.10:9200` | Wazuh Indexer (OpenSearch) URL |
| `INDEXER_USERNAME` | `admin` | OpenSearch admin user |
| `INDEXER_PASSWORD` | *(set in .env)* | OpenSearch admin password |
| `INDEXER_VERIFY_SSL` | `false` | Set `true` in production |
| `TOKEN_TTL` | `800` | Wazuh JWT token cache lifetime (s) |
| `BACKEND_PORT` | `8000` | Backend listening port |

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Wazuh + Indexer connectivity check |
| GET | `/api/agents` | List all enrolled agents |
| GET | `/api/alerts` | Paginated alerts (`limit`, `offset`, `severity`, `range`) |
| GET | `/api/alerts/summary` | Alert counts by severity |
| GET | `/api/alerts/timeline` | Hourly alert buckets |
| GET | `/api/fim` | File Integrity Monitoring events |
| GET | `/api/fim/summary` | FIM event type counts |
| GET | `/api/vulnerabilities/{agent_id}` | CVEs for an agent |
| GET | `/api/mitre` | MITRE ATT&CK tactic/technique breakdown |
| GET | `/api/threat-hunting` | Free-text search over all alerts |
| GET | `/api/sca` | Security Configuration Assessment |
| GET | `/api/reports/summary` | Full security summary report |

---

## Features

- 🛡️ **Overview** — KPI cards, alert timeline, top rules, agent health
- 👥 **Agents** — Inventory with OS, version, last-seen, IP, status
- 🚨 **Alerts** — Live stream with severity filter, time-range selector, 15s auto-refresh
- 📁 **File Integrity Monitoring** — Added / Modified / Deleted with path drill-down
- 🔓 **Vulnerabilities** — CVE list per agent with CVSS scores
- 🗡️ **MITRE ATT&CK** — Tactic/technique heatmap from real alert data
- 🔍 **Threat Hunting** — Free-text query across the entire alert index
- 📋 **Security Assessment** — SCA policy results with score bars
- 📊 **Reports** — Summary export (JSON)

---

## Project Structure

```
ram-antivirus-soc-dashboard/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app entry point
│   │   ├── config.py            # Pydantic settings (reads .env)
│   │   ├── wazuh_client.py      # Wazuh REST API client
│   │   ├── indexer_client.py    # OpenSearch/Indexer client
│   │   └── routes/
│   │       ├── agents.py
│   │       ├── alerts.py
│   │       ├── fim.py
│   │       ├── mitre.py
│   │       ├── vulnerabilities.py
│   │       ├── threat_hunting.py
│   │       ├── sca.py
│   │       └── reports.py
│   ├── .env.example             # Template — copy to .env and fill in
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── pages/               # One file per dashboard page
│   │   ├── components/          # Shared UI components
│   │   ├── api.js               # Axios base URL + all API calls
│   │   └── App.jsx              # Routing
│   ├── public/logo.png          # Ram Antivirus shield logo
│   ├── vite.config.js           # Vite + /api proxy config
│   └── package.json
├── SETUP_VIRTUALBOX_WAZUH.md    # VirtualBox + Wazuh install guide
├── SETUP_WINDOWS_AGENT.md       # Windows agent enrolment guide
├── START.md                     # Quick start cheat-sheet
└── README.md                    # This file
```

---

## Security Notes

- Credentials live **only** in `backend/.env` — never in source code
- The browser never sees Wazuh credentials (all API calls go through the backend proxy)
- SSL verification is disabled by default for the self-signed development certificate
- Enable `WAZUH_VERIFY_SSL=true` and `INDEXER_VERIFY_SSL=true` with a real certificate in production

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `ModuleNotFoundError: No module named 'app'` | Run uvicorn **from inside** the `backend/` folder |
| Health check shows `wazuh_connected: false` | Check VM is running; check `WAZUH_URL` and password in `.env` |
| `indexer_connected: false` | Check port 9200 is reachable; verify `INDEXER_PASSWORD` |
| Alerts page shows 0 results | Confirm Wazuh has ingested events (check `https://<VM-IP>` dashboard) |
| `UnicodeEncodeError` on Windows | Backend now uses ASCII-only logging — update from latest commit |
| Frontend shows blank page | Run `npm install` first; check Vite proxy target in `vite.config.js` |

---

## License

MIT — free to use, modify and distribute with attribution.
