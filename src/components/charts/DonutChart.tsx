import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

export interface DonutSlice {
  name: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  data: DonutSlice[];
  centerValue: string;
  centerLabel: string;
  height?: number;
}

export function DonutChart({
  data,
  centerValue,
  centerLabel,
  height = 200,
}: DonutChartProps) {
  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div style={{ height, width: height }} className="relative shrink-0" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="64%"
              outerRadius="88%"
              paddingAngle={3}
              stroke="none"
            >
              {data.map((entry, idx) => (
                <Cell key={`${entry.name}-${idx}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: '#FFFFFF',
                borderColor: '#F3E8EC',
                borderRadius: '10px',
                fontFamily: 'Tajawal, sans-serif',
                fontSize: '13px',
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[20px] font-bold text-[#2B151F] tabular-nums">{centerValue}</span>
          <span className="text-[11px] text-[#8E717D]">{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {data.map((slice) => (
          <div key={slice.name} className="flex items-center justify-between gap-3 text-[13px]">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: slice.color }}
              />
              <span className="text-[#5A3F4B] truncate">{slice.name}</span>
            </div>
            <span className="font-bold text-[#2B151F] tabular-nums">{slice.value}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
