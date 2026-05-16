import {
  hhmm24FromMinutes,
  minutesFromClock12,
  parseHHmm24ToMinutes,
  splitMinutesToClock12,
} from '../adherence/timeUtils.js';

const HOURS_12 = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

/**
 * 12-hour alarm time picker with explicit AM / PM buttons (Routine schedule).
 * `value` / `onChange` use 24-hour `HH:mm` strings internally.
 */
export default function RoutineAlarmTimePicker({ value, onChange, id = 'routine-alarm-time' }) {
  const totalMinutes = parseHHmm24ToMinutes(value) ?? 9 * 60;
  const { hour12, minute, period } = splitMinutesToClock12(totalMinutes);

  const update = (nextHour12, nextMinute, nextPeriod) => {
    const mins = minutesFromClock12(nextHour12, nextMinute, nextPeriod);
    if (mins == null) return;
    onChange(hhmm24FromMinutes(mins));
  };

  const hourId = `${id}-hour`;
  const minuteId = `${id}-minute`;

  return (
    <div className="routine-alarm-time" role="group" aria-labelledby={`${id}-label`}>
      <div className="routine-alarm-time__row">
        <label className="routine-alarm-time__field" htmlFor={hourId}>
          <select
            id={hourId}
            className="routine-inline-input routine-alarm-time__select"
            value={hour12}
            onChange={(e) => update(Number(e.target.value), minute, period)}
            aria-label="Hour"
          >
            {HOURS_12.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
        </label>
        <span className="routine-alarm-time__colon" aria-hidden>
          :
        </span>
        <label className="routine-alarm-time__field" htmlFor={minuteId}>
          <select
            id={minuteId}
            className="routine-inline-input routine-alarm-time__select"
            value={minute}
            onChange={(e) => update(hour12, Number(e.target.value), period)}
            aria-label="Minute"
          >
            {MINUTES.map((m) => (
              <option key={m} value={m}>
                {String(m).padStart(2, '0')}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="routine-ampm-toggles" role="group" aria-label="AM or PM">
        {['AM', 'PM'].map((ap) => {
          const on = period === ap;
          return (
            <button
              key={ap}
              type="button"
              className={`routine-ampm-toggle${on ? ' is-on' : ''}`}
              aria-pressed={on}
              onClick={() => update(hour12, minute, ap)}
            >
              {ap}
            </button>
          );
        })}
      </div>
    </div>
  );
}
