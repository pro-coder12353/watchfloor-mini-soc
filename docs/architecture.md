# Watchfloor architecture

## Current prototype

The React frontend runs locally and displays a labelled sample dataset. Alert workflow edits, notes, cases, reports, and theme preference are stored in browser `localStorage`. A separate FastAPI backend now exposes health, Wazuh agent, and alert endpoints. The manager and indexer remain `Not configured` until the Ubuntu VM is installed and the local `backend/.env` is filled in.

## Intended lab flow

1. Wazuh agents on the selected lab endpoints send events to the Wazuh manager running on Ubuntu Server in VirtualBox.
2. A local FastAPI backend checks manager health and reads alerts from `wazuh-alerts-*` and agent enrollment from the Wazuh API.
3. The frontend uses the backend API for endpoint status, alert review, investigation records, and report drafts.

No manager address or credentials are hard-coded in the frontend. The VirtualBox network and manager setup will be documented after the local lab is configured.
