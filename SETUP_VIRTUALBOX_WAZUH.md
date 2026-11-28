# VirtualBox + Wazuh Server Setup Guide

This guide walks through installing a **Wazuh all-in-one server** in VirtualBox on a Windows host.  
When complete you will have a VM reachable at `192.168.56.10` from your host machine.

---

## What you are setting up

```
Windows Host machine
  └── VirtualBox (Hypervisor)
        └── Ubuntu 22.04 VM  (192.168.56.10)
              ├── Wazuh Manager   (port 55000)
              ├── Wazuh Indexer   (port 9200)   ← OpenSearch
              └── Wazuh Dashboard (port 443)    ← web UI
```

---

## Step 1 — Install VirtualBox

1. Download **VirtualBox 7.0+** from [virtualbox.org/wiki/Downloads](https://www.virtualbox.org/wiki/Downloads)
2. Run the installer with default settings
3. Also install the **VirtualBox Extension Pack** (same downloads page) — needed for USB 2.0 and other features

---

## Step 2 — Download the Wazuh OVA

Download the pre-built Wazuh virtual appliance (OVA):

```
https://packages.wazuh.com/4.x/vm/wazuh-4.9.0.ova
```

> Replace `4.9.0` with the latest 4.x version shown at [documentation.wazuh.com](https://documentation.wazuh.com/current/deployment-options/virtual-machine/virtual-machine.html)

File size is approximately 4–5 GB — keep it somewhere with enough disk space.

---

## Step 3 — Import the OVA into VirtualBox

1. Open VirtualBox → **File → Import Appliance**
2. Select the downloaded `.ova` file → click **Next**
3. Review settings:
   - RAM: set to **at least 4 GB** (8 GB recommended)
   - CPU: at least 2 vCPUs
4. Click **Import** and wait (2–5 minutes)

---

## Step 4 — Configure Network Adapters

The VM needs **two** network adapters:

### Adapter 1 — NAT (internet access for the VM)
1. Select the VM → **Settings → Network → Adapter 1**
2. Enable: ✅  
3. Attached to: **NAT**

### Adapter 2 — Host-Only (lets your host talk to the VM)
1. **Adapter 2** tab
2. Enable: ✅  
3. Attached to: **Host-Only Adapter**
4. Name: `VirtualBox Host-Only Ethernet Adapter` (the default one)

> **Why Host-Only?** NAT alone lets the VM reach the internet but your host cannot reach the VM. Host-Only creates a private network between host and VM.

### Create the Host-Only network (if it doesn't exist)

In VirtualBox menu: **File → Host Network Manager → Create**

| Setting | Value |
|---|---|
| IPv4 Address | `192.168.56.1` |
| IPv4 Network Mask | `255.255.255.0` |
| DHCP Server | Enable, Lower `192.168.56.100`, Upper `192.168.56.200` |

---

## Step 5 — Set a Static IP on the VM

By default the VM gets a DHCP address. We pin it to `192.168.56.10` so the dashboard config never changes.

1. **Start the VM** → log in:
   - Username: `wazuh-user`
   - Password: `wazuh` (change this immediately)

2. Find the host-only interface name:
   ```bash
   ip link show
   ```
   Look for `enp0s8` or similar (not `lo`, not `enp0s3` which is NAT).

3. Create/edit the netplan config:
   ```bash
   sudo nano /etc/netplan/01-host-only.yaml
   ```

   Paste (replace `enp0s8` with your actual interface name):
   ```yaml
   network:
     version: 2
     ethernets:
       enp0s8:
         dhcp4: false
         addresses:
           - 192.168.56.10/24
   ```

4. Apply:
   ```bash
   sudo netplan apply
   ```

5. Verify:
   ```bash
   ip addr show enp0s8
   # Should show 192.168.56.10
   ```

6. Test from your **Windows host**:
   ```powershell
   ping 192.168.56.10
   ```

---

## Step 6 — Verify Wazuh Services

On the VM:
```bash
sudo systemctl status wazuh-manager
sudo systemctl status wazuh-indexer
sudo systemctl status wazuh-dashboard
```

All three should show **active (running)**.

If any is stopped:
```bash
sudo systemctl start wazuh-manager wazuh-indexer wazuh-dashboard
```

---

## Step 7 — Retrieve Default Credentials

### Wazuh API (port 55000) — used by the dashboard backend

The `wazuh-wui` service account password is set during installation.  
To reset it, on the VM run:

```bash
sudo /var/ossec/bin/wazuh-passwords-tool.sh -u wazuh-wui -p <new-password>
```

Or read the auto-generated one:
```bash
sudo cat /etc/wazuh-indexer/opensearch-security/internal_users.yml | grep -A2 wazuh-wui
```

### Wazuh Indexer / OpenSearch (port 9200) — admin user

```bash
sudo cat /etc/wazuh-indexer/opensearch-security/internal_users.yml | grep -A5 "admin:"
```

The default admin password is usually found in `/etc/wazuh-indexer/opensearch-security/internal_users.yml` as a bcrypt hash — to get the **plain-text** default password, check the OVA release notes or reset it:

```bash
sudo /usr/share/wazuh-indexer/plugins/opensearch-security/tools/securityadmin.sh \
  -cd /etc/wazuh-indexer/opensearch-security \
  -icl -nhnv \
  -cacert /etc/wazuh-indexer/certs/root-ca.pem \
  -cert /etc/wazuh-indexer/certs/admin.pem \
  -key /etc/wazuh-indexer/certs/admin-key.pem \
  -h 192.168.56.10
```

> For the Wazuh 4.x OVA, the default admin password for the indexer is usually **`admin`** (shown at first boot). Record it immediately.

### Wazuh Web Dashboard (HTTPS port 443)

Open in browser: `https://192.168.56.10`  
Default: username `admin`, password `admin` (or what was shown at first boot).

---

## Step 8 — Test Connectivity from Host

Run these from PowerShell on your Windows host:

```powershell
# 1. Wazuh API (should return a JSON token or 401)
Invoke-WebRequest -Uri "https://192.168.56.10:55000" -SkipCertificateCheck

# 2. OpenSearch (should return cluster info JSON)
Invoke-WebRequest -Uri "https://192.168.56.10:9200" -SkipCertificateCheck -Credential (Get-Credential)

# 3. Web Dashboard
Start-Process "https://192.168.56.10"
```

---

## Troubleshooting

| Problem | Solution |
|---|---|
| Cannot ping `192.168.56.10` | Check Host-Only adapter is enabled on VM; re-run `netplan apply` |
| Port 55000 / 9200 refused | Run `sudo systemctl start wazuh-manager wazuh-indexer` on VM |
| Web dashboard unreachable | `sudo systemctl start wazuh-dashboard` |
| OVA import fails | Check disk has 20+ GB free; try downloading OVA again |
| VM boots to grub rescue | Allocate at least 4 GB RAM and 2 CPUs before import |

---

## Next Step

Once the VM is running and reachable at `192.168.56.10`, follow:

➡️ [`SETUP_WINDOWS_AGENT.md`](SETUP_WINDOWS_AGENT.md) — enrol your Windows machine as an agent  
➡️ [`README.md`](README.md) — start the dashboard
