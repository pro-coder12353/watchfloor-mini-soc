# Watchfloor — Mini SOC

Watchfloor is a local security operations dashboard for reviewing endpoint alerts, tracking investigations, and preparing incident reports. It is designed to connect to a Wazuh lab running in VirtualBox.

## Run the frontend

The current UI uses clearly labelled sample records. Wazuh and the backend are not connected yet.

Use Node.js 20.19+ or 22.12+ before installing the frontend dependencies.

```powershell
cd frontend
npm install
npm run dev
```

Vite prints a local address, normally `http://localhost:5173`. Open that address in a browser. The frontend has no paid services or AI API dependency. A network connection is needed for the initial npm install and the optional Archivo / IBM Plex Mono web fonts; system-font fallbacks are included.

## Current UI behavior

- Overview, Alerts, Endpoints, Cases, and Reports pages with light and dark themes.
- Alert search and severity/status filters; investigation status changes and notes save in the current browser.
- Endpoint records show enrollment and manager state separately. The sample records do not imply that an endpoint is enrolled.
- Cases can be drafted and moved through investigation states.
- Reports can be drafted and exported as Markdown.
- The manager status stays `Not connected` until a real health check is implemented.

Browser-local changes are stored in `localStorage`; they are demonstration state, not shared or server-backed records.

## Project layout

- `frontend/` — React + Vite web interface.
- `backend/` — reserved for the API, Wazuh connection, and persistent case data; implementation is the next build stage.
- `docs/` — setup guide, architecture, and demo steps.
- `deliverables/` — final report and screenshots.

No VM disks, operating-system installers, credentials, dependency folders, or `.env` files belong in the submission archive.

## Design

The approved Watchfloor UI is in [Figma](https://www.figma.com/design/h8RqBiuDwvfSkQUfPg6cNP/Mini-SOC-UI-Template?node-id=12-149). The frontend follows the approved light/dark palette, severity colors, workflow labels, and endpoint health layout.

