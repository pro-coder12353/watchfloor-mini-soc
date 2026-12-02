from typing import Any

import httpx

from .settings import Settings, tls_verify_setting


class UpstreamNotConfigured(Exception):
    pass


class UpstreamUnavailable(Exception):
    pass


class WazuhClient:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.base_url = settings.wazuh_api_url
        self.verify = tls_verify_setting(settings.wazuh_api_tls_verify, settings.wazuh_api_ca_cert)

    def _ensure_configured(self) -> None:
        if not self.settings.manager_configured:
            raise UpstreamNotConfigured("Wazuh Manager API credentials are not configured.")

    async def _token(self, client: httpx.AsyncClient) -> str:
        response = await client.post(
            f"{self.base_url}/security/user/authenticate?raw=true",
            auth=(self.settings.wazuh_api_username, self.settings.wazuh_api_password),
        )
        if response.is_error:
            raise UpstreamUnavailable("Wazuh Manager API authentication failed.")
        token = response.text.strip().strip('"')
        if not token:
            raise UpstreamUnavailable("Wazuh Manager API returned an empty token.")
        return token

    async def health(self) -> dict[str, Any]:
        self._ensure_configured()
        try:
            async with httpx.AsyncClient(timeout=5.0, verify=self.verify) as client:
                token = await self._token(client)
                headers = {"Authorization": f"Bearer {token}"}
                api_response = await client.get(f"{self.base_url}/", headers=headers)
                manager_response = await client.get(f"{self.base_url}/manager/status", headers=headers)
                api_response.raise_for_status()
                manager_response.raise_for_status()
                payload = api_response.json()
                data = payload.get("data", {}) if isinstance(payload, dict) else {}
                if not isinstance(data, dict):
                    data = {}
                return {
                    "status": "connected",
                    "message": "Wazuh Manager API responded.",
                    "api_version": data.get("api_version"),
                }
        except UpstreamUnavailable:
            raise
        except (httpx.HTTPError, ValueError) as error:
            raise UpstreamUnavailable("Could not reach the Wazuh Manager API. Check the VM address, TLS, and credentials.") from error

    async def agents(self, limit: int = 200) -> list[dict[str, Any]]:
        self._ensure_configured()
        try:
            async with httpx.AsyncClient(timeout=8.0, verify=self.verify) as client:
                token = await self._token(client)
                response = await client.get(
                    f"{self.base_url}/agents",
                    params={"limit": limit},
                    headers={"Authorization": f"Bearer {token}"},
                )
                response.raise_for_status()
                payload = response.json()
                data = payload.get("data", {}) if isinstance(payload, dict) else {}
                items = data.get("affected_items", []) if isinstance(data, dict) else []
                return [self._map_agent(agent) for agent in items if isinstance(agent, dict)]
        except UpstreamUnavailable:
            raise
        except (httpx.HTTPError, ValueError, TypeError) as error:
            raise UpstreamUnavailable("Could not read agents from the Wazuh Manager API.") from error

    @staticmethod
    def _map_agent(agent: dict[str, Any]) -> dict[str, Any]:
        operating_system = agent.get("os") or {}
        if not isinstance(operating_system, dict):
            operating_system = {}
        return {
            "id": str(agent.get("id", "")),
            "name": str(agent.get("name", "Unknown endpoint")),
            "ip": str(agent.get("ip", "")),
            "status": str(agent.get("status", "unknown")).lower(),
            "version": str(agent.get("version", "Not reported")),
            "last_keep_alive": agent.get("lastKeepAlive"),
            "os": {
                "name": str(operating_system.get("name", "Unknown OS")),
                "version": str(operating_system.get("version", "")),
            },
        }
