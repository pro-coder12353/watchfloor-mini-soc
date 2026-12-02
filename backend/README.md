# Watchfloor API

This local FastAPI service is the boundary between the browser and the VirtualBox Wazuh stack. It makes read-only calls to the Wazuh Manager API and Wazuh Indexer, the OpenSearch-based component in the Wazuh stack. Wazuh credentials stay in this backend and are never sent to the browser.

## Start it on Windows

Open PowerShell in `backend/`:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.lock
Copy-Item .env.example .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The health endpoint is `http://127.0.0.1:8000/api/health`; interactive API documentation is at `http://127.0.0.1:8000/docs`.

The frontend's Vite server proxies `/api` requests to this local service. If the API is stopped or Wazuh is not configured, the UI continues to use its labelled sample records.

## Configure Wazuh

After the Ubuntu VM is installed and its VirtualBox network is configured, set the manager API and indexer URLs and credentials in `.env`. The example values are blank because the VM address is not known yet. Keep TLS verification enabled and provide a CA certificate path when needed. Do not commit `.env`, passwords, generated Wazuh credentials, or captured endpoint logs.

The API currently provides:

- `GET /api/health` — backend, manager API, and indexer connection state.
- `GET /api/wazuh/agents` — live agent inventory.
- `GET /api/alerts` — recent alerts from `wazuh-alerts-*`, mapped to Watchfloor severity labels.
- `GET /health` — API process health.

Alert severity mapping is documented in `app/indexer_client.py`: Wazuh levels 12–15 are Critical, 8–11 High, 5–7 Medium, and 0–4 Low. This is a display grouping for the project, not a change to Wazuh rules.

The API does not send active response commands or modify Wazuh configuration. Case and report persistence will be added in a later milestone.
