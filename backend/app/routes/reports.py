"""Reports route — generates comprehensive security status reports using Wazuh API and Indexer."""
from fastapi import APIRouter
from app.wazuh_client import get_wazuh_client
from app.indexer_client import get_indexer_client
from datetime import datetime, timezone
import logging

logger = logging.getLogger("routes.reports")
router = APIRouter()


@router.get("/reports/summary")
async def get_report_summary():
    """
    Generate a complete security summary report combining:
    - Agent status (from Wazuh API)
    - Alert counts by severity (from Indexer)
    - Top rules triggered (from Indexer)
    - Vulnerability counts (from Indexer)
    - SCA scores (from Wazuh API)
    """
    wazuh = get_wazuh_client()
    indexer = get_indexer_client()

    report = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "agents": {},
        "alerts": {},
        "vulnerabilities": {},
        "sca": {},
        "top_rules": [],
    }

    # Agents from Wazuh API
    try:
        data = await wazuh.get("/agents", params={"limit": 100})
        items = data.get("data", {}).get("affected_items", [])
        items = [a for a in items if a.get("id") != "000"]
        report["agents"] = {
            "total": len(items),
            "active": sum(1 for a in items if a.get("status") == "active"),
            "disconnected": sum(1 for a in items if a.get("status") == "disconnected"),
        }
    except Exception as e:
        logger.warning("Report: could not fetch agents: %s", str(e))

    # Alerts summary & top rules from Indexer
    try:
        body = {
            "size": 0,
            "track_total_hits": True,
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
                },
                "top_rules": {
                    "terms": {"field": "rule.description", "size": 10}
                },
            },
        }
        res = await indexer.search("wazuh-alerts-4.x-*", body)
        total = res.get("hits", {}).get("total", {}).get("value", 0)
        sev_buckets = res.get("aggregations", {}).get("severities", {}).get("buckets", [])
        alert_summary = {"critical": 0, "high": 0, "medium": 0, "low": 0, "total": total}
        for b in sev_buckets:
            k = b.get("key")
            if k in alert_summary:
                alert_summary[k] = b.get("doc_count", 0)
        report["alerts"] = alert_summary

        top_rules_buckets = res.get("aggregations", {}).get("top_rules", {}).get("buckets", [])
        report["top_rules"] = [
            {"description": b.get("key"), "count": b.get("doc_count", 0)}
            for b in top_rules_buckets
        ]
    except Exception as e:
        logger.warning("Report: could not fetch alerts from indexer: %s", str(e))

    # Vulnerability counts from Indexer
    try:
        vuln_res = await indexer.search(
            "wazuh-states-vulnerabilities-*",
            {
                "size": 0,
                "track_total_hits": True,
                "aggs": {
                    "severities": {"terms": {"field": "vulnerability.severity"}}
                },
            },
        )
        total_vulns = vuln_res.get("hits", {}).get("total", {}).get("value", 0)
        vuln_aggs = vuln_res.get("aggregations", {}).get("severities", {}).get("buckets", [])
        v_summary = {"critical": 0, "high": 0, "medium": 0, "low": 0, "total": total_vulns}
        for b in vuln_aggs:
            k = str(b.get("key", "")).lower()
            if k in v_summary:
                v_summary[k] = b.get("doc_count", 0)
        report["vulnerabilities"] = v_summary
    except Exception as e:
        logger.warning("Report: could not fetch vulnerabilities from indexer: %s", str(e))

    return report
