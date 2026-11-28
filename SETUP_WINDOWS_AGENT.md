# Windows Agent Enrolment Guide

Enrol your Windows machine as a **Wazuh Agent** so its security events appear in the SOC dashboard.

> **Prerequisite:** The Wazuh server must already be running on `192.168.56.10`.  
> See [`SETUP_VIRTUALBOX_WAZUH.md`](SETUP_VIRTUALBOX_WAZUH.md) first.

---

## Step 1 — Download the Windows Agent Installer

From the **Windows machine** you want to monitor:

1. Open: `https://packages.wazuh.com/4.x/windows/wazuh-agent-4.9.0-1.msi`  
   *(replace version with the latest 4.x matching your server — check [packages.wazuh.com](https://packages.wazuh.com/4.x/windows/))*

   **OR** — get the link from your Wazuh dashboard:
   - Open `https://192.168.56.10` in your browser
   - Go to **Agents → Deploy new agent**
   - Select **Windows**, fill in the server IP → it generates the full PowerShell command for you ✅

---

## Step 2 — Install the Agent (PowerShell — Run as Administrator)

Open **PowerShell as Administrator** and run:

```powershell
# Download installer
Invoke-WebRequest -Uri "https://packages.wazuh.com/4.x/windows/wazuh-agent-4.9.0-1.msi" `
  -OutFile "$env:TEMP\wazuh-agent.msi"

# Install — set WAZUH_MANAGER to your VM's host-only IP
msiexec.exe /i "$env:TEMP\wazuh-agent.msi" `
  WAZUH_MANAGER="192.168.56.10" `
  WAZUH_AGENT_NAME="Testing-Windows-01" `
  /qn
```

> Change `WAZUH_AGENT_NAME` to identify this machine (e.g., `Prof-Laptop`).

---

## Step 3 — Start the Agent Service

```powershell
NET START WazuhSvc
```

Verify it is running:
```powershell
Get-Service WazuhSvc
# Status should be "Running"
```

---

## Step 4 — Confirm Enrolment

On the **Wazuh server** (VM terminal):
```bash
sudo /var/ossec/bin/agent_control -l
```

You should see your Windows machine listed as **Active**.

Or check in the web dashboard: `https://192.168.56.10` → **Agents**.

---

## Step 5 — Verify in the SOC Dashboard

1. Start the Ram Antivirus backend and frontend (see [README.md](README.md))
2. Open `http://localhost:5173`
3. Go to **Agents** page — your Windows machine should appear
4. Wait 30–60 seconds for the first alerts to arrive

---

## Agent Configuration (Optional)

The agent config is at:
```
C:\Program Files (x86)\ossec-agent\ossec.conf
```

Useful things to enable:
- **Sysmon integration** — for detailed process/network events (great for MITRE coverage)
- **Vulnerability Detection** — enabled by default on the server side

---

## Uninstall Agent

```powershell
NET STOP WazuhSvc
msiexec.exe /x "$env:TEMP\wazuh-agent.msi" /qn
```

---

## Troubleshooting

| Problem | Solution |
|---|---|
| Agent shows as "Disconnected" | Check `WAZUH_MANAGER` IP; ensure port 1514/1515 not blocked by firewall |
| No alerts in dashboard | Give it 2–3 minutes; trigger an event (failed login, file change) |
| `msiexec` fails | Ensure PowerShell is running as Administrator |
| Agent not visible in `agent_control` | Check server firewall: `sudo ufw allow 1514; sudo ufw allow 1515` |
