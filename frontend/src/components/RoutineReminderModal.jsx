export default function RoutineReminderModal({ active, onLogTaken, onSnooze, onDismiss }) {
  if (!active) return null;
  const { taskTitle, scheduledTime } = active;

  return (
    <div className="routine-reminder-overlay" role="alertdialog" aria-modal="true" aria-labelledby="rr-title">
      <div className="routine-reminder-card">
        <p className="routine-reminder-badge">Routine reminder</p>
        <h2 id="rr-title" className="routine-reminder-title">
          {taskTitle}
        </h2>
        <p className="routine-reminder-time">Scheduled: {scheduledTime}</p>
        <div className="routine-reminder-actions">
          <button type="button" className="routine-reminder-btn routine-reminder-btn--primary" onClick={onLogTaken}>
            Log taken
          </button>
          <button type="button" className="routine-reminder-btn routine-reminder-btn--snooze" onClick={onSnooze}>
            Snooze 10 min
          </button>
          <button type="button" className="routine-reminder-btn routine-reminder-btn--ghost" onClick={onDismiss}>
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
