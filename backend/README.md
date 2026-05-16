# mediTrack FastAPI backend

**PostgreSQL** persistence for the demo patient profile and task completions. The Vite dev server proxies `/api` to this service.

**All server-side code for this project lives in this `backend/` folder** (nothing Python/FastAPI-related sits in `frontend/`).

## Files in this folder

| Path | Purpose |
|------|---------|
| `requirements.txt` | FastAPI, Uvicorn, SQLModel, psycopg (binary) |
| `.env.example` | Example `DATABASE_URL` |
| `README.md` | This documentation |
| `app/main.py` | FastAPI app, CORS, routers, `/health` |
| `app/database.py` | SQLAlchemy engine, `get_session`, `init_db` |
| `app/models.py` | `Patient`, `Completion` tables |
| `app/schemas.py` | Pydantic bodies/responses |
| `app/chat_logic.py` | Rule-based chat replies |
| `app/routers/adherence.py` | Adherence API |
| `app/routers/chat.py` | Chat API |

**Generated locally (not committed):** `.venv/` (virtual env).

## PostgreSQL

1. Install PostgreSQL and start the service.
2. Create a database (name should match your URL, default **`meditrack`**):

   ```bash
   psql -U postgres -c "CREATE DATABASE meditrack;"
   ```

3. Set **`DATABASE_URL`** if yours is not the default:

   `postgresql+psycopg://USER:PASSWORD@HOST:5432/meditrack`

   Default in code: `postgresql+psycopg://postgres:postgres@127.0.0.1:5432/meditrack`

## Setup

```bash
cd backend
python -m venv .venv
```

**Windows (PowerShell)**

```powershell
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**macOS / Linux**

```bash
source .venv/bin/activate
pip install -r requirements.txt
```

## Run

```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 5055
```

- API root: http://127.0.0.1:5055  
- Interactive docs: http://127.0.0.1:5055/docs  
- Health: `GET /health` (includes a PostgreSQL check)

Use **5055** so it matches the Vite proxy in `../frontend/vite.config.js`.

On first startup, tables are created with **`SQLModel.metadata.create_all`**.

## Endpoints (used by the React app)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/adherence/state` | Full profile + completions map |
| PUT | `/api/v1/adherence/profile` | JSON body: `name`, `age`, `disease` (optional fields) |
| POST | `/api/v1/adherence/complete` | JSON: `disease`, `index`, optional `date_key` (YYYY-MM-DD) |
| POST | `/api/v1/chat` | JSON: `message`, optional `pathname` |

## CORS

Set `CORS_ORIGINS` to a comma-separated list if your frontend URL is not `http://localhost:5173` or `http://127.0.0.1:5173`.

## Frontend

1. Start PostgreSQL, then start this API on port **5055**.  
2. From the **`frontend`** folder run `npm run dev` (Vite proxies `/api` to the backend).  
3. Optional production: set `VITE_API_URL` when building the SPA (see `frontend/.env.example`).
