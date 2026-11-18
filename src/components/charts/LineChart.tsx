import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface LineChartPoint {
  label: string;
  value: number;
}

interface LuxuryLineChartProps {
  data: LineChartPoint[];
  height?: number;
  unit?: string;
}

export function LuxuryLineChart({ data, height = 260, unit = 'ر.س' }: LuxuryLineChartProps) {
  return (
    <div style={{ height }} className="w-full" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="letsRelaxRose" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#CF3A69" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#CF3A69" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#F3E8EC" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: '#8E717D', fontSize: 11 }}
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
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#F3E8EC',
              borderRadius: '10px',
              boxShadow: '0 12px 32px rgba(43, 21, 31, 0.12)',
              fontFamily: 'Tajawal, sans-serif',
              fontSize: '13px',
            }}
            formatter={(val) => [`${String(val ?? 0)} ${unit}`, 'الإيرادات']}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="#CF3A69"
            strokeWidth={2.5}
            fillOpacity={1}
            fill="url(#letsRelaxRose)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
