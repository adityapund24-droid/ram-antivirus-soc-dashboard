"""
Ram Antivirus Dashboard — FastAPI Backend
Main application entry point.
"""
import logging
import sys
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes import health, agents, alerts, fim, vulnerabilities, mitre, sca, reports
from app.config import settings


# ── Logging setup ──────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger("main")


# ── Lifespan ───────────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Ram Antivirus backend starting up")
    logger.info("Wazuh URL: %s", settings.wazuh_url)
    logger.info("SSL verification: %s", settings.wazuh_verify_ssl)
    if not settings.wazuh_password:
        logger.warning("WAZUH_PASSWORD is not set — authentication will fail")
    yield
    logger.info("Ram Antivirus backend shutting down")


# ── Application ────────────────────────────────────────────────────────────────
app = FastAPI(
    title="Ram Antivirus SOC API",
    description="Backend API for the Ram Antivirus Security Dashboard powered by Wazuh",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow the Vite dev server (localhost:5173) to access the backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routes ─────────────────────────────────────────────────────────────────────
app.include_router(health.router, prefix="/api", tags=["Health"])
app.include_router(agents.router, prefix="/api", tags=["Agents"])
app.include_router(alerts.router, prefix="/api", tags=["Alerts"])
app.include_router(fim.router, prefix="/api", tags=["FIM"])
app.include_router(vulnerabilities.router, prefix="/api", tags=["Vulnerabilities"])
app.include_router(mitre.router, prefix="/api", tags=["MITRE ATT&CK"])
app.include_router(sca.router, prefix="/api", tags=["SCA"])
app.include_router(reports.router, prefix="/api", tags=["Reports"])


@app.get("/")
async def root():
    return {
        "name": "Testing Dashboard API",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/api/health",
    }
