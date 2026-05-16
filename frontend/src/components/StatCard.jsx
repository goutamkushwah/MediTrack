import './StatCard.css';

export default function StatCard({ title, value, className = '' }) {
  return (
    <div className={`stat-card ${className}`.trim()}>
      <h3>{title}</h3>
      <h2>{value}</h2>
    </div>
  );
}
