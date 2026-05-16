export default function RiskBadge({ level = 'green' }) {
  const l = String(level || 'green').toLowerCase();
  const label = l === 'red' ? 'Critical' : l === 'yellow' ? 'Moderate' : 'Normal';
  return <span className={`health-badge health-badge--${l}`}>{label}</span>;
}
