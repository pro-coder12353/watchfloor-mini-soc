# Watchfloor architecture

## Current prototype

The React frontend runs locally and displays a labelled sample dataset. Alert workflow edits, notes, cases, reports, and theme preference are stored in browser `localStorage`. The Wazuh manager status remains `Not connected` because the API and lab manager are not configured.

## Intended lab flow

1. Wazuh agents on the selected lab endpoints send events to the Wazuh manager running on Ubuntu Server in VirtualBox.
2. A local backend checks manager health and reads alerts and agent enrollment state.
3. The frontend uses the backend API for endpoint status, alert review, investigation records, and report drafts.

No manager address or credentials are hard-coded in the frontend. The VirtualBox network and manager setup will be documented after the local lab is configured.
