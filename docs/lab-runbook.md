# Watchfloor local Wazuh lab runbook

This runbook connects the Windows-hosted Watchfloor app to the Wazuh lab in VirtualBox. It uses the host-only address already assigned to the Ubuntu manager: `192.168.56.101`.

## 1. Start the lab machines

Start the Ubuntu Wazuh VM. Start Kali when endpoint events are needed. The Windows evaluation VM is optional for the core demo; leave it powered off while running Wazuh and Kali together if the host is short on memory.

In the Ubuntu VM, confirm the services are ready:

```bash
sudo systemctl is-active wazuh-manager wazuh-indexer wazuh-dashboard
```

Each service should print `active`. Wazuh dashboard availability can also be checked from the host browser at `https://192.168.56.101`.

## 2. Retrieve generated credentials privately

The Wazuh installation assistant stores generated credentials in `wazuh-passwords.txt` inside `wazuh-install-files.tar`. On Ubuntu, locate the archive and print the password file in the VM terminal:

```bash
sudo find /home/socadmin -maxdepth 3 -name wazuh-install-files.tar -print
sudo tar -O -xvf /home/socadmin/wazuh-install-files.tar wazuh-install-files/wazuh-passwords.txt
```

Use the `wazuh` account password for the Manager API and the `admin` password for the Indexer. Keep the output private: do not paste passwords into chat, screenshots, Git, or the submitted archive. If `find` reports a different archive path, substitute that path in the `tar` command.

## 3. Configure the backend

From PowerShell at the repository root:

```powershell
cd backend
Copy-Item .env.example .env
notepad .env
```

Fill in these values in `backend/.env`, using the generated passwords from the previous step:

```dotenv
WAZUH_API_URL=https://192.168.56.101:55000
WAZUH_API_USERNAME=wazuh
WAZUH_API_PASSWORD=YOUR_WAZUH_API_PASSWORD
WAZUH_API_TLS_VERIFY=false
WAZUH_API_CA_CERT=

WAZUH_INDEXER_URL=https://192.168.56.101:9200
WAZUH_INDEXER_USERNAME=admin
WAZUH_INDEXER_PASSWORD=YOUR_INDEXER_ADMIN_PASSWORD
WAZUH_INDEXER_TLS_VERIFY=false
WAZUH_INDEXER_CA_CERT=
```

The `false` TLS verification setting is for this isolated, host-only coursework lab, which uses the Wazuh installer’s self-signed certificates. Do not expose these services to the public internet. For a trusted certificate, leave verification enabled and set the appropriate CA certificate path instead. `.env` is excluded by `.gitignore`.

## 4. Start and confirm Watchfloor

In the same PowerShell window, start the backend:

```powershell
if (-not (Test-Path .venv)) { python -m venv .venv }
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.lock
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Open a second PowerShell window at the repository root and start the frontend:

```powershell
cd frontend
npm run dev
```

Open the Vite URL, normally `http://localhost:5173`. To check backend connectivity without revealing credentials, run this in PowerShell:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health | ConvertTo-Json -Depth 5
```

Look for `connected` under both `wazuh_manager` and `wazuh_indexer`. The UI refreshes its health, agent, and alert data every 30 seconds. Live alerts come from the Indexer; the UI labels sample records when the live source is unavailable. The Wazuh API and Indexer endpoints used here are documented by [Wazuh](https://documentation.wazuh.com/current/user-manual/api/getting-started.html) and its [installation assistant](https://documentation.wazuh.com/current/deployment-options/offline-installation/installation-assistant.html).

## 5. Safe demo scope

Use only benign activity on the VMs you own. The app reads Wazuh agent and alert data; it does not execute commands on endpoints or trigger active response. Case states, notes, and report drafts are browser-local and are not written back to Wazuh.
