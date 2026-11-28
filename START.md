# Ram Antivirus — Quick Start Cheat Sheet

## First time only

```powershell
# 1. Backend dependencies
cd testing-dashboard\backend
pip install -r requirements.txt

# 2. Frontend dependencies
cd ..\frontend
npm install
```

## Every time — 3 terminals

### Terminal 1 — Backend

```powershell
cd testing-dashboard\backend
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Expected output: `Uvicorn running on http://0.0.0.0:8000`

### Terminal 2 — Frontend

```powershell
cd testing-dashboard\frontend
npm run dev
```

Expected output: `VITE ready → Local: http://localhost:5173/`

### Terminal 3 — Public tunnel (optional, share with anyone)

```powershell
cloudflared tunnel --url http://localhost:5173
```

The tunnel URL is printed in the output, e.g.:
`https://something-random.trycloudflare.com`

---

## Health check

```powershell
Invoke-RestMethod http://localhost:8000/api/health | ConvertTo-Json
```

Expected:
```json
{
  "status": "ok",
  "wazuh_connected": true,
  "indexer_connected": true
}
```

## URLs

| URL | Description |
|---|---|
| `http://localhost:5173` | SOC Dashboard |
| `http://localhost:8000/docs` | Backend Swagger API |
| `https://192.168.56.10` | Wazuh Web Dashboard |
