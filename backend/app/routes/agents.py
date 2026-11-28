"""Agents route — proxies Wazuh agent data with normalized response."""
from fastapi import APIRouter, HTTPException, Query
from app.wazuh_client import get_wazuh_client, WazuhAuthError, WazuhAPIError
from typing import Optional
import logging

logger = logging.getLogger("routes.agents")
router = APIRouter()


def _normalize_agent(raw: dict) -> dict:
    """Convert Wazuh agent object to our normalized format."""
    os_data = raw.get("os") or {}
    return {
        "agent_id": raw.get("id", ""),
        "name": raw.get("name", ""),
        "ip": raw.get("ip", ""),
        "status": raw.get("status", "").lower(),
        "os_name": os_data.get("name", ""),
        "os_platform": os_data.get("platform", ""),
        "os_version": os_data.get("version", ""),
        "wazuh_version": raw.get("version", ""),
        "last_keepalive": raw.get("lastKeepAlive", ""),
        "manager": raw.get("manager", ""),
        "group": raw.get("group", []),
        "date_add": raw.get("dateAdd", ""),
    }


@router.get("/agents")
async def get_agents(
    status: Optional[str] = Query(None, description="Filter by status: active, disconnected, pending, never_connected"),
    limit: int = Query(500, ge=1, le=1000),
):
    """Return a normalized list of Wazuh agents."""
    client = get_wazuh_client()

    # No 'select' param — let Wazuh return all fields to avoid invalid field errors
    params: dict = {"limit": limit}
    if status:
        params["status"] = status

    try:
        data = await client.get("/agents", params=params)
        raw_agents = data.get("data", {}).get("affected_items", [])
        # Skip the manager node (id 000)
        agents = [_normalize_agent(a) for a in raw_agents if a.get("id") != "000"]

        active = sum(1 for a in agents if a["status"] == "active")
        disconnected = sum(1 for a in agents if a["status"] == "disconnected")

        return {
            "agents": agents,
            "summary": {
                "total": len(agents),
                "active": active,
                "disconnected": disconnected,
                "pending": len(agents) - active - disconnected,
            },
        }

    except WazuhAuthError as e:
        logger.error("Auth error fetching agents: %s", e)
        raise HTTPException(status_code=401, detail=str(e))
    except WazuhAPIError as e:
        logger.error("API error fetching agents: %s", e.message)
        raise HTTPException(status_code=e.status_code, detail=e.message)
    except Exception as e:
        logger.error("Unexpected error fetching agents: %s", e)
        raise HTTPException(status_code=500, detail=str(e))
