# Backend

This folder is reserved for the local API that will connect Watchfloor to the Wazuh manager.

Planned responsibilities:

- Report manager health from a real connection check.
- Read enrolled agent and alert data from Wazuh.
- Persist case notes and report drafts outside the browser.

The backend is not implemented yet. Until it is, the frontend uses labelled records from `frontend/src/data/sampleData.js` and keeps demo edits in the current browser.
