"""
Wazuh Indexer (OpenSearch) client.
Communicates directly with OpenSearch on port 9200 using async HTTP requests.
All logging uses standard ASCII to avoid Windows cp1252 console encoding issues.
"""
import httpx
import logging
from typing import Any, Optional, Dict
from app.config import settings

logger = logging.getLogger("indexer_client")

# Suppress InsecureRequestWarning when SSL verification is disabled (dev only)
if not settings.indexer_verify_ssl:
    import urllib3
    urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)


class IndexerError(Exception):
    """Raised when the Wazuh Indexer returns an error status code."""
    def __init__(self, status_code: int, message: str):
        self.status_code = status_code
        self.message = message
        super().__init__(f"Indexer error {status_code}: {message}")


class IndexerConnectionError(Exception):
    """Raised when the Wazuh Indexer is unreachable."""
    pass


class IndexerClient:
    """Async OpenSearch/Wazuh Indexer client."""

    def __init__(self):
        self._base_url = settings.indexer_url.rstrip("/")
        self._username = settings.indexer_username
        self._password = settings.indexer_password
        self._verify_ssl = settings.indexer_verify_ssl

        if not self._verify_ssl:
            logger.warning(
                "DEV MODE: Indexer SSL verification is DISABLED. "
                "Enable INDEXER_VERIFY_SSL=true in production."
            )

    async def ping(self) -> bool:
        """Check if OpenSearch / Indexer is reachable."""
        try:
            async with httpx.AsyncClient(verify=self._verify_ssl, timeout=5.0) as client:
                resp = await client.get(
                    self._base_url,
                    auth=(self._username, self._password),
                )
                return resp.status_code == 200
        except Exception:
            return False

    async def search(
        self,
        index: str,
        body: Dict[str, Any],
        params: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """
        Execute an OpenSearch search query against /{index}/_search.

        Args:
            index: Target index pattern, e.g. 'wazuh-alerts-4.x-*'
            body: Query DSL payload
            params: Optional URL query parameters (e.g. ignore_unavailable=True)

        Returns:
            OpenSearch search response as dict.
        """
        url = f"{self._base_url}/{index}/_search"
        req_params = {"ignore_unavailable": "true"}
        if params:
            req_params.update(params)

        try:
            async with httpx.AsyncClient(verify=self._verify_ssl, timeout=30.0) as client:
                resp = await client.post(
                    url,
                    auth=(self._username, self._password),
                    json=body,
                    params=req_params,
                )

            if resp.status_code == 200:
                return resp.json()
            elif resp.status_code == 404:
                # Index not found or empty index pattern
                logger.warning("Indexer 404 for index %s: %s", index, resp.text[:150])
                return {"hits": {"total": {"value": 0, "relation": "eq"}, "hits": []}, "aggregations": {}}
            elif resp.status_code in (401, 403):
                logger.error("Indexer auth failed: status %d", resp.status_code)
                raise IndexerError(resp.status_code, "Indexer authentication failed. Check credentials in .env")
            else:
                logger.error("Indexer HTTP %d on %s: %s", resp.status_code, index, resp.text[:200])
                raise IndexerError(resp.status_code, resp.text[:200])

        except (httpx.ConnectError, httpx.TimeoutException) as e:
            logger.error("Cannot connect to Indexer at %s: %s", self._base_url, str(e))
            raise IndexerConnectionError(f"Cannot connect to Wazuh Indexer at {self._base_url}: {e}")
        except httpx.HTTPError as e:
            logger.error("Indexer HTTP communication error: %s", str(e))
            raise IndexerConnectionError(f"Indexer HTTP communication error: {e}")


_indexer_client: Optional[IndexerClient] = None


def get_indexer_client() -> IndexerClient:
    """Return the singleton IndexerClient instance."""
    global _indexer_client
    if _indexer_client is None:
        _indexer_client = IndexerClient()
    return _indexer_client

