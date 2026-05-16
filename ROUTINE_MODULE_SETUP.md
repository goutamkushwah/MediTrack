# mediTrack Routine module — setup

This document covers **only** the Routine workspace (medicines, alarms, optional SMS, vision assist, progress APIs). The rest of the site is unchanged.

## 1. Backend (FastAPI)

1. Create a virtualenv (optional) and install dependencies:

   ```bash
   cd backend
   pip install -r requirements.txt
   ```

2. Start the API (default SQLite `meditrack.db`):

   ```bash
   uvicorn app.main:app --reload --port 5055
   ```

3. New tables are created automatically on first request: `routine_medication`, `routine_alarm_event`.

4. **Twilio SMS** (optional): set environment variables before `uvicorn`:

   - `TWILIO_ACCOUNT_SID`
   - `TWILIO_AUTH_TOKEN`
   - `TWILIO_FROM_NUMBER` (E.164)

5. **Fast2SMS** (optional, India): set `FAST2SMS_API_KEY` and `FAST2SMS_DLT_TEMPLATE_ID` — adjust payload in `app/services/routine_notify.py` to match your approved DLT template.

6. **MongoDB** (optional future): see `docs/mongo_routine_schema.json`. Shipped code uses SQLModel; swap the repository in `routers/routine_workspace.py` when `MONGODB_URI` is ready.

## 2. Frontend (React + Vite)

1. Install Routine-only extras (Tailwind was already configured project-wide):

   ```bash
   cd frontend
   npm install
   ```

2. Dev with API proxy (Vite → `127.0.0.1:5055`):

   ```bash
   npm run dev
   ```

3. **Production / same-origin**: FastAPI serves `frontend/dist`. After any React change:

   ```bash
   cd frontend
   npm run build
   ```

## 3. Browser notifications & Firebase Cloud Messaging (Routine only)

1. **Disclaimer**: The Routine UI shows: *mediTrack is a support tool — always follow your clinician's guidance.*

2. **Enable browser notifications** on the Routine page calls `Notification.requestPermission()`. On the first visit to Routine in a browser session, the app may prompt automatically once (after a short delay); users can still use **Enable browser notifications** manually.

3. **Vite environment** — create or edit `frontend/.env` (never commit real secrets to a public repo if you treat keys as sensitive; Firebase web API keys are public by design but keep VAPID and project settings scoped):

   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_VAPID_KEY` (Web Push certificates in Firebase console → Cloud Messaging)

4. **Service worker** — `frontend/public/firebase-messaging-sw.js` is **generated** from `.env` when you run `npm install`, `npm run dev`, or `npm run build` (`node scripts/sync-firebase-messaging-sw.mjs`). It uses the Firebase compat CDN in the worker so **background notifications** work while the browser is minimized or the Routine tab is in the background.

5. **Client logic** — FCM registration, `getToken`, and `onMessage` live under `frontend/src/routine/` (`routineFcm.js`, `routineFirebaseConfig.js`) and are only imported from the Routine workspace. Other MediTrack routes do not load Firebase messaging.

6. **Push payload** — Your server (or Firebase console test) should send FCM messages with `notification` and/or `data` fields (`title`, `body`, optional `data.type` such as `medicine_reminder`, `missed_medicine`, `caretaker_alert`) for medicine reminders, missed-dose alerts, and caretaker notifications.

7. **Mobile** — Web Push works on supported mobile browsers (often requires HTTPS and, on iOS, adding the site to the Home Screen for push in some versions). If `firebase/messaging` reports unsupported, the Routine page still uses in-page alarms and optional SMS.

## 4. Vision assist (MediaPipe)

- Uses `@mediapipe/face_detection` + `@mediapipe/camera_utils` with WASM from jsDelivr.
- Requires HTTPS (or localhost) and camera permission.
- This is **browser inference** (not Python OpenCV). Server-side OpenCV can be added later as a separate microservice if needed.

## 5. API summary (`/api/v1/routine-workspace`)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/medicines?disease=` | List medicines |
| POST | `/medicines` | Create |
| PUT | `/medicines/{id}` | Update |
| DELETE | `/medicines/{id}` | Delete |
| GET | `/progress?disease=&days=&anchor=` | Weekly chart data |
| GET | `/day-status?...` | Per-medicine pending/taken/missed |
| POST | `/alarm-events` | Audit log |
| POST | `/notifications/sms` | Twilio test |
| POST | `/notifications/caretaker-missed` | Caretaker missed alert |

## 6. Troubleshooting

- **Medicines not loading**: ensure FastAPI is running and you ran `npm run build` if you open the app through Python static hosting.
- **SMS always fails**: Twilio env vars missing or trial account needs verified destination numbers.
- **Camera blocked**: use HTTPS or `localhost`, and grant permission after a user gesture.
