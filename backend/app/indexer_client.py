from typing import Any

import httpx

from .settings import Settings, tls_verify_setting
from .wazuh_client import UpstreamNotConfigured, UpstreamUnavailable


class WazuhIndexerClient:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.base_url = settings.wazuh_indexer_url
        self.auth = (settings.wazuh_indexer_username, settings.wazuh_indexer_password)
        self.verify = tls_verify_setting(settings.wazuh_indexer_tls_verify, settings.wazuh_indexer_ca_cert)

    def _ensure_configured(self) -> None:
        if not self.settings.indexer_configured:
            raise UpstreamNotConfigured("Wazuh Indexer credentials are not configured.")

    async def health(self) -> dict[str, Any]:
        self._ensure_configured()
        try:
            async with httpx.AsyncClient(timeout=5.0, verify=self.verify, auth=self.auth) as client:
                response = await client.get(f"{self.base_url}/_cluster/health")
                response.raise_for_status()
                payload = response.json()
                if not isinstance(payload, dict):
                    raise ValueError("Unexpected indexer health response.")
                cluster_status = str(payload.get("status", "unknown")).lower()
                return {
                    "status": "connected" if cluster_status in {"green", "yellow"} else "degraded",
                    "cluster_status": cluster_status,
                    "message": "Wazuh Indexer responded.",
                }
        except (httpx.HTTPError, ValueError) as error:
            raise UpstreamUnavailable("Could not reach the Wazuh Indexer. Check its VM address, TLS, and credentials.") from error

    async def alerts(self, limit: int = 50) -> list[dict[str, Any]]:
        self._ensure_configured()
        query = {
            "size": max(1, min(limit, 200)),
            "sort": [{"timestamp": {"order": "desc", "unmapped_type": "date"}}],
            "query": {"match_all": {}},
        }
        try:
            async with httpx.AsyncClient(timeout=10.0, verify=self.verify, auth=self.auth) as client:
                response = await client.post(f"{self.base_url}/wazuh-alerts-*/_search", json=query)
                response.raise_for_status()
                payload = response.json()
                hits = payload.get("hits", {}).get("hits", [])
                return [self._map_alert(hit) for hit in hits if isinstance(hit, dict)]
        except (httpx.HTTPError, ValueError, TypeError, AttributeError) as error:
            raise UpstreamUnavailable("Could not read alerts from the Wazuh Indexer.") from error

    @staticmethod
    def _map_alert(hit: dict[str, Any]) -> dict[str, Any]:
        source = hit.get("_source") or {}
        if not isinstance(source, dict):
            source = {}
        rule = source.get("rule") or {}
        agent = source.get("agent") or {}
        decoder = source.get("decoder") or {}
        if not isinstance(rule, dict):
            rule = {}
        if not isinstance(agent, dict):
            agent = {}
        if not isinstance(decoder, dict):
            decoder = {}
        mitre = rule.get("mitre") or {}
        if not isinstance(mitre, dict):
            mitre = {}
        techniques = mitre.get("technique") or []
        if isinstance(techniques, str):
            techniques = [techniques]
        if not isinstance(techniques, list):
            techniques = []
        technique = ", ".join(str(item) for item in techniques[:3]) if techniques else "Not mapped"
        try:
            level = int(rule.get("level", 0))
        except (TypeError, ValueError):
            level = 0

        return {
            "id": str(hit.get("_id", "")),
            "title": str(rule.get("description", "Wazuh alert")),
            "host": str(agent.get("name") or agent.get("id") or "Unknown endpoint"),
            "severity": WazuhIndexerClient.severity_for_level(level),
            "severity_level": level,
            "status": "New",
            "time": str(source.get("timestamp") or source.get("@timestamp") or "Unknown time"),
            "rule": str(rule.get("id", "")),
            "source": str(source.get("location") or decoder.get("name") or "Wazuh"),
            "description": str(rule.get("description", "No rule description")),
            "technique": technique,
            "analyst": "Unassigned",
            "notes": "",
            "live": True,
        }

    @staticmethod
    def severity_for_level(level: int) -> str:
        if level >= 12:
            return "Critical"
        if level >= 8:
            return "High"
        if level >= 5:
            return "Medium"
        return "Low"
