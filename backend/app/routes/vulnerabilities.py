"""
Vulnerabilities route — queries Wazuh Indexer (OpenSearch, port 9200) index 'wazuh-states-vulnerabilities-*'.
Provides real CVE vulnerability detection state from agents.
"""
from fastapi import APIRouter, HTTPException, Query
from app.indexer_client import get_indexer_client, IndexerError, IndexerConnectionError
from typing import Optional, List, Dict, Any
import logging

logger = logging.getLogger("routes.vulnerabilities")
router = APIRouter()


def _map_vuln_hit(hit: dict) -> dict:
    """Map an OpenSearch vulnerability document to the frontend schema."""
    src = hit.get("_source", {})
    vuln = src.get("vulnerability", {})
    pkg = src.get("package", {})
    agent = src.get("agent", {})
    score = vuln.get("score", {})

    severity = (vuln.get("severity") or "unknown").lower()
    score_base = score.get("base") if isinstance(score, dict) else None

    return {
        "cve": vuln.get("id", ""),
        "name": pkg.get("name", ""),
        "version": pkg.get("version", ""),
        "architecture": pkg.get("architecture", ""),
        "severity": severity,
        "cvss3_score": score_base,
        "cvss2_score": score_base,
        "published": vuln.get("published_at", ""),
        "status": vuln.get("status") or vuln.get("category", "active"),
        "title": vuln.get("id", ""),
        "description": vuln.get("description", ""),
        "agent_id": agent.get("id", ""),
        "agent_name": agent.get("name", ""),
        "reference": vuln.get("reference", []),
    }


@router.get("/vulnerabilities")
async def get_vulnerabilities(
    severity: Optional[str] = Query(None, description="critical, high, medium, low"),
    agent_id: Optional[str] = Query(None),
    limit: int = Query(200, ge=1, le=1000),
    offset: int = Query(0, ge=0),
):
    """
    Return vulnerability data from 'wazuh-states-vulnerabilities-*'.
    If index does not exist, returns an empty list gracefully.
    """
    indexer = get_indexer_client()

    filters: List[Dict[str, Any]] = []
    if agent_id:
        filters.append({"term": {"agent.id": agent_id}})
    if severity and severity.lower() != "all":
        # Indexer stores Capitalized severity like "Critical", "High", "Medium", "Low"
        filters.append({
            "bool": {
                "should": [
                    {"term": {"vulnerability.severity": severity.capitalize()}},
                    {"term": {"vulnerability.severity": severity.lower()}},
                ]
            }
        })

    safe_limit = min(limit, 1000)
    body = {
        "from": offset,
        "size": safe_limit,
        "track_total_hits": True,
        "query": {"bool": {"filter": filters}} if filters else {"match_all": {}},
        "aggs": {
            "severities": {
                "terms": {
                    "field": "vulnerability.severity",
                    "size": 10,
                }
            }
        },
    }

    try:
        res = await indexer.search("wazuh-states-vulnerabilities-*", body)
        hits_data = res.get("hits", {})
        total = hits_data.get("total", {}).get("value", 0)
        items = [_map_vuln_hit(h) for h in hits_data.get("hits", [])]

        summary = {"critical": 0, "high": 0, "medium": 0, "low": 0, "unknown": 0, "total": total}
        raw_aggs = res.get("aggregations", {}).get("severities", {}).get("buckets", [])
        for b in raw_aggs:
            sev_key = str(b.get("key", "")).lower()
            if sev_key in summary:
                summary[sev_key] += b.get("doc_count", 0)
            else:
                summary["unknown"] += b.get("doc_count", 0)

        return {
            "vulnerabilities": items,
            "summary": summary,
            "total": total,
        }

    except IndexerConnectionError as e:
        logger.error("Vulnerabilities indexer connection error: %s", str(e))
        raise HTTPException(
            status_code=503,
            detail="Wazuh Indexer (OpenSearch) is unreachable at port 9200.",
        )
    except IndexerError as e:
        if e.status_code == 404:
            return {
                "vulnerabilities": [],
                "summary": {"critical": 0, "high": 0, "medium": 0, "low": 0, "unknown": 0, "total": 0},
                "total": 0,
                "message": "No vulnerability index found. Vulnerability scanner may not have executed yet.",
            }
        logger.error("Vulnerabilities indexer error: %s", str(e))
        raise HTTPException(status_code=500, detail=str(e))
    except Exception as e:
        logger.error("Vulnerabilities error: %s", str(e))
        raise HTTPException(status_code=500, detail=str(e))
