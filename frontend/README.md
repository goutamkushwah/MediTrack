# mediTrack

Medication adherence demo: **React (Vite) frontend** + **FastAPI backend**.

## Layout

```
Maditrack/
├── README.md              # This file
├── STRUCTURE.md           # Repository tree overview
├── .gitignore
│
├── frontend/              # React SPA (Vite)
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   ├── .env.example
│   ├── src/
│   └── pages/             # Legacy static HTML prototypes (optional)
│
└── backend/               # FastAPI + SQLite
    ├── requirements.txt
    ├── README.md
    └── app/
```

## Quick start

**1. Backend** (terminal 1)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 5055
```

The Vite dev server proxies `/api` to **port 5055** (see `frontend/vite.config.js`). On some Windows setups **port 8000 is blocked**; if you prefer another port, change both the `uvicorn` command and the proxy `target` to match.

**2. Frontend** (terminal 2)

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** — Vite proxies `/api` to `http://127.0.0.1:8000`.

From `frontend` you can also run **`npm run dev:api`** to start the API (requires Python + deps in `../backend`).

## Production build

```powershell
cd frontend
npm run build
```

Set `VITE_API_URL` in `.env` (see `frontend/.env.example`) if the API is not served on the same origin.

## API docs

With the backend running: **http://127.0.0.1:8000/docs**
