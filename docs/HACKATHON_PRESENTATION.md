# mediTrack — Hackathon Presentation

**Tagline:** Smart adherence for every dose  
**Duration:** ~5 minutes (10 slides)  
**Live demo:** `/routine` · Dashboard · Patient / Doctor portals

---

## Slide 1 — Title

# mediTrack
### Intelligent medication adherence for patients, caregivers, and clinicians

- Never miss critical doses  
- See adherence in real time  
- Escalate to care teams when it matters  

**Team:** *[Your names]*  
**Hackathon:** *[Event name, date]*

---

## Slide 2 — The problem

### Medication non-adherence is a silent crisis

- **~50%** of chronic-disease patients don’t take medications as prescribed  
- Missed or delayed doses → worse outcomes, flare-ups, avoidable hospital visits  
- Patients want to follow their plan — but **busy lives**, **complex regimens**, and **no feedback loop** get in the way  
- Caregivers and doctors often **can’t see** what happened until it’s too late  

> *“Did they take their morning dose?” shouldn’t be a guess.*

---

## Slide 3 — Our solution

# mediTrack
### A full-stack adherence companion

| For patients | For caregivers | For clinicians |
|--------------|----------------|----------------|
| Daily routines & alarms | Missed-dose alerts (SMS / push) | Prescriptions & dose logs |
| One-tap “taken” logging | Progress charts | Appointments & reports |
| AI-assisted dose detection | Trusted contacts | Emergency alerts |

**Positioning:** Support tool that complements — not replaces — clinical guidance.

---

## Slide 4 — How it works (user journey)

```mermaid
flowchart LR
  A[Set profile & disease] --> B[Daily routine schedule]
  B --> C[Alarm / push / SMS]
  C --> D{Confirm dose}
  D -->|Manual| E[Log taken]
  D -->|AI vision| F[Camera detects intake gesture]
  E --> G[Dashboard & insights]
  F --> G
  G --> H[Caretaker alert if missed]
```

1. Patient selects condition profile (e.g. diabetes, hypertension)  
2. Scheduled medicines fire **fullscreen alarms** + optional **FCM push**  
3. Dose confirmed manually or via **on-device vision**  
4. **Dashboard** shows adherence %, trends, and rule-based insights  
5. **Doctor / patient portals** sync prescriptions, reports, and SOS  

---

## Slide 5 — Standout feature: AI vision assist

### Confirm doses without extra taps — privacy-first

- **MediaPipe** face + hands + optional **OpenCV** motion  
- **TensorFlow.js** smoothing for stable confidence scores  
- Runs **entirely in the browser** — no video sent to the cloud  
- Optional snapshot only with explicit consent  
- Auto-marks dose when confidence crosses threshold during alarm  

**Why it matters:** Reduces friction at the moment patients are most likely to skip logging.

---

## Slide 6 — Notifications & escalation

| Channel | Use case |
|---------|----------|
| In-app fullscreen alarm | Primary reminder with audio loop |
| Browser notifications | Permission-based local alerts |
| Firebase Cloud Messaging | Background push when tab is closed |
| Twilio / Fast2SMS | SMS to patient or caretaker (optional) |
| Caretaker missed-dose API | Alert family when deadline passes |

Configurable medicine schedules (time + weekdays) with audit log of alarm events.

---

## Slide 7 — Platform overview

### Three roles, one product

| Role | Key screens |
|------|-------------|
| **Patient** | Routine · Dashboard · Patient Care (Rx, appointments, SOS) · Our Dr |
| **Doctor** | Workspace — prescriptions, reminders, reports, emergencies |
| **Admin** | User management console |

Plus: in-app **chat assistant** (rule-based) for onboarding help.

---

## Slide 8 — Tech stack

| Layer | Technologies |
|-------|----------------|
| **Frontend** | React 18 · Vite · React Router · Framer Motion · Tailwind |
| **Vision / ML** | MediaPipe · TensorFlow.js · OpenCV.js (client-side) |
| **Push** | Firebase Cloud Messaging + service worker |
| **Backend** | FastAPI · SQLModel · SQLite (PostgreSQL-ready) |
| **Auth** | JWT · bcrypt · role-based routes |
| **Integrations** | Twilio SMS · optional Fast2SMS (India DLT) |

**Architecture:** SPA proxied to API in dev; production build served by FastAPI from `frontend/dist`.

---

## Slide 9 — What we built (demo checklist)

**30-second path for judges:**

1. **Home** → “Smart adherence for every dose”  
2. **Routine** → add medicine, show weekly progress chart  
3. Trigger **medicine alarm** → show AI vision panel OR “Log taken”  
4. **Dashboard** → adherence %, insights banner, 7-day stats  
5. **Patient Care** / **Doctor workspace** → prescription + dose log sync  
6. (Optional) **SMS / push** test if credentials configured  

**Disclaimer shown in app:** *mediTrack is a support tool — always follow your clinician's guidance.*

---

## Slide 10 — Impact & roadmap

### Today (hackathon MVP)

- End-to-end adherence loop: schedule → remind → log → visualize  
- Multi-role care coordination prototype  
- On-device AI dose assist — no cloud video  

### Tomorrow

- Production auth + HIPAA-aligned hosting  
- EHR / pharmacy integrations  
- Smart pillbox & wearable connectors  
- True ML insights (beyond rule-based dashboard)  
- MongoDB scale-out for routine data (schema drafted)

---

## Slide 11 — Why mediTrack wins

| Criteria | How we deliver |
|----------|----------------|
| **Real problem** | Chronic adherence affects millions daily |
| **Technical depth** | Full-stack + client-side CV/ML + push + SMS |
| **UX** | Polished alarms, dark mode, role-specific dashboards |
| **Privacy** | Vision runs on-device; clinician disclaimer built in |
| **Extensible** | FastAPI modules, FCM, Twilio, doctor/patient APIs ready |

---

## Slide 12 — Thank you

# mediTrack
### Smart adherence for every dose

**Questions?**

- Repo: *[GitHub URL]*  
- Demo: `http://localhost:5173/routine` (dev) or `:5055` (production build)  
- API docs: `http://127.0.0.1:5055/docs`

---

## Speaker notes (quick reference)

| Slide | Talk track (~30s each) |
|-------|------------------------|
| 1 | Hook: “Half of chronic patients miss doses — we built mediTrack to fix that.” |
| 2 | Personal story or stat; mention caregivers blind to intake. |
| 3 | One sentence per column; emphasize *companion*, not diagnosis. |
| 4 | Walk the mermaid left-to-right; offer live demo on slide 9. |
| 5 | Demo camera if possible; stress **browser-only** inference. |
| 6 | Mention hackathon integrations (FCM + Twilio) even if demo is local-only. |
| 7 | Show role switch or two browser profiles if time allows. |
| 8 | Judges care about stack — keep it to 20 seconds. |
| 9 | **Live demo** — rehearse Routine alarm + Dashboard. |
| 10 | Honest MVP vs roadmap builds credibility. |
| 11 | Tie back to judging rubric. |
| 12 | Invite questions; have backup video if Wi‑Fi fails. |

---

## One-liner elevator pitch (15 seconds)

> **mediTrack** helps patients stick to medication schedules with smart alarms, one-tap or **AI camera** dose confirmation, and real-time dashboards — while alerting caregivers and giving doctors a synced view of prescriptions and adherence.

---

## Suggested slide design

- **Primary color:** Teal / slate (matches Routine alarm UI)  
- **Fonts:** Clean sans-serif (Inter, DM Sans, or system UI)  
- **Icons:** Pill, bell, chart, camera, shield  
- **Screenshots to capture:** Routine workspace, fullscreen alarm, dashboard stats, doctor workspace
