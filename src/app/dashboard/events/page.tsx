'use client'

import { useState } from 'react'
import { ChevronRight, Pencil, Plus } from 'lucide-react'
import { PageFrame } from '@/features/dashboard/page-frame'
import { PageHeading, SearchField, useListReady } from '@/features/dashboard/ui'
import { TableHeader, type TableSort } from '@/features/dashboard/table-header'
import { DisclosureBody } from '@/features/dashboard/disclosure-body'
import { searchRows } from '@/features/dashboard/search'
import { EventEditor } from '@/features/dashboard/event-editor'
import { eventDate, eventTotals, subtotal, type EventLine, type EventRecord } from '@/features/dashboard/event-model'
import { useEvents } from '@/features/dashboard/event-preview'
import { pesos } from '@/features/dashboard/sample'
import './events.css'

const columns = [
  { label: 'Event', sortBy: 'name' },
  { label: 'Date', sortBy: 'date', className: 'event-date' },
  { label: 'Revenue', sortBy: 'revenue', className: 'secondary-column' },
  { label: 'Expenses', sortBy: 'expenses', className: 'secondary-column' },
  { label: 'Net result', sortBy: 'result', className: 'event-result' },
] as const
type SortKey = typeof columns[number]['sortBy']
const money = (amount: number | null) => amount === null ? 'Pending' : pesos(amount)
const monthName = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric', timeZone: 'Asia/Manila' })

function Breakdown({ title, lines, cans }: { title: string, lines: EventLine[], cans?: number | null }) {
  return (
    <section>
      <h3>{title}</h3>
      <dl>
        {lines.map((line, index) => <div key={index}><dt>{line.label}</dt><dd>{pesos(line.amount)}</dd></div>)}
        {cans != null && <div><dt>Cans sold</dt><dd>{cans} cans</dd></div>}
        {!lines.length && <div><dt>No amounts recorded</dt></div>}
      </dl>
      <div className="event-sum"><strong>{title === 'Income' ? 'Total income' : 'Total costs'}</strong>
        <strong>{money(subtotal(lines))}</strong></div>
    </section>
  )
}

export default function Events() {
  const { events, save } = useEvents()
  const [month, setMonth] = useState('')
  const ready = useListReady()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<TableSort<SortKey> | null>(null)
  const [closed, setClosed] = useState<string[]>([])
  const [editing, setEditing] = useState<EventRecord | 'new' | null>(null)
  const months = [...new Set(events.map(event => event.date.slice(0, 7)))].sort().reverse()
  const matches = searchRows(query)
  const rows = events.filter(event => event.date.startsWith(month))
    .map(event => ({ ...event, ...eventTotals(event) }))
    .filter(event => matches(event.name, eventDate(event), monthName.format(new Date(event.date)),
      event.date, event.end, event.cans === null ? null : event.cans + ' cans',
      money(event.expenses), money(event.revenue), money(event.result),
      ...event.costs.concat(event.income).flatMap(line => [line.label, pesos(line.amount)])))
  if (sort) rows.sort((a, b) => {
    const left = a[sort.column], right = b[sort.column]
    if (left === null || right === null) return Number(left === null) - Number(right === null)
    const order = typeof left === 'number' ? left - Number(right) : left.localeCompare(String(right))
    return sort.direction === 'ascending' ? order : -order
  })
  const expanded = rows.some(row => !closed.includes(row.id))
  return (
    <PageFrame width="wide" className="dashboard-stack">
      <PageHeading title="Events" description="Track costs and income for each event separately from regular can sales." demoLabel>
        <button className="button primary" onClick={() => setEditing('new')}><Plus size={15} /> Add event</button>
      </PageHeading>
      <section inert={!ready} className="list-surface" aria-label="Events">
        <div className="table-toolbar">
          <SearchField label="Search events" value={query} count={rows.length} onChange={value => { setQuery(value); setClosed([]) }} />
          <select aria-label="Event month" value={month} onChange={event => {
            setMonth(event.target.value)
            setClosed([])
          }}>
            <option value="">All months</option>
            {months.map(id => <option key={id} value={id}>{monthName.format(new Date(id + '-01'))}</option>)}
          </select>
          <button className="button" disabled={!rows.length} onClick={() => setClosed(expanded ? rows.map(row => row.id) : [])}>
            {expanded ? 'Collapse all' : 'Expand all'}
          </button>
        </div>
        <div className="table-scroll list-scroll">
          <table className="data-table events-table">
            <TableHeader<SortKey> columns={columns} sort={sort} onSort={setSort} />
            {rows.map(row => {
              const open = !closed.includes(row.id)
              return (
                <DisclosureBody key={row.id} label={row.name} open={open} header={
                  <tr className="record-row">
                    <td>
                      <button className="row-link detail-link" aria-expanded={open}
                        onClick={() => setClosed(open ? [...closed, row.id] : closed.filter(id => id !== row.id))}>
                        <ChevronRight size={15} aria-hidden="true" />{row.name}
                      </button>
                      <small>{eventDate(row)}</small>
                    </td>
                    <td className="event-date">{eventDate(row)}</td>
                    <td className="secondary-column">{money(row.revenue)}</td>
                    <td className="secondary-column">{money(row.expenses)}</td>
                    <td className="event-result" data-loss={row.result !== null && row.result < 0}>{money(row.result)}</td>
                  </tr>
                }>
                  <tr className="event-detail">
                    <td colSpan={columns.length}>
                      <div className="event-columns">
                        <Breakdown title="Initial costs" lines={row.costs} />
                        <Breakdown title="Income" lines={row.income} cans={row.cans} />
                      </div>
                      <button className="button" aria-label={'Edit ' + row.name} onClick={() => setEditing(row)}>
                        <Pencil size={13} /> Edit event
                      </button>
                    </td>
                  </tr>
                </DisclosureBody>
              )
            })}
          </table>
          {!rows.length && <p role="status" className="empty-state">No matching events.</p>}
        </div>
      </section>
      {editing && <EventEditor initial={editing === 'new' ? undefined : editing} close={() => setEditing(null)}
        save={record => {
          save(record)
          setMonth('')
          setQuery('')
          setSort(null)
          setClosed(closed.filter(id => id !== record.id))
          setEditing(null)
          document.getElementById('main-content')?.scrollTo(0, 0)
        }} />}
    </PageFrame>
  )
}
