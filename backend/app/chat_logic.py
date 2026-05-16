"""Rule-based assistant replies (mirrors frontend getReply.js)."""

import re

BRAND = "mediTrack"


def chat_reply(user_text: str, pathname: str = "") -> str:
    q = (user_text or "").lower().strip()
    if not q:
        return f"Ask me how to log doses, read your dashboard, or find doctors in {BRAND}."

    if re.match(r"^(hi|hello|hey|good\s*(morning|afternoon|evening)|namaste)\b", q):
        return (
            f"Hello! I'm the {BRAND} assistant. I can explain routines, adherence logs, "
            "alerts, and where to tap in the app. What would you like to know?"
        )

    if re.search(r"thanks|thank you|thx", q):
        return "You're welcome. Stay consistent with your schedule—and ask anytime."

    if re.search(r"bye|goodbye|see you", q):
        return f"Take care. Open {BRAND} anytime you need a reminder of where things live in the app."

    if re.search(r"routine|schedule|log.*dose|mark.*done|task", q):
        return (
            f"Use **Routine** to see today's schedule for your condition profile and tap **Log taken** "
            "after each dose or task. With the API running, completions sync to the server; "
            "the app also keeps a local copy."
        )

    if re.search(r"dashboard|stats|metric|score|adherence|percent", q):
        return (
            "Open **Dashboard** for today's completed tasks, a 7-day adherence estimate, "
            "upcoming-focus text, and rule-based insights. Data comes from what you log on Routine "
            "(synced when the FastAPI backend is running)."
        )

    if re.search(r"alert|miss|late|overdue|notify|caregiver|family", q):
        return (
            "The Dashboard banner flags possibly overdue items (past the scheduled time plus a short grace window). "
            "**Notify trusted contact** is a demo button—in production this would message a caregiver."
        )

    if re.search(r"doctor|contact|our dr|phone|clinic", q):
        return (
            "Go to **Our Dr** in the menu for doctor cards with contact options. "
            "This prototype focuses on UI; real integrations would use verified clinic directories."
        )

    if re.search(r"login|register|sign\s*up|account", q):
        return (
            "Use **Login / Register** in the navigation bar to reach the auth screens. "
            "Adherence data uses the FastAPI backend when it is running; auth remains a UI demo."
        )

    if re.search(r"dark|light|theme|mode", q):
        return "Use the moon/sun icon in the navigation bar to switch light and dark themes."

    if re.search(r"about|feature|what is|problem|hackathon|adherence", q):
        return (
            f"The **About** page summarizes {BRAND}: reminders, logging, caregiver alerts (demo), "
            "and insight-style summaries—aligned with a medication adherence prototype."
        )

    if re.search(r"privacy|data|storage|local|secure|backend|api|server", q):
        return (
            "With **FastAPI** running, profile and task logs are stored in **SQLite** (`meditrack.db`) "
            "and the web app syncs via `/api/v1/adherence/*`. Without the server, the same shape is "
            "kept in the browser only. Production would need auth, encryption, and HIPAA-aligned hosting."
        )

    if re.search(r"ai|insight|smart|recommend", q):
        return (
            "Dashboard **insights** are **rule-based** (patterns from your logs), not a cloud AI model. "
            "Always follow your clinician's advice for medical decisions."
        )

    if re.search(r"home|start|menu", q):
        return "Open **Home** from the menu for the overview. From there you can jump into Routine or Dashboard."

    if "routine" in pathname and re.search(r"here|this page", q):
        return (
            "You're on Routine now—pick your condition profile, then tap **Log taken** "
            "next to each row when you complete it."
        )

    if "dashboard" in pathname and re.search(r"here|this page", q):
        return (
            "You're on Dashboard—scroll for insights and check the banner for timely notices based on today's logs."
        )

    return (
        f"I'm a simple assistant for {BRAND}. Try asking about **routine logging**, **dashboard metrics**, "
        "**alerts**, **Our Dr**, **backend/API**, or **privacy**. "
        "For emergencies, contact your clinician or emergency services—not this chat."
    )
