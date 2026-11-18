import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface BarChartPoint {
  name: string;
  value: number;
}

interface LuxuryBarChartProps {
  data: BarChartPoint[];
  height?: number;
  unit?: string;
}

export function LuxuryBarChart({ data, height = 240, unit = 'ر.س' }: LuxuryBarChartProps) {
  return (
    <div style={{ height }} className="w-full" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#F3E8EC" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fill: '#5A3F4B', fontSize: 12 }}
            axisLine={{ stroke: '#F3E8EC' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: '#8E717D', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={48}
          />
          <Tooltip
            cursor={{ fill: 'rgba(244, 212, 222, 0.2)' }}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#F3E8EC',
              borderRadius: '10px',
              boxShadow: '0 12px 32px rgba(43, 21, 31, 0.12)',
              fontFamily: 'Tajawal, sans-serif',
              fontSize: '13px',
            }}
            formatter={(val) => [`${String(val ?? 0)} ${unit}`, 'القيمة']}
          />
          <Bar dataKey="value" fill="#CF3A69" radius={[8, 8, 0, 0]} maxBarSize={48} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
