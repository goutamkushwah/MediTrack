# MediTrack (Maditrack)

Medication adherence and patient care platform with role-based dashboards, routine reminders, health report monitoring, and doctor–patient workflows.

## Features

- **Authentication** — Register/login for patients, doctors, and admins (JWT)
- **Adherence tracking** — Daily task completion and profile management
- **Routine workspace** — Medicines, alarms, optional SMS (Twilio / Fast2SMS), vision assist, Firebase push
- **Health monitor** — Lab report upload, OCR, trend charts, AI summaries, risk alerts
- **Doctor workspace** — Patient oversight and reports
- **In-app chat** — Rule-based assistant for common questions

## Tech stack

| Layer | Stack |
|--------|--------|
| Frontend | React 18, Vite, Tailwind, Framer Motion, Recharts |
| Backend | FastAPI, SQLModel, Uvicorn |
| Database | SQLite (default) or PostgreSQL |
| Optional | Firebase, Twilio, OpenAI / Gemini, OCR APIs |

## Project structure

```
Maditrack/
├── README.md                 # This file
├── HEALTH_MODULE_SETUP.md    # Health monitor details
├── ROUTINE_MODULE_SETUP.md   # Routine / SMS / Firebase details
├── backend/                  # FastAPI API (port 5055)
│   ├── app/
│   ├── requirements.txt
│   └── .env.example
└── frontend/                 # React SPA (port 5173)
    ├── src/
    ├── package.json
    └── .env.example
```

## Prerequisites

- **Node.js** 18+ and npm
- **Python** 3.11+ (3.13 is fine) with pip

## Quick start

### 1. Backend (terminal 1)

**Windows (PowerShell)**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 5055
```

**macOS / Linux**

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 5055
```

- API: http://127.0.0.1:5055  
- Docs: http://127.0.0.1:5055/docs  
- Health: `GET /health`

SQLite (`backend/meditrack.db`) is created on first run. For PostgreSQL, see `backend/app/config.py` and set `MEDITRACK_USE_SQLITE=0` plus `MEDITRACK_POSTGRES_URL`.

### 2. Frontend (terminal 2)

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. Vite proxies `/api` → `http://127.0.0.1:5055`.

### 3. Run both together (optional)

```powershell
cd frontend
npm run dev:full
```

Starts Vite and the API in one command (requires `backend/.venv` and installed deps).

## Main routes

| Path | Role | Description |
|------|------|-------------|
| `/` | — | Splash / landing |
| `/login`, `/register` | — | Auth |
| `/dashboard` | Patient | Adherence dashboard |
| `/routine` | Patient | Medicines & alarms |
| `/health` | Patient | Lab reports & trends |
| `/doctor` | Doctor | Workspace |
| `/my-care` | Patient | Care portal |
| `/admin` | Admin | Admin dashboard |
| `/alerts` | All roles | Notifications |

## Environment variables (secrets)

**Never commit real keys.** Copy examples and fill values locally only:

```powershell
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```

| Location | Examples |
|----------|----------|
| `backend/.env` or process env | `OPENAI_API_KEY`, `GEMINI_API_KEY`, `TWILIO_*`, `OCR_SPACE_API_KEY`, `MEDITRACK_POSTGRES_URL` |
| `frontend/.env` | `VITE_FIREBASE_*`, `VITE_API_URL`, `VITE_DEMO` |

See [HEALTH_MODULE_SETUP.md](./HEALTH_MODULE_SETUP.md) and [ROUTINE_MODULE_SETUP.md](./ROUTINE_MODULE_SETUP.md) for full lists.

For production, change `JWT_SECRET` in `backend/app/config.py` (or move it to an environment variable) — the default is for development only.

## Production build

```powershell
cd frontend
npm run build

cd ..\backend
.\.venv\Scripts\Activate.ps1   # or: source .venv/bin/activate
uvicorn app.main:app --host 127.0.0.1 --port 5055
```

With `frontend/dist` present, FastAPI can serve the built SPA from the same origin. Set `VITE_API_URL` when building if the API is on another host.

## GitHub

This repo uses `.gitignore` to exclude:

- `.env` files (real passwords and API keys)
- `node_modules/`, `frontend/dist/`, `backend/.venv/`
- `backend/meditrack.db` and `backend/var/` (uploads)

Only `.env.example` files are committed as templates.

## Troubleshooting

| Problem | Fix |
|---------|-----|
| API errors in the browser | Start uvicorn on **5055** before `npm run dev` |
| `dev:full` fails | Create `backend/.venv` and `pip install -r requirements.txt` |
| Routine / push notifications | Add `VITE_FIREBASE_*` in `frontend/.env`, restart dev server |
| CORS errors | Add your frontend URL to `CORS_ALLOW_ORIGINS` in `backend/app/config.py` |

## More documentation

- [backend/README.md](./backend/README.md) — API layout and endpoints
- [frontend/README.md](./frontend/README.md) — Frontend layout
- [HEALTH_MODULE_SETUP.md](./HEALTH_MODULE_SETUP.md) — OCR, AI, health alerts
- [ROUTINE_MODULE_SETUP.md](./ROUTINE_MODULE_SETUP.md) — Alarms, SMS, Firebase, vision

## License

Hackathon / educational project. Add a license file if you publish publicly.
