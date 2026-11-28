"""
File Integrity Monitoring (FIM) route.
Queries Wazuh Indexer (OpenSearch, port 9200) index 'wazuh-alerts-4.x-*'
filtering on rule.groups = 'syscheck'.
"""
from fastapi import APIRouter, HTTPException, Query
from app.indexer_client import get_indexer_client, IndexerError, IndexerConnectionError
from typing import Optional, List, Dict, Any
import logging

logger = logging.getLogger("routes.fim")
router = APIRouter()


def _map_fim_hit(hit: dict) -> dict:
    """Map an OpenSearch syscheck alert to the frontend FIM schema."""
    src = hit.get("_source", {})
    syscheck = src.get("syscheck", {})
    agent = src.get("agent", {})
    rule = src.get("rule", {})

    event_type = syscheck.get("event", "modified")
    path = syscheck.get("path", "")

    return {
        "id": hit.get("_id", ""),
        "timestamp": src.get("timestamp", ""),
        "agent_id": agent.get("id", ""),
        "agent_name": agent.get("name", "unknown"),
        "agent_ip": agent.get("ip", ""),
        "file_path": path,
        "event_type": event_type,
        "size_before": syscheck.get("size_before"),
        "size_after": syscheck.get("size_after"),
        "md5": syscheck.get("md5_after") or syscheck.get("md5_before", ""),
        "sha1": syscheck.get("sha1_after") or syscheck.get("sha1_before", ""),
        "sha256": syscheck.get("sha256_after") or syscheck.get("sha256_before", ""),
        "rule_level": rule.get("level", 7),
    }


@router.get("/fim")
async def get_fim_events(
    agent_id: Optional[str] = Query(None),
    event_type: Optional[str] = Query(None, description="added, modified, deleted"),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
):
    """
    Return FIM events from OpenSearch alerts with rule.groups = 'syscheck'.
    """
    indexer = get_indexer_client()

    filters: List[Dict[str, Any]] = [
        {"term": {"rule.groups": "syscheck"}}
    ]

    if agent_id:
        filters.append({"term": {"agent.id": agent_id}})

    if event_type and event_type.lower() != "all":
        filters.append({"term": {"syscheck.event": event_type.lower()}})

    safe_limit = min(limit, 500)
    safe_offset = min(offset, 10000 - safe_limit) if offset + safe_limit > 10000 else offset
    if safe_offset < 0:
        safe_offset = 0

    body = {
        "from": safe_offset,
        "size": safe_limit,
        "sort": [{"timestamp": {"order": "desc"}}],
        "track_total_hits": True,
        "query": {"bool": {"filter": filters}},
    }

    try:
        res = await indexer.search("wazuh-alerts-4.x-*", body)
        hits_data = res.get("hits", {})
        total = hits_data.get("total", {}).get("value", 0)
        events = [_map_fim_hit(h) for h in hits_data.get("hits", [])]

        return {
            "events": events,
            "total": total,
            "limit": safe_limit,
            "offset": safe_offset,
        }

    except IndexerConnectionError as e:
        logger.error("FIM indexer connection error: %s", str(e))
        raise HTTPException(
            status_code=503,
            detail="Wazuh Indexer (OpenSearch) is unreachable at port 9200.",
        )
    except Exception as e:
        logger.error("FIM events error: %s", str(e))
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/fim/summary")
async def get_fim_summary():
    """
    Return FIM event counts by event type (added, modified, deleted)
    using terms aggregation on syscheck.event.
    """
    indexer = get_indexer_client()

    body = {
        "size": 0,
        "track_total_hits": True,
        "query": {
            "bool": {
                "filter": [
                    {"term": {"rule.groups": "syscheck"}}
                ]
            }
        },
        "aggs": {
            "events": {
                "terms": {
                    "field": "syscheck.event",
                    "size": 10,
                }
            }
        },
    }

    try:
        res = await indexer.search("wazuh-alerts-4.x-*", body)
        total = res.get("hits", {}).get("total", {}).get("value", 0)
        buckets = res.get("aggregations", {}).get("events", {}).get("buckets", [])

        summary = {"added": 0, "modified": 0, "deleted": 0, "total": total}
        for b in buckets:
            evt = b.get("key")
            if evt in summary:
                summary[evt] = b.get("doc_count", 0)

        return summary

    except IndexerConnectionError as e:
        logger.error("FIM summary connection error: %s", str(e))
        raise HTTPException(
            status_code=503,
            detail="Wazuh Indexer (OpenSearch) is unreachable at port 9200.",
        )
    except Exception as e:
        logger.error("FIM summary error: %s", str(e))
        raise HTTPException(status_code=500, detail=str(e))
