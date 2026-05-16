# Health Progress Monitoring Module

AI-powered lab report upload, OCR extraction, trend analysis, health scoring, and emergency alerts for mediTrack.

## Stack

- **Backend:** FastAPI (existing mediTrack API on port `5055`)
- **Frontend:** React + Vite + Tailwind + Framer Motion + Recharts
- **Database:** SQLModel (SQLite / PostgreSQL) — tables prefixed `health_*`
- **Storage:** `backend/var/uploads/health/`
- **OCR:** PyMuPDF (PDF text), OCR.Space, Google Vision, Tesseract (optional)
- **AI:** OpenAI or Gemini (optional; rule-based fallback always available)
- **Alerts:** Twilio SMS, EmailJS, in-app alerts (existing `InAppAlert`)

## Quick start

```bash
# Backend deps
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Frontend deps (includes recharts)
cd ../frontend
npm install

# Run API + Vite
npm run dev:full
```

Patient route: **http://localhost:5173/health** (login as `patient`).

## Environment variables (optional)

Set on the backend process:

| Variable | Purpose |
|----------|---------|
| `OCR_SPACE_API_KEY` | Image/PDF OCR via OCR.Space |
| `GOOGLE_VISION_API_KEY` | Google Cloud Vision OCR |
| `OPENAI_API_KEY` | Structured parsing + summaries |
| `GEMINI_API_KEY` | Alternative AI summaries |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM_NUMBER` | SMS alerts |
| `EMAILJS_PUBLIC_KEY` / `EMAILJS_SERVICE_ID` / `EMAILJS_TEMPLATE_ID` | Email alerts |

Without API keys, the module still works using PDF text extraction, regex parsing, rule-based risk scoring, and in-app alerts.

## API (`/api/v1/health`)

| Method | Path | Role | Description |
|--------|------|------|-------------|
| GET | `/dashboard` | patient | Score, trends, summary |
| GET | `/reports` | patient | Report list |
| POST | `/reports/upload` | patient | Multi-file upload + auto process |
| GET | `/reports/{id}` | patient | Detail + metrics + analysis |
| GET | `/reports/{id}/file` | patient | Download/preview (Bearer auth) |
| POST | `/reports/{id}/process` | patient | Re-run OCR + AI |
| GET | `/score` | patient | Latest health score |
| GET | `/alerts` | patient | Alert log |
| GET/POST/DELETE | `/emergency-contacts` | patient | Contact CRUD |
| GET | `/patients/{id}/dashboard` | doctor | Read-only patient dashboard |

## Workflow

1. Upload report(s) → stored under `var/uploads/health/`
2. OCR extracts text → parser builds JSON metrics
3. Compare with previous report → trends (improved / worse / stable)
4. Risk level (green / yellow / red) + health score 0–100
5. AI summary + recommendations
6. Critical values → SMS/email/in-app alerts to emergency contacts + doctors

## Security

- All routes require JWT (`Authorization: Bearer …`)
- Patient can only access own reports; doctors use patient-specific dashboard endpoint
- Files served only through authenticated download route
