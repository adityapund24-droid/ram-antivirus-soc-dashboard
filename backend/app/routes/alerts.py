"""
Alerts route — queries the Wazuh Indexer (OpenSearch, port 9200) index 'wazuh-alerts-4.x-*'.
Provides real security alerts including Windows event logs, syscheck, PAM, authentication, etc.
"""
from fastapi import APIRouter, HTTPException, Query
from app.indexer_client import get_indexer_client, IndexerError, IndexerConnectionError
from typing import Optional, List, Dict, Any
import logging

logger = logging.getLogger("routes.alerts")
router = APIRouter()

SEVERITY_LEVEL_RANGES = {
    "critical": {"gte": 12},
    "high": {"gte": 8, "lte": 11},
    "medium": {"gte": 4, "lte": 7},
    "low": {"gte": 0, "lte": 3},
}

TIME_RANGE_MAP = {
    "1h": "now-1h",
    "24h": "now-24h",
    "7d": "now-7d",
    "30d": "now-30d",
}


def _get_severity(level: int) -> str:
    """Map numeric Wazuh rule.level to severity string."""
    if level >= 12:
        return "critical"
    elif level >= 8:
        return "high"
    elif level >= 4:
        return "medium"
    return "low"


def _map_alert_hit(hit: dict) -> dict:
    """Map OpenSearch alert hit to the frontend schema."""
    src = hit.get("_source", {})
    rule = src.get("rule", {})
    agent = src.get("agent", {})
    decoder = src.get("decoder", {})
    mitre = rule.get("mitre", {})

    level = rule.get("level", 0)
    severity = _get_severity(level)

    # Full log fallback to data.win.system.message if full_log missing
    full_log = src.get("full_log")
    if not full_log:
        win_msg = src.get("data", {}).get("win", {}).get("system", {}).get("message")
        full_log = win_msg if win_msg else ""

    tactics = mitre.get("tactic", [])
    if isinstance(tactics, str):
        tactics = [tactics]
    techniques = mitre.get("technique", [])
    if isinstance(techniques, str):
        techniques = [techniques]
    groups = rule.get("groups", [])
    if isinstance(groups, str):
        groups = [groups]

    return {
        "id": hit.get("_id", ""),
        "timestamp": src.get("timestamp", ""),
        "agent_id": agent.get("id", ""),
        "agent_name": agent.get("name", "unknown"),
        "agent_ip": agent.get("ip", ""),
        "rule_id": str(rule.get("id", "")),
        "rule_description": rule.get("description", ""),
        "rule_level": level,
        "severity": severity,
        "groups": groups,
        "mitre_tactics": tactics,
        "mitre_techniques": techniques,
        "decoder_name": decoder.get("name", ""),
        "location": src.get("location", ""),
        "full_log": str(full_log) if full_log else "",
    }


@router.get("/alerts")
async def get_alerts(
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0),
    range: str = Query("24h", description="Time range: 1h, 24h, 7d, 30d, all"),
    severity: Optional[str] = Query(None, description="critical, high, medium, low"),
    agent_id: Optional[str] = Query(None),
    rule_id: Optional[str] = Query(None),
    rule_groups: Optional[str] = Query(None),
    q: Optional[str] = Query(None, description="Free text / keyword query string"),
):
    """
    Query real security alerts from OpenSearch index 'wazuh-alerts-4.x-*'.
    Supports server-side pagination, time range, severity ranges, and field filters.
    """
    indexer = get_indexer_client()

    # Cap size and protect against from + size > 10000
    safe_limit = min(limit, 500)
    safe_offset = min(offset, 10000 - safe_limit) if offset + safe_limit > 10000 else offset
    if safe_offset < 0:
        safe_offset = 0

    filters: List[Dict[str, Any]] = []

    # Time range filter
    if range != "all" and range in TIME_RANGE_MAP:
        filters.append({"range": {"timestamp": {"gte": TIME_RANGE_MAP[range]}}})

    # Severity filter applied at query time
    if severity and severity.lower() != "all":
        sev_key = severity.lower()
        if sev_key in SEVERITY_LEVEL_RANGES:
            filters.append({"range": {"rule.level": SEVERITY_LEVEL_RANGES[sev_key]}})

    # Optional field filters
    if agent_id:
        filters.append({"term": {"agent.id": agent_id}})
    if rule_id:
        filters.append({"term": {"rule.id": rule_id}})
    if rule_groups:
        filters.append({"term": {"rule.groups": rule_groups}})

    query_dict: Dict[str, Any] = {}
    if q and q.strip():
        query_dict = {
            "bool": {
                "must": [{"query_string": {"query": q.strip()}}],
                "filter": filters,
            }
        }
    elif filters:
        query_dict = {"bool": {"filter": filters}}
    else:
        query_dict = {"match_all": {}}

    body = {
        "from": safe_offset,
        "size": safe_limit,
        "sort": [{"timestamp": {"order": "desc"}}],
        "track_total_hits": True,
        "query": query_dict,
    }

    try:
        res = await indexer.search("wazuh-alerts-4.x-*", body)
        hits_data = res.get("hits", {})
        total = hits_data.get("total", {}).get("value", 0)
        alerts = [_map_alert_hit(h) for h in hits_data.get("hits", [])]

        return {
            "alerts": alerts,
            "total": total,
            "limit": safe_limit,
            "offset": safe_offset,
        }

    except IndexerConnectionError as e:
        logger.error("Alerts indexer connection error: %s", str(e))
        raise HTTPException(
            status_code=503,
            detail="Wazuh Indexer (OpenSearch) is unreachable at port 9200. Please verify the service is running.",
        )
    except IndexerError as e:
        logger.error("Alerts indexer error: %s", str(e))
        raise HTTPException(status_code=500, detail=f"Indexer query failed: {e.message}")
    except Exception as e:
        logger.error("Unexpected alerts error: %s", str(e))
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/alerts/summary")
async def get_alerts_summary(
    range: str = Query("all", description="Time range: 1h, 24h, 7d, 30d, all"),
):
    """
    Return alert counts aggregated by severity using OpenSearch range aggregation.
    """
    indexer = get_indexer_client()

    filters = []
    if range != "all" and range in TIME_RANGE_MAP:
        filters.append({"range": {"timestamp": {"gte": TIME_RANGE_MAP[range]}}})

    query_dict = {"bool": {"filter": filters}} if filters else {"match_all": {}}

    body = {
        "size": 0,
        "track_total_hits": True,
        "query": query_dict,
        "aggs": {
            "severities": {
                "range": {
                    "field": "rule.level",
                    "ranges": [
                        {"key": "low", "to": 4},
                        {"key": "medium", "from": 4, "to": 8},
                        {"key": "high", "from": 8, "to": 12},
                        {"key": "critical", "from": 12},
                    ],
                }
            }
        },
    }

    try:
        res = await indexer.search("wazuh-alerts-4.x-*", body)
        total = res.get("hits", {}).get("total", {}).get("value", 0)
        buckets = res.get("aggregations", {}).get("severities", {}).get("buckets", [])

        summary = {"critical": 0, "high": 0, "medium": 0, "low": 0, "total": total}
        for b in buckets:
            k = b.get("key")
            if k in summary:
                summary[k] = b.get("doc_count", 0)

        return summary

    except IndexerConnectionError as e:
        logger.error("Alerts summary connection error: %s", str(e))
        raise HTTPException(
            status_code=503,
            detail="Wazuh Indexer (OpenSearch) is unreachable at port 9200.",
        )
    except Exception as e:
        logger.error("Alerts summary error: %s", str(e))
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/alerts/timeline")
async def get_alerts_timeline(
    hours: int = Query(24, ge=1, le=720),
):
    """
    Return alert timeline buckets over the specified hours using date_histogram aggregation.
    """
    indexer = get_indexer_client()

    interval = "1h" if hours <= 48 else "6h" if hours <= 168 else "1d"

    body = {
        "size": 0,
        "query": {
            "range": {
                "timestamp": {
                    "gte": f"now-{hours}h",
                }
            }
        },
        "aggs": {
            "over_time": {
                "date_histogram": {
                    "field": "timestamp",
                    "fixed_interval": interval,
                    "min_doc_count": 0,
                },
                "aggs": {
                    "severities": {
                        "range": {
                            "field": "rule.level",
                            "ranges": [
                                {"key": "low", "to": 4},
                                {"key": "medium", "from": 4, "to": 8},
                                {"key": "high", "from": 8, "to": 12},
                                {"key": "critical", "from": 12},
                            ],
                        }
                    }
                },
            }
        },
    }

    try:
        res = await indexer.search("wazuh-alerts-4.x-*", body)
        raw_buckets = res.get("aggregations", {}).get("over_time", {}).get("buckets", [])

        timeline = []
        for b in raw_buckets:
            time_str = b.get("key_as_string", "")
            sev_buckets = b.get("severities", {}).get("buckets", [])
            counts = {sb.get("key"): sb.get("doc_count", 0) for sb in sev_buckets}

            timeline.append({
                "time": time_str,
                "critical": counts.get("critical", 0),
                "high": counts.get("high", 0),
                "medium": counts.get("medium", 0),
                "low": counts.get("low", 0),
                "total": b.get("doc_count", 0),
            })

        return {"timeline": timeline, "hours": hours}

    except IndexerConnectionError as e:
        logger.error("Alerts timeline connection error: %s", str(e))
        raise HTTPException(
            status_code=503,
            detail="Wazuh Indexer (OpenSearch) is unreachable at port 9200.",
        )
    except Exception as e:
        logger.error("Alerts timeline error: %s", str(e))
        raise HTTPException(status_code=500, detail=str(e))
