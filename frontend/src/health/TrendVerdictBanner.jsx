const VERDICT_META = {
  improving: {
    label: 'Improvement seen',
    className: 'health-trend-banner health-trend-banner--improving',
    icon: '↑',
  },
  worsening: {
    label: 'Situation may be worsening',
    className: 'health-trend-banner health-trend-banner--worsening',
    icon: '↓',
  },
  stable: {
    label: 'Stable — no major change',
    className: 'health-trend-banner health-trend-banner--stable',
    icon: '→',
  },
  mixed: {
    label: 'Mixed trends',
    className: 'health-trend-banner health-trend-banner--mixed',
    icon: '↕',
  },
  unknown: {
    label: 'First report — upload another to compare',
    className: 'health-trend-banner health-trend-banner--unknown',
    icon: '◦',
  },
};

export default function TrendVerdictBanner({ trend, compact = false }) {
  if (!trend?.verdict) return null;
  const meta = VERDICT_META[trend.verdict] || VERDICT_META.unknown;

  return (
    <div className={meta.className} role="status">
      <div className="health-trend-banner__icon" aria-hidden>
        {meta.icon}
      </div>
      <div>
        <p className="health-trend-banner__title">{meta.label}</p>
        {!compact && trend.headline ? (
          <p className="health-trend-banner__headline">{trend.headline}</p>
        ) : null}
        {!compact && trend.detail ? (
          <p className="health-trend-banner__detail">{trend.detail}</p>
        ) : null}
        {!compact && (trend.improved_count > 0 || trend.worsened_count > 0) ? (
          <p className="health-trend-banner__counts">
            {trend.improved_count} improved · {trend.worsened_count} worsened · {trend.stable_count} stable
          </p>
        ) : null}
      </div>
    </div>
  );
}
