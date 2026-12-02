# Watchfloor architecture

## Current implementation

The React frontend runs locally and uses a labelled sample dataset until the backend connects. When connected, it reads agent inventory from the Wazuh Manager API and alert records from the Wazuh Indexer. Manager and Indexer health are displayed separately. Alert workflow edits, notes, cases, reports, and theme preference are stored in browser `localStorage`; they are not server-backed.

## Intended lab flow

1. Wazuh agents on the selected lab endpoints send events to the Wazuh manager running on Ubuntu Server in VirtualBox.
2. The local FastAPI backend checks Manager and Indexer health, reads agent enrollment from the Wazuh API, and reads `wazuh-alerts-*` from the Indexer.
3. The frontend displays live agents and alerts when connected; otherwise it clearly labels its sample records. Analysts can locally track alert review, cases, and report drafts.

No manager address or credentials are hard-coded in application code. Local credentials belong only in the ignored `backend/.env` file. The API is read-only and does not issue active response commands.
