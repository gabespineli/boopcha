'use client'

import { useState } from 'react'
import { pesos } from './sample'
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const pesoAxis = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  notation: 'compact',
  maximumFractionDigits: 1,
})

export const metrics = [
  { id: 'sales', label: 'Can sales' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'result', label: 'Net result' },
] as const

export type Metric = (typeof metrics)[number]['id']
type Point = { day: string, current: number | null, previous?: number }

export function MetricChart({ points, label, monthly = false }: {
  points: Point[]
  label: string
  monthly?: boolean
}) {
  return (
    <div className="overview-rechart">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart
          data={points}
          margin={{ top: 12, right: 14, bottom: 4, left: 0 }}
          accessibilityLayer
        >
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis
            dataKey="day"
            tick={{ fill: 'var(--muted-ink)', fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            tickMargin={9}
            minTickGap={14}
            interval="preserveStartEnd"
          />
          <YAxis
            width={58}
            domain={['auto', 'auto']}
            tick={{ fill: 'var(--muted-ink)', fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            minTickGap={10}
            tickFormatter={(value: number) =>
              pesoAxis.format(value / 100)
            }
          />
          <Tooltip
            formatter={(value) =>
              pesos(Number(value))
            }
          />
          {!monthly && <Line
            name="Previous period"
            type="monotone"
            dataKey="previous"
            stroke="var(--comparison)"
            strokeWidth={1.7}
            strokeDasharray="4 4"
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />}
          <Line
            name={monthly ? label : "Current period"}
            type="monotone"
            dataKey="current"
            stroke="var(--accent)"
            strokeWidth={2.5}
            dot={monthly ? { r: 3 } : false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

type Month = { id: string, sales: number, expenses: number | null, result: number | null }
const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function AnnualChart({ months, year }: { months: Month[], year: string }) {
  const [metric, setMetric] = useState<Metric>('result')
  const label = metrics.find(item => item.id === metric)!.label
  const years = year === 'all' ? [...new Set(months.map(row => row.id.slice(0, 4)))].sort() : [year]
  const byMonth = new Map(months.map(row => [row.id, row]))
  const points = years.flatMap(y => labels.map((name, index) => ({
    day: years.length > 1 ? name + ' ' + y.slice(2) : name,
    current: byMonth.get(y + '-' + String(index + 1).padStart(2, '0'))?.[metric] ?? null,
  })))
  const recorded = points.filter(point => point.current !== null)
  const peak = recorded.reduce((best, point) => (point.current! > best.current! ? point : best), recorded[0])

  return (
    <section className="panel overview-analytics annual-chart" aria-labelledby="annual-title">
      <div className="overview-metrics" role="group" aria-label="Annual metric">
        {metrics.map(({ id, label }) => {
          const values = months.map(row => row[id]).filter(value => value !== null)
          const pending = id === 'result' && values.length !== months.length
          return <button key={id} type="button" aria-label={'Chart ' + label} aria-pressed={metric === id}
            onClick={() => setMetric(id)}>
            <span>{label}</span>
            <strong>{pending ? 'Pending' : values.length ? pesos(values.reduce((sum, value) => sum + value, 0)) : '—'}</strong>
          </button>
        })}
      </div>
      <div className="overview-chart-heading">
        <h2 id="annual-title">{label} by month · {year === 'all' ? 'All years' : year}</h2>
        <p>{peak ? recorded.length + ' of ' + points.length + ' months recorded · Highest in ' + peak.day + ' (' + pesos(peak.current!) + ')' : metric === 'result' && months.length
          ? 'Net is pending until each month has recorded expenses and all missing amounts are entered.'
          : 'No monthly figures recorded yet.'}</p>
      </div>
      {months.some(row => row.id.includes('/')) && <p>April–May is included in totals as one combined period and omitted from monthly points.</p>}
      {months.some(row => row.expenses === null) && <p>Net uses recorded amounts only. Some months have no expense totals.</p>}
      {peak && <MetricChart points={points} label={label} monthly />}
    </section>
  )
}
