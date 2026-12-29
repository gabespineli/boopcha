'use client'

import Link from 'next/link'
import { ArrowUpRight, CircleUserRound } from 'lucide-react'
import { useState } from 'react'
import { MetricChart, metrics, type Metric } from './metric-chart'
import { useOrderPreview } from './order-preview'
import { chartDays } from './regular-totals'
import { pesos } from './sample'
import { dashboardSections, settingsHref } from './navigation'
import { PageHeading } from './ui'

const ranges = [
  { id: '7', label: 'Last 7 days' },
  { id: '30', label: 'Last 30 days' },
] as const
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
      <PageHeading title="Overview" description="Boopcha">
        <Link className="mobile-account" href={settingsHref('account', '/dashboard')} aria-label="Manage account">
          <CircleUserRound size={22} aria-hidden="true" />
        </Link>
      </PageHeading>
      {!activity.length ? <section className="panel overview-analytics">
        <h2>Monthly records</h2>
        <p>Historical entries have no daily dates. Open the monthly summary to see recorded totals.</p>
        <Link className="button" href="/dashboard/sales?tab=Summary&year=all">View summary</Link>
      </section> : <section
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
        <MetricChart points={points} label={selected.label} />
        <ul className="overview-chart-legend" aria-label="Chart periods">
          <li>Last {days} days</li>
          <li>Previous {days} days</li>
        </ul>
      </section>}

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
