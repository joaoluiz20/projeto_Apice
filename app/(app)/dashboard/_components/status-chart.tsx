'use client'

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts'

interface StatusChartProps {
  data: Array<{ name: string; value: number; color: string }>
}

export default function StatusChart({ data }: StatusChartProps) {
  const filteredData = (data ?? []).filter((d: any) => (d?.value ?? 0) > 0)

  if (filteredData.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
        Sem dados para exibir
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={filteredData}
          cx="50%"
          cy="50%"
          innerRadius={50}
          outerRadius={80}
          paddingAngle={5}
          dataKey="value"
        >
          {filteredData.map((entry: any, index: number) => (
            <Cell key={`cell-${index}`} fill={entry?.color ?? '#3B82F6'} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{
            backgroundColor: 'hsl(var(--popover))',
            border: '1px solid hsl(var(--border))',
            borderRadius: '8px',
            fontSize: 11,
            color: 'hsl(var(--popover-foreground))',
          }}
          itemStyle={{ color: 'hsl(var(--popover-foreground))' }}
        />
        <Legend verticalAlign="top" wrapperStyle={{ fontSize: 11, color: 'hsl(var(--muted-foreground))' }} />
      </PieChart>
    </ResponsiveContainer>
  )
}
