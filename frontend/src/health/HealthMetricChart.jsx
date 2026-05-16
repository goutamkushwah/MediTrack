import { motion } from 'framer-motion';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

const COLORS = ['#0d6e9e', '#dc2626', '#ca8a04', '#7c3aed', '#059669'];

export default function HealthMetricChart({ series, metricKeys }) {
  if (!metricKeys?.length) {
    return <p className="text-sm opacity-70">Upload more reports to see trends.</p>;
  }

  const dateMap = {};
  metricKeys.forEach((key) => {
    (series[key] || []).forEach((pt) => {
      const d = pt.date?.slice(0, 10) || '—';
      if (!dateMap[d]) dateMap[d] = { date: d };
      dateMap[d][key] = pt.value;
    });
  });
  const data = Object.values(dateMap).sort((a, b) => a.date.localeCompare(b.date));

  return (
    <motion.div className="health-chart-wrap" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip />
          <Legend />
          {metricKeys.slice(0, 5).map((key, i) => (
            <Line
              key={key}
              type="monotone"
              dataKey={key}
              stroke={COLORS[i % COLORS.length]}
              strokeWidth={2}
              dot={{ r: 3 }}
              name={key.replace(/_/g, ' ')}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </motion.div>
  );
}
