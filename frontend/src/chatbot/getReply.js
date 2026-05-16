import { BRAND } from '../brand.js';

function normalize(s) {
  return s.toLowerCase().trim();
}

/**
 * Lightweight rule-based assistant for demo (no external API).
 */
export function getChatReply(userText, { pathname = '' } = {}) {
  const q = normalize(userText);
  if (!q) {
    return `Ask me how to log doses, read your dashboard, or find doctors in ${BRAND}.`;
  }

  if (/^(hi|hello|hey|good\s*(morning|afternoon|evening)|namaste)\b/.test(q)) {
    return `Hello! I’m the ${BRAND} assistant. I can explain routines, adherence logs, alerts, and where to tap in the app. What would you like to know?`;
  }

  if (/thanks|thank you|thx/.test(q)) {
    return 'You’re welcome. Stay consistent with your schedule—and ask anytime.';
  }

  if (/bye|goodbye|see you/.test(q)) {
    return `Take care. Open ${BRAND} anytime you need a reminder of where things live in the app.`;
  }

  if (/routine|schedule|log.*dose|mark.*done|task/.test(q)) {
    return `Use **Routine** to see today’s schedule for your condition profile and tap **Log taken** after each dose or task. Logs are saved in this browser so your Dashboard can show adherence.`;
  }

  if (/dashboard|stats|metric|score|adherence|percent/.test(q)) {
    return `Open **Dashboard** for today’s completed tasks, a 7‑day adherence estimate, upcoming-focus text, and rule-based insights. Everything is computed from what you log on Routine.`;
  }

  if (/alert|miss|late|overdue|notify|caregiver|family/.test(q)) {
    return `The Dashboard banner flags possibly overdue items (past the scheduled time plus a short grace window). **Notify trusted contact** is a demo button—in production this would message a caregiver.`;
  }

  if (/doctor|contact|our dr|phone|clinic/.test(q)) {
    return `Go to **Our Dr** in the menu for doctor cards with contact options. This prototype focuses on UI; real integrations would use verified clinic directories.`;
  }

  if (/login|register|sign\s*up|account/.test(q)) {
    return `Use **Login / Register** in the navigation bar to reach the auth screens. This demo is frontend-only—credentials are not sent to a server.`;
  }

  if (/dark|light|theme|mode/.test(q)) {
    return `Use the moon/sun icon in the navigation bar to switch light and dark themes.`;
  }

  if (/about|feature|what is|problem|hackathon|adherence/.test(q)) {
    return `The **About** page summarizes ${BRAND}: reminders, logging, caregiver alerts (demo), and insight-style summaries—aligned with a medication adherence prototype.`;
  }

  if (/privacy|data|storage|local|secure/.test(q)) {
    return `For this prototype, routine logs and profile live in your browser’s **local storage** only—they don’t leave your device. A real product would need encryption, accounts, and HIPAA-aligned hosting.`;
  }

  if (/ai|insight|smart|recommend/.test(q)) {
    return `Dashboard **insights** are **rule-based** (patterns from your logs), not a cloud AI model. They’re hints for demos—always follow your clinician’s advice for medical decisions.`;
  }

  if (/home|start|menu/.test(q)) {
    return `Open **Home** from the menu for the overview. From there you can jump into Routine or Dashboard.`;
  }

  if (pathname.includes('routine') && /here|this page/.test(q)) {
    return `You’re on Routine now—pick your condition profile, then tap **Log taken** next to each row when you complete it.`;
  }

  if (pathname.includes('dashboard') && /here|this page/.test(q)) {
    return `You’re on Dashboard—scroll for insights and check the banner for timely notices based on today’s logs.`;
  }

  return `I’m a simple assistant built into ${BRAND}. Try asking about **routine logging**, **dashboard metrics**, **alerts**, **Our Dr**, or **privacy**. For emergencies, contact your clinician or emergency services—not this chat.`;
}
