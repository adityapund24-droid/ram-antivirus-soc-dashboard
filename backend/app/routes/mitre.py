"""
MITRE ATT&CK route — queries real MITRE tactics and techniques from 'wazuh-alerts-4.x-*'
using OpenSearch aggregations on rule.mitre.tactic, rule.mitre.id, rule.mitre.technique.
"""
from fastapi import APIRouter, HTTPException, Query
from app.indexer_client import get_indexer_client, IndexerError, IndexerConnectionError
import logging

logger = logging.getLogger("routes.mitre")
router = APIRouter()


@router.get("/mitre")
async def get_mitre_summary():
    """
    Return real correlated MITRE ATT&CK tactics and techniques from security alerts.
    """
    indexer = get_indexer_client()

    body = {
        "size": 0,
        "track_total_hits": True,
        "query": {
            "exists": {"field": "rule.mitre.id"}
        },
        "aggs": {
            "tactics": {
                "terms": {
                    "field": "rule.mitre.tactic",
                    "size": 50,
                }
            },
            "techniques": {
                "terms": {
                    "field": "rule.mitre.id",
                    "size": 50,
                },
                "aggs": {
                    "technique_name": {
                        "terms": {"field": "rule.mitre.technique", "size": 1}
                    },
                    "tactics": {
                        "terms": {"field": "rule.mitre.tactic", "size": 1}
                    },
                    "agents": {
                        "terms": {"field": "agent.name", "size": 10}
                    },
                },
            },
        },
    }

    try:
        res = await indexer.search("wazuh-alerts-4.x-*", body)
        total_mitre = res.get("hits", {}).get("total", {}).get("value", 0)
        aggs = res.get("aggregations", {})

        raw_tactics = aggs.get("tactics", {}).get("buckets", [])
        tactics = [
            {
                "tactic": b.get("key"),
                "id": b.get("key"),
                "count": b.get("doc_count", 0),
            }
            for b in raw_tactics
        ]

        raw_techniques = aggs.get("techniques", {}).get("buckets", [])
        techniques = []
        for b in raw_techniques:
            tech_id = b.get("key", "")
            # Sub aggregations
            tech_names = b.get("technique_name", {}).get("buckets", [])
            technique_name = tech_names[0].get("key") if tech_names else tech_id

            tac_buckets = b.get("tactics", {}).get("buckets", [])
            tactic_name = tac_buckets[0].get("key") if tac_buckets else ""

            agent_buckets = b.get("agents", {}).get("buckets", [])
            agent_names = [ab.get("key") for ab in agent_buckets if ab.get("key")]

            techniques.append({
                "id": tech_id,
                "technique": technique_name,
                "tactic": tactic_name,
                "count": b.get("doc_count", 0),
                "agents": agent_names,
            })

        return {
            "tactics": tactics,
            "techniques": techniques,
            "total_alerts_with_mitre": total_mitre,
        }

    except IndexerConnectionError as e:
        logger.error("MITRE indexer connection error: %s", str(e))
        raise HTTPException(
            status_code=503,
            detail="Wazuh Indexer (OpenSearch) is unreachable at port 9200.",
        )
    except Exception as e:
        logger.error("MITRE error: %s", str(e))
        raise HTTPException(status_code=500, detail=str(e))
