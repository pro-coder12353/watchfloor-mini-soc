from dataclasses import dataclass
import os
from pathlib import Path
import ssl

from dotenv import load_dotenv


BACKEND_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(BACKEND_ROOT / ".env", override=False)


def _as_bool(value: str | None, default: bool = True) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    wazuh_api_url: str
    wazuh_api_username: str
    wazuh_api_password: str
    wazuh_api_tls_verify: bool
    wazuh_api_ca_cert: str
    wazuh_indexer_url: str
    wazuh_indexer_username: str
    wazuh_indexer_password: str
    wazuh_indexer_tls_verify: bool
    wazuh_indexer_ca_cert: str
    frontend_origins: tuple[str, ...]

    @property
    def manager_configured(self) -> bool:
        return all((self.wazuh_api_url, self.wazuh_api_username, self.wazuh_api_password))

    @property
    def indexer_configured(self) -> bool:
        return all((self.wazuh_indexer_url, self.wazuh_indexer_username, self.wazuh_indexer_password))


def get_settings() -> Settings:
    origins = os.getenv(
        "FRONTEND_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )
    return Settings(
        wazuh_api_url=os.getenv("WAZUH_API_URL", "").strip().rstrip("/"),
        wazuh_api_username=os.getenv("WAZUH_API_USERNAME", "").strip(),
        wazuh_api_password=os.getenv("WAZUH_API_PASSWORD", ""),
        wazuh_api_tls_verify=_as_bool(os.getenv("WAZUH_API_TLS_VERIFY")),
        wazuh_api_ca_cert=os.getenv("WAZUH_API_CA_CERT", "").strip(),
        wazuh_indexer_url=os.getenv("WAZUH_INDEXER_URL", "").strip().rstrip("/"),
        wazuh_indexer_username=os.getenv("WAZUH_INDEXER_USERNAME", "").strip(),
        wazuh_indexer_password=os.getenv("WAZUH_INDEXER_PASSWORD", ""),
        wazuh_indexer_tls_verify=_as_bool(os.getenv("WAZUH_INDEXER_TLS_VERIFY")),
        wazuh_indexer_ca_cert=os.getenv("WAZUH_INDEXER_CA_CERT", "").strip(),
        frontend_origins=tuple(origin.strip() for origin in origins.split(",") if origin.strip()),
    )


def tls_verify_setting(enabled: bool, ca_cert: str) -> bool | ssl.SSLContext:
    if ca_cert:
        return ssl.create_default_context(cafile=ca_cert)
    return enabled
