# mediTrack — repository structure

Monorepo with **`frontend/`** (Vite + React) and **`backend/`** (FastAPI). All Python / FastAPI / SQLite server code is **only** under **`backend/`** — there are no `.py` files at the repo root or inside `frontend/`.

```
Maditrack/
├── README.md
├── STRUCTURE.md
├── .gitignore
│
├── frontend/
│   ├── index.html              # Vite shell (#root)
│   ├── package.json
│   ├── vite.config.js          # Dev proxy: /api → http://127.0.0.1:8000
│   ├── .env.example
│   ├── dist/                   # `npm run build` output (gitignored)
│   ├── node_modules/           # `npm install` (gitignored)
│   ├── pages/                  # Optional legacy static HTML
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── brand.js
│       ├── api/                # fetch helpers → FastAPI
│       ├── adherence/          # client metrics + localStorage
│       ├── chatbot/
│       ├── components/
│       ├── context/
│       ├── data/
│       ├── hooks/
│       ├── pages/
│       └── styles/
│
└── backend/
    ├── README.md
    ├── requirements.txt
    ├── meditrack.db            # SQLite (gitignored, created on first run)
    └── app/
        ├── main.py
        ├── database.py
        ├── models.py
        ├── schemas.py
        ├── chat_logic.py
        └── routers/
            ├── adherence.py
            └── chat.py
```

## Commands

| Where | Command | Purpose |
|-------|---------|---------|
| `frontend/` | `npm install` | Install JS dependencies |
| `frontend/` | `npm run dev` | Vite dev server |
| `frontend/` | `npm run build` | Production bundle → `frontend/dist/` |
| `frontend/` | `npm run dev:api` | Start FastAPI from `../backend` |
| `backend/` | `uvicorn app.main:app --reload --port 8000` | API server |

See **`backend/README.md`** for API details and CORS.
