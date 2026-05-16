from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .config import CORS_ALLOW_ORIGINS
from .database import db_backend, dispose_engine, init_db, ping_db
from .routers import adherence, admin, alerts, auth, chat, doctor, health_monitor, patient_portal, routine_workspace

# Built SPA (run `npm run build` in frontend/ after changing React src — Python serves this folder, not Vite dev).
_FRONTEND_DIST = (
    Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield
    dispose_engine()


app = FastAPI(
    title="mediTrack API",
    description="Medication adherence demo backend — SQLite or PostgreSQL (see app/config.py).",
    version="1.0.0",
    lifespan=lifespan,
)

_origins = list(CORS_ALLOW_ORIGINS)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_origin_regex=r"https?://(127\.0\.0\.1|localhost)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    try:
        ping_db()
        database = f"connected ({db_backend})"
    except Exception as exc:  # noqa: BLE001 — surface DB status in health payload
        database = f"error: {type(exc).__name__}"
    return {"status": "ok", "service": "mediTrack", "database": database}


app.include_router(adherence.router, prefix="/api/v1")
app.include_router(alerts.router, prefix="/api/v1")
app.include_router(auth.router, prefix="/api/v1")
app.include_router(chat.router, prefix="/api/v1")
app.include_router(doctor.router, prefix="/api/v1")
app.include_router(patient_portal.router, prefix="/api/v1")
app.include_router(routine_workspace.router, prefix="/api/v1")
app.include_router(health_monitor.router, prefix="/api/v1")


def _dist_file(rel: str) -> Path | None:
    if not rel or ".." in rel.split("/") or ".." in rel.split("\\"):
        return None
    p = (_FRONTEND_DIST / rel).resolve()
    dist_resolved = _FRONTEND_DIST.resolve()
    try:
        p.relative_to(dist_resolved)
    except ValueError:
        return None
    return p if p.is_file() else None


@app.get("/")
def root():
    index = _FRONTEND_DIST / "index.html"
    if index.is_file():
        return FileResponse(index)
    return {"message": "mediTrack API", "docs": "/docs", "health": "/health"}


_assets_dir = _FRONTEND_DIST / "assets"
if _assets_dir.is_dir():
    app.mount(
        "/assets",
        StaticFiles(directory=str(_assets_dir)),
        name="vite_assets",
    )


@app.get("/{full_path:path}", include_in_schema=False)
def spa_fallback(full_path: str):
    """Serve built SPA (client routes) when frontend/dist exists."""
    if not (_FRONTEND_DIST / "index.html").is_file():
        raise HTTPException(status_code=404, detail="Not found")
    if full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not found")
    f = _dist_file(full_path)
    if f is not None:
        return FileResponse(f)
    return FileResponse(_FRONTEND_DIST / "index.html")
