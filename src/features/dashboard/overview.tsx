'use client'

import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useOrderPreview } from './order-preview'
import { chartDays } from './regular-totals'
import { pesos } from './sample'
import { dashboardSections } from './navigation'
import { PageHeading } from './ui'

const pesoAxis = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  notation: 'compact',
  maximumFractionDigits: 1,
})

const metrics = [
  { id: 'sales', label: 'Can sales' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'result', label: 'Net result' },
] as const
const ranges = [
  { id: '7', label: 'Last 7 days' },
  { id: '30', label: 'Last 30 days' },
] as const
type Metric = (typeof metrics)[number]['id']
type Range = (typeof ranges)[number]['id']

const actions = [
  { ...dashboardSections.sales, description: 'Review can sales and regular expenses.' },
  { ...dashboardSections.products, description: 'Set can prices and review past rates.' },
  { ...dashboardSections.events, description: 'Compare results by event.' },
  { ...dashboardSections.inventory, description: 'Check empty cans and both flavors.' },
]

export function Overview() {
  const [metric, setMetric] = useState<Metric>('sales')
  const [range, setRange] = useState<Range>('7')
  const { orders, expenses } = useOrderPreview()
  const activity = chartDays(orders, expenses)
  const days = Number(range)
  const current = activity.slice(-days)
  const previous = activity.slice(-2 * days, -days)
  const points = current.map((day, index) => ({
    day: day.label, current: day[metric], previous: previous[index][metric],
  }))
  const selected = metrics.find(({ id }) => id === metric)!

  return (
    <>
      <PageHeading title="Overview" description="Boopcha" />
      <section
        className="panel overview-analytics"
        aria-labelledby="overview-chart-title"
      >
        <div className="overview-chart-controls">
          <div
            className="overview-metrics"
            role="group"
            aria-label="Chart metric"
          >
            {metrics.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={metric === id}
                onClick={() => setMetric(id)}
              >
                <span>{label}</span>
                <strong>
                  {pesos(current.reduce((sum, day) => sum + day[id], 0))}
                </strong>
              </button>
            ))}
          </div>
          <div className="overview-ranges" role="group" aria-label="Chart period">
            {ranges.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={range === id}
                onClick={() => setRange(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="overview-chart-heading">
          <h2 id="overview-chart-title">{selected.label} over time</h2>
          <p>{current[0].label} – {current.at(-1)?.label}, {current.at(-1)?.date.slice(0, 4)} · Philippine time</p>
        </div>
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
              <Line
                name="Previous period"
                type="monotone"
                dataKey="previous"
                stroke="var(--comparison)"
                strokeWidth={1.7}
                strokeDasharray="4 4"
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />
              <Line
                name="Current period"
                type="monotone"
                dataKey="current"
                stroke="var(--accent)"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 4 }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <ul className="overview-chart-legend" aria-label="Chart periods">
          <li>Last {days} days</li>
          <li>Previous {days} days</li>
        </ul>
      </section>

      <section
        className="overview-actions"
        aria-labelledby="overview-actions-title"
      >
        <h2 id="overview-actions-title">Quick actions</h2>
        <ul>
          {actions.map(({ icon: Icon, ...action }) => (
            <li key={action.path}>
              <Link href={action.path} className="overview-action">
                <div className="overview-action-heading">
                  <strong>{action.name}</strong>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </div>
                <p>{action.description}</p>
                <Icon
                  className="overview-action-icon"
                  size={108}
                  strokeWidth={1.2}
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
