"""
Security Configuration Assessment (SCA) route.
Uses Wazuh /sca/{agent_id} endpoint.
"""
from fastapi import APIRouter, HTTPException, Query
from app.wazuh_client import get_wazuh_client, WazuhAuthError, WazuhAPIError
from typing import Optional
import logging

logger = logging.getLogger("routes.sca")
router = APIRouter()


@router.get("/sca")
async def get_sca(
    agent_id: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500),
):
    """Return SCA scan results for all agents or a specific agent."""
    client = get_wazuh_client()

    try:
        # Determine agents to query
        if agent_id:
            agent_ids = [(agent_id, "")]
        else:
            agents_data = await client.get("/agents", params={"limit": 100})
            agent_list = agents_data.get("data", {}).get("affected_items", [])
            agent_ids = [(a["id"], a.get("name", "")) for a in agent_list if a.get("id") != "000"]

        all_policies = []
        for aid, aname in agent_ids:
            try:
                data = await client.get(f"/sca/{aid}", params={"limit": limit})
                policies = data.get("data", {}).get("affected_items", [])
                for p in policies:
                    all_policies.append({
                        "agent_id": aid,
                        "agent_name": aname,
                        "policy_id": p.get("policy_id", ""),
                        "name": p.get("name", ""),
                        "description": p.get("description", ""),
                        "score": p.get("score", 0),
                        "pass": p.get("pass", 0),
                        "fail": p.get("fail", 0),
                        "invalid": p.get("invalid", 0),
                        "total_checks": p.get("total_checks", 0),
                        "hash_file": p.get("hash_file", ""),
                        "end_scan": p.get("end_scan", ""),
                        "start_scan": p.get("start_scan", ""),
                    })
            except WazuhAPIError as e:
                logger.warning("No SCA data for agent %s: %s", aid, e.message)

        return {"policies": all_policies, "total": len(all_policies)}

    except WazuhAuthError as e:
        raise HTTPException(status_code=401, detail=str(e))
    except Exception as e:
        logger.error("Error fetching SCA data: %s", e)
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/sca/{agent_id}/checks")
async def get_sca_checks(
    agent_id: str,
    policy_id: Optional[str] = Query(None),
    result: Optional[str] = Query(None, description="passed, failed, not applicable"),
    limit: int = Query(200, ge=1, le=500),
):
    """Return SCA check details for a specific agent and policy."""
    client = get_wazuh_client()
    try:
        params = {"limit": limit}
        if policy_id:
            params["policy_id"] = policy_id
        if result:
            params["result"] = result

        data = await client.get(f"/sca/{agent_id}/checks/{policy_id or ''}", params=params)
        checks = data.get("data", {}).get("affected_items", [])

        return {
            "checks": [
                {
                    "id": c.get("id", ""),
                    "title": c.get("title", ""),
                    "description": c.get("description", ""),
                    "result": c.get("result", ""),
                    "reason": c.get("reason", ""),
                    "command": c.get("command", ""),
                    "rationale": c.get("rationale", ""),
                    "remediation": c.get("remediation", ""),
                    "file": c.get("file", []),
                    "condition": c.get("condition", ""),
                }
                for c in checks
            ],
            "total": data.get("data", {}).get("total_affected_items", len(checks)),
        }
    except WazuhAuthError as e:
        raise HTTPException(status_code=401, detail=str(e))
    except WazuhAPIError as e:
        raise HTTPException(status_code=e.status_code, detail=e.message)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
