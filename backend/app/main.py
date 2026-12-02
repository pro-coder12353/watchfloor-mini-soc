import asyncio
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .indexer_client import WazuhIndexerClient
from .settings import get_settings
from .wazuh_client import UpstreamNotConfigured, UpstreamUnavailable, WazuhClient


settings = get_settings()
manager_client = WazuhClient(settings)
indexer_client = WazuhIndexerClient(settings)

app = FastAPI(
    title="Watchfloor API",
    description="Local, read-only connection to Wazuh Manager and its OpenSearch-based indexer.",
    version="0.1.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.frontend_origins),
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"],
)


async def component_health(client: Any, configured: bool, label: str) -> dict[str, str]:
    if not configured:
        return {"status": "not_configured", "message": f"{label} credentials are not configured."}
    try:
        return await client.health()
    except UpstreamNotConfigured as error:
        return {"status": "not_configured", "message": str(error)}
    except UpstreamUnavailable as error:
        return {"status": "unreachable", "message": str(error)}


@app.get("/", tags=["system"])
async def root() -> dict[str, str]:
    return {"service": "Watchfloor API", "docs": "/docs"}


@app.get("/health", tags=["system"])
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/health", tags=["system"])
async def integration_health() -> dict[str, Any]:
    manager, indexer = await asyncio.gather(
        component_health(manager_client, settings.manager_configured, "Wazuh Manager API"),
        component_health(indexer_client, settings.indexer_configured, "Wazuh Indexer"),
    )
    live = manager["status"] == "connected" and indexer["status"] == "connected"
    return {
        "api": {"status": "ok"},
        "data_mode": "live" if live else "sample",
        "components": {
            "wazuh_manager": manager,
            "wazuh_indexer": indexer,
        },
    }


@app.get("/api/wazuh/agents", tags=["wazuh"])
async def list_agents(limit: int = Query(default=200, ge=1, le=500)) -> dict[str, Any]:
    try:
        items = await manager_client.agents(limit=limit)
    except UpstreamNotConfigured as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except UpstreamUnavailable as error:
        raise HTTPException(status_code=502, detail=str(error)) from error
    return {"data_mode": "live", "count": len(items), "items": items}


@app.get("/api/alerts", tags=["wazuh"])
async def list_alerts(limit: int = Query(default=50, ge=1, le=200)) -> dict[str, Any]:
    try:
        items = await indexer_client.alerts(limit=limit)
    except UpstreamNotConfigured as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except UpstreamUnavailable as error:
        raise HTTPException(status_code=502, detail=str(error)) from error
    return {"data_mode": "live", "count": len(items), "items": items}
