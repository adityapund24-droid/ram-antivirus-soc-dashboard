"""Health check endpoint — verifies Wazuh API and Wazuh Indexer connectivity."""
from fastapi import APIRouter
from app.wazuh_client import get_wazuh_client, WazuhAuthError, WazuhAPIError
from app.indexer_client import get_indexer_client
import logging

logger = logging.getLogger("routes.health")
router = APIRouter()


@router.get("/health")
async def health_check():
    """
    Returns overall system health, Wazuh API and Indexer connectivity status.
    Called by the frontend header to show the connection indicator.
    """
    wazuh_client = get_wazuh_client()
    indexer_client = get_indexer_client()

    wazuh_connected = False
    indexer_connected = False
    version = "unknown"

    try:
        wazuh_connected = await wazuh_client.ping()
        if wazuh_connected:
            try:
                data = await wazuh_client.get("/manager/info")
                version = data.get("data", {}).get("api_version", "unknown")
            except Exception:
                pass
    except Exception as e:
        logger.warning("Health check wazuh error: %s", str(e))

    try:
        indexer_connected = await indexer_client.ping()
    except Exception as e:
        logger.warning("Health check indexer error: %s", str(e))

    status = "ok" if (wazuh_connected and indexer_connected) else "degraded" if (wazuh_connected or indexer_connected) else "error"
    msg = "Wazuh API and Indexer are reachable" if (wazuh_connected and indexer_connected) else (
        "Indexer unreachable" if not indexer_connected else "Wazuh API unreachable"
    )

    return {
        "status": status,
        "wazuh_connected": wazuh_connected,
        "indexer_connected": indexer_connected,
        "wazuh_api_version": version,
        "message": msg,
    }
