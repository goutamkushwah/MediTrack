"""App settings — change values here in code (no environment variables, no .env)."""

import os

# --- Database ---
# True: SQLite file under backend/. False: use POSTGRES_DATABASE_URL (requires psycopg).
# PostgreSQL: create the DB first, e.g. psql -U postgres -c "CREATE DATABASE meditrack;"
# URL format: postgresql+psycopg://USER:PASSWORD@HOST:PORT/DBNAME (URL-encode special chars in PASSWORD).
# Optional: MEDITRACK_USE_SQLITE=0|false and MEDITRACK_POSTGRES_URL=... for deployment without editing code.
_env_sqlite = os.environ.get("MEDITRACK_USE_SQLITE", "").strip().lower()
if _env_sqlite in ("0", "false", "no"):
    USE_SQLITE = False
elif _env_sqlite in ("1", "true", "yes"):
    USE_SQLITE = True
else:
    USE_SQLITE = True
SQLITE_FILENAME = "meditrack.db"
POSTGRES_DATABASE_URL = (
    "postgresql+psycopg://postgres:postgres@127.0.0.1:5432/meditrack"
)
_env_pg = os.environ.get("MEDITRACK_POSTGRES_URL", "").strip()
if _env_pg:
    POSTGRES_DATABASE_URL = _env_pg

# --- Auth (JWT signing) ---
JWT_SECRET = "dev-only-change-in-production-use-a-long-random-string"

# Optional: set to a long random string to enable POST /api/v1/auth/register-admin-invite
ADMIN_INVITE_SECRET: str | None = None

# Relative to backend/ — patient/doctor report uploads
UPLOAD_SUBDIR = "var/uploads"

# --- CORS: listed origins (localhost with any port is also allowed via regex in main.py) ---
CORS_ALLOW_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

# --- Routine workspace: Twilio SMS (optional) ---
TWILIO_ACCOUNT_SID = os.environ.get("TWILIO_ACCOUNT_SID", "").strip()
TWILIO_AUTH_TOKEN = os.environ.get("TWILIO_AUTH_TOKEN", "").strip()
TWILIO_FROM_NUMBER = os.environ.get("TWILIO_FROM_NUMBER", "").strip()

# --- Routine workspace: Fast2SMS (India, optional) ---
FAST2SMS_API_KEY = os.environ.get("FAST2SMS_API_KEY", "").strip()
FAST2SMS_DLT_TEMPLATE_ID = os.environ.get("FAST2SMS_DLT_TEMPLATE_ID", "").strip()

# --- Optional MongoDB URI (Routine module can be ported to Motor; shipped APIs use SQLModel). ---
MONGODB_URI = os.environ.get("MONGODB_URI", "").strip()

# --- Health Progress Monitoring (OCR / AI / alerts) ---
OCR_SPACE_API_KEY = os.environ.get("OCR_SPACE_API_KEY", "").strip()
GOOGLE_VISION_API_KEY = os.environ.get("GOOGLE_VISION_API_KEY", "").strip()
OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY", "").strip()
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
EMAILJS_PUBLIC_KEY = os.environ.get("EMAILJS_PUBLIC_KEY", "").strip()
EMAILJS_PRIVATE_KEY = os.environ.get("EMAILJS_PRIVATE_KEY", "").strip()
EMAILJS_SERVICE_ID = os.environ.get("EMAILJS_SERVICE_ID", "").strip()
EMAILJS_TEMPLATE_ID = os.environ.get("EMAILJS_TEMPLATE_ID", "").strip()
