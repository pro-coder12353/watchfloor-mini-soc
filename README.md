# Watchfloor — Mini SOC

Watchfloor is a local security operations dashboard for reviewing endpoint alerts, tracking investigations, and preparing incident reports. It is designed to connect to a Wazuh lab running in VirtualBox.

## Run the frontend

The UI uses clearly labelled sample records when the backend or Wazuh services are unavailable. When the local backend reaches Wazuh, the alert queue and endpoint inventory switch to live Manager and Indexer data. Case and report drafts remain browser-local.

Use Node.js 20.19+ or 22.12+ before installing the frontend dependencies.

```powershell
cd frontend
npm install
npm run dev
```

Vite prints a local address, normally `http://localhost:5173`. Open that address in a browser. The frontend has no paid services or AI API dependency. A network connection is needed for the initial npm install and the optional Archivo / IBM Plex Mono web fonts; system-font fallbacks are included.

## Run the backend

In a second PowerShell terminal:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.lock
Copy-Item .env.example .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The API health endpoint is `http://127.0.0.1:8000/api/health`; interactive API docs are at `http://127.0.0.1:8000/docs`. Follow [the lab runbook](docs/lab-runbook.md) to add Wazuh connection values to the ignored `backend/.env` file.

## Current UI behavior

- Overview, Alerts, Endpoints, Cases, and Reports pages with light and dark themes.
- Alert search and severity/status filters; investigation status changes and notes save in the current browser.
- Endpoint inventory and status come from Wazuh when connected; sample records are explicitly labelled when it is unavailable.
- Cases can be drafted and moved through investigation states.
- Reports can be drafted and exported as Markdown.
- Manager and Indexer health comes from the backend. Alerts and agents use live API results when configured, and labelled sample records otherwise.

Browser-local changes are stored in `localStorage`; they are demonstration state, not shared or server-backed records.

## Project layout

- `frontend/` — React + Vite web interface.
- `backend/` — FastAPI health, Wazuh agent, and indexer alert API; case/report persistence is a later stage.
- `docs/` — architecture and lab setup runbook.
- `deliverables/` — final report and screenshots.

No VM disks, operating-system installers, credentials, dependency folders, or `.env` files belong in the submission archive.

## Design

The approved Watchfloor UI is in [Figma](https://www.figma.com/design/h8RqBiuDwvfSkQUfPg6cNP/Mini-SOC-UI-Template?node-id=12-149). The frontend follows the approved light/dark palette, severity colors, workflow labels, and endpoint health layout.

