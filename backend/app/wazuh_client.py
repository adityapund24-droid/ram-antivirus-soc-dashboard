"""
Wazuh API client with token caching and automatic re-authentication.

Handles:
- JWT authentication with the Wazuh API
- Token caching and refresh
- Standardized error handling
- Request helper methods
"""
import httpx
import logging
import time
import asyncio
from typing import Any, Optional
from app.config import settings

logger = logging.getLogger("wazuh_client")

# Suppress InsecureRequestWarning when SSL verification is disabled (dev only)
if not settings.wazuh_verify_ssl:
    import warnings
    import urllib3
    urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)


class WazuhAuthError(Exception):
    """Raised when Wazuh authentication fails."""
    pass


class WazuhAPIError(Exception):
    """Raised when a Wazuh API call fails."""
    def __init__(self, status_code: int, message: str):
        self.status_code = status_code
        self.message = message
        super().__init__(f"Wazuh API error {status_code}: {message}")


class WazuhClient:
    """
    Async Wazuh API client with token lifecycle management.
    Designed to be used as a singleton via get_wazuh_client().
    """

    def __init__(self):
        self._token: Optional[str] = None
        self._token_acquired_at: float = 0
        self._lock = asyncio.Lock()
        self._base_url = settings.wazuh_url.rstrip("/")
        self._verify_ssl = settings.wazuh_verify_ssl

        if not self._verify_ssl:
            logger.warning(
                "DEV MODE: SSL verification is DISABLED. "
                "Enable WAZUH_VERIFY_SSL=true in production."
            )

    def _is_token_valid(self) -> bool:
        """Check if cached token is still within its TTL."""
        if not self._token:
            return False
        elapsed = time.monotonic() - self._token_acquired_at
        return elapsed < settings.token_ttl

    async def _authenticate(self) -> str:
        """
        Obtain a new JWT from the Wazuh API.
        Uses basic authentication on /security/user/authenticate.
        """
        url = f"{self._base_url}/security/user/authenticate"
        logger.info("Authenticating with Wazuh API at %s", url)

        try:
            async with httpx.AsyncClient(verify=self._verify_ssl, timeout=15.0) as client:
                resp = await client.post(
                    url,
                    auth=(settings.wazuh_username, settings.wazuh_password),
                )

            if resp.status_code == 200:
                data = resp.json()
                token = data.get("data", {}).get("token")
                if not token:
                    raise WazuhAuthError("No token in authentication response")
                logger.info("Successfully authenticated with Wazuh API")
                return token

            elif resp.status_code == 401:
                logger.error("Wazuh authentication failed: invalid credentials")
                raise WazuhAuthError("Invalid Wazuh credentials")

            else:
                logger.error(
                    "Wazuh authentication HTTP %d: %s",
                    resp.status_code,
                    resp.text[:200],
                )
                raise WazuhAuthError(
                    f"Authentication failed with HTTP {resp.status_code}"
                )

        except httpx.ConnectError as e:
            logger.error("Cannot connect to Wazuh at %s: %s", self._base_url, e)
            raise WazuhAuthError(f"Cannot connect to Wazuh: {e}")
        except httpx.TimeoutException as e:
            logger.error("Timeout connecting to Wazuh: %s", e)
            raise WazuhAuthError(f"Connection timeout: {e}")

    async def _get_token(self) -> str:
        """Return a valid token, re-authenticating if needed (thread-safe)."""
        async with self._lock:
            if not self._is_token_valid():
                self._token = await self._authenticate()
                self._token_acquired_at = time.monotonic()
            return self._token

    async def request(
        self,
        method: str,
        path: str,
        params: Optional[dict] = None,
        json: Optional[dict] = None,
        retry: bool = True,
    ) -> Any:
        """
        Make an authenticated request to the Wazuh API.

        Args:
            method: HTTP method (GET, POST, etc.)
            path: API path, e.g. "/agents"
            params: Query parameters
            json: Request body (for POST/PUT)
            retry: Whether to retry once after re-auth on 401

        Returns:
            Parsed JSON response
        """
        token = await self._get_token()
        url = f"{self._base_url}{path}"
        headers = {"Authorization": f"Bearer {token}"}

        try:
            async with httpx.AsyncClient(verify=self._verify_ssl, timeout=30.0) as client:
                resp = await client.request(
                    method,
                    url,
                    headers=headers,
                    params=params,
                    json=json,
                )

            if resp.status_code == 401 and retry:
                # Token may have expired early — force re-auth
                logger.info("Received 401, forcing token refresh")
                async with self._lock:
                    self._token = None
                return await self.request(method, path, params, json, retry=False)

            if resp.status_code not in (200, 201):
                logger.error(
                    "Wazuh API %s %s → HTTP %d: %s",
                    method,
                    path,
                    resp.status_code,
                    resp.text[:300],
                )
                raise WazuhAPIError(resp.status_code, resp.text[:300])

            return resp.json()

        except httpx.ConnectError as e:
            logger.error("Connection error for %s %s: %s", method, path, e)
            raise WazuhAPIError(503, f"Cannot reach Wazuh: {e}")
        except httpx.TimeoutException as e:
            logger.error("Timeout for %s %s: %s", method, path, e)
            raise WazuhAPIError(504, f"Wazuh request timeout: {e}")

    async def get(self, path: str, params: Optional[dict] = None) -> Any:
        """GET helper."""
        return await self.request("GET", path, params=params)

    async def ping(self) -> bool:
        """Check if Wazuh API is reachable and credentials are valid."""
        try:
            await self._get_token()
            return True
        except WazuhAuthError:
            return False


# Singleton instance
_client: Optional[WazuhClient] = None


def get_wazuh_client() -> WazuhClient:
    """Return the shared WazuhClient singleton."""
    global _client
    if _client is None:
        _client = WazuhClient()
    return _client
