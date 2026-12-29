'use client'

import { DatePicker } from '@/features/dashboard/date-picker'

import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown, Plus, X } from 'lucide-react'
import { PageFrame } from '@/features/dashboard/page-frame'
import { PageHeading, SearchField, useListReady } from '@/features/dashboard/ui'
import { searchRows } from '@/features/dashboard/search'
import { EventEditor } from '@/features/dashboard/event-editor'
import { eventDate, eventTotals } from '@/features/dashboard/event-model'
import { cents } from '@/features/dashboard/amount'
import { focusCell, moveCell } from '@/features/dashboard/sheet-cell'
import { useOrderPreview } from '@/features/dashboard/order-preview'
import { useEvents, toDraft, parseEvent, type Item } from '@/features/dashboard/event-preview'
import { pesos } from '@/features/dashboard/sample'
import './events.css'

const columns = [
  { label: 'Event', sortBy: 'name' },
  { label: 'Date', sortBy: 'date' },
  { label: 'Revenue', sortBy: 'revenue' },
  { label: 'Expenses', sortBy: 'expenses' },
  { label: 'Net result', sortBy: 'result' },
] as const
type SortKey = typeof columns[number]['sortBy']
const money = (amount: number | null) => amount === null ? 'Pending' : pesos(amount)
const yearLabel = new Intl.DateTimeFormat('en-PH', { year: 'numeric', timeZone: 'Asia/Manila' })
const monthLabel = new Intl.DateTimeFormat('en-PH', { month: 'long', timeZone: 'Asia/Manila' })
const monthName = new Intl.DateTimeFormat('en-PH', { month: 'long', year: 'numeric', timeZone: 'Asia/Manila' })

function Breakdown({ title, lines, change }: { title: string, lines: Item[], change: (lines: Item[]) => void }) {
  const pending = useRef('')
  const [focused, setFocused] = useState('')
  const amountField = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (focused) amountField.current?.select()
  }, [focused])
  function add() {
    pending.current = crypto.randomUUID()
    change([...lines, { id: pending.current, label: '', amount: '' }])
  }
  return <section data-sheet>
    <h3>{title}</h3>
    {lines.map((line, index) => {
      const amount = cents(line.amount)
      const update = (patch: Partial<Item>) => change(lines.map(item => item.id === line.id ? { ...item, ...patch } : item))
      return <div key={line.id} className="event-item" data-sheet-row>
        <span className="sheet-cell">
          <input ref={input => {
            if (input && pending.current === line.id) {
              pending.current = ''
              input.focus()
            }
          }} aria-label={title + ' description ' + (index + 1)} placeholder="Description"
            aria-invalid={!line.label.trim()} value={line.label} onMouseDown={focusCell} onFocus={e => e.target.select()}
            onChange={e => update({ label: e.target.value })} onKeyDown={moveCell} />
        </span>
        <span className="sheet-cell">
          <input aria-label={title + ' amount ' + (index + 1)} inputMode="decimal" placeholder="₱ Amount"
            aria-invalid={amount === null} value={focused === line.id || amount === null ? line.amount : pesos(amount)}
            ref={focused === line.id ? amountField : undefined} onMouseDown={focusCell}
            onFocus={() => setFocused(line.id)} onBlur={() => setFocused('')}
            onChange={e => update({ amount: e.target.value })} onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && index === lines.length - 1 && amount !== null && line.label.trim()) {
                e.preventDefault()
                add()
              } else moveCell(e)
            }} />
        </span>
        <button aria-label={'Remove ' + title.toLowerCase() + ' item ' + (index + 1)}
          onClick={() => change(lines.filter(item => item.id !== line.id))}><X size={14} /></button>
      </div>
    })}
    <button className="event-add" aria-label={'Add ' + (title === 'Income' ? 'income' : 'expense') + ' item'} onClick={add}>
      <Plus size={14} /> Add item
    </button>
  </section>
}

export default function Events() {
  const { events, save, drafts, update } = useEvents()
  const { dirty } = useOrderPreview()
  const currentYear = yearLabel.format(new Date())
  const [year, setYear] = useState(currentYear)
  const [month, setMonth] = useState('all')
  const ready = useListReady()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('date-desc')
  const [column, direction] = sort.split('-') as [SortKey, string]
  const [opened, setOpened] = useState<string[] | null>(null)
  const [adding, setAdding] = useState(false)
  const years = [...new Set([currentYear, ...events.map(event => event.date.slice(0, 4))])].sort().reverse()
  const inYear = events.filter(event => year === 'all' || event.date.startsWith(year))
  const months = [...new Set(inYear.map(event => event.date.slice(5, 7)))].sort().reverse()
  const matches = searchRows(query)
  const rows = inYear.filter(event => month === 'all' || event.date.slice(5, 7) === month)
    .map(event => ({ ...event, ...eventTotals(event), record: event }))
    .filter(event => matches(event.name, eventDate(event), monthName.format(new Date(event.date)),
      event.date, event.end, event.cans === null ? null : event.cans + ' cans',
      money(event.expenses), money(event.revenue), money(event.result),
      ...event.costs.concat(event.income).flatMap(line => [line.label, pesos(line.amount)])))
  if (sort !== 'recent') rows.sort((a, b) => {
    const left = a[column], right = b[column]
    if (left === null || right === null) return Number(left === null) - Number(right === null)
    const order = typeof left === 'number' ? left - Number(right) : left.localeCompare(String(right))
    return direction === 'asc' ? order : -order
  })
  const newest = rows.reduce<typeof rows[number] | undefined>((latest, row) =>
    !latest || row.date > latest.date ? row : latest, undefined)
  const visible = opened ?? (newest ? [newest.id] : [])
  return (
    <PageFrame width="wide" className="dashboard-stack">
      <PageHeading title="Events" description="Select a cell to edit. Use Tab or the arrow keys to move between items.">
        <button className="button primary" disabled={!ready || dirty} onClick={() => setAdding(true)}><Plus size={15} /> Add event</button>
      </PageHeading>
      <section inert={!ready} className="list-surface" aria-label="Events">
        <div className="table-toolbar event-tools">
          <SearchField label="Search events" value={query} count={rows.length} onChange={value => { setQuery(value); setOpened(null) }} />
          <select aria-label="Event month" value={month} onChange={event => {
            setMonth(event.target.value)
            setOpened(null)
          }}>
            <option value="all">All months</option>
            {months.map(id => <option key={id} value={id}>{monthLabel.format(new Date('2000-' + id + '-01'))}</option>)}
          </select>
          <select aria-label="Event year" value={year} onChange={event => {
            const next = event.target.value
            setYear(next)
            if (!events.some(item => (next === 'all' || item.date.startsWith(next)) && item.date.slice(5, 7) === month)) setMonth('all')
            setOpened(null)
          }}>
            <option value="all">All years</option>
            {years.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
          <select aria-label="Sort events" value={sort} onChange={event => setSort(event.target.value)}>
            <option value="recent">Last edited</option>
            {columns.map(({ label, sortBy }) => <optgroup key={sortBy} label={label}>
              <option value={sortBy + '-desc'}>{sortBy === 'date' ? 'Newest first' : label + (sortBy === 'name' ? ' Z–A' : ' ↓')}</option>
              <option value={sortBy + '-asc'}>{sortBy === 'date' ? 'Oldest first' : label + (sortBy === 'name' ? ' A–Z' : ' ↑')}</option>
            </optgroup>)}
          </select>
        </div>
        <div className="event-grid">
          {rows.map(row => {
            const open = visible.includes(row.id)
            const draft = drafts[row.id] ?? toDraft(row.record)
            const totals = parseEvent(draft)
            return <article className="event-card" key={row.id} aria-label={row.name}>
              <header>
                <div className="event-name sheet-cell">
                  <input aria-label="Event name" value={draft.name} placeholder="Event name" aria-invalid={!draft.name.trim()}
                    onMouseDown={focusCell} onFocus={e => e.target.select()} onChange={e => update({ ...draft, name: e.target.value })} />
                </div>
                <div className="event-period">
                  {draft.date.length === 7 ? <span>{monthName.format(new Date(draft.date))}</span> : <DatePicker label="Start date" caption="Start" sheet required value={draft.date}
                    onChange={date => update({ ...draft, date })} />}
                  <DatePicker label="End date" caption="End" sheet value={draft.end} min={draft.date}
                    onChange={end => update({ ...draft, end })} />
                </div>
              </header>
              {totals.error && <p className="event-error" role="alert">{totals.error}</p>}
              <dl className="event-metrics">
                <div><dt>Income</dt><dd>{money(totals.revenue)}</dd></div>
                <div><dt>Expenses</dt><dd>{money(totals.expenses)}</dd></div>
                <div><dt>Net result</dt><dd className="event-result" data-loss={totals.result !== null && totals.result < 0}
                  data-profit={totals.result !== null && totals.result > 0}>{money(totals.result)}</dd></div>
              </dl>
              <div className="event-controls">
                <button className="event-toggle" aria-expanded={open} aria-label={'Breakdown for ' + row.name}
                onClick={() => setOpened(open ? visible.filter(id => id !== row.id) : [...visible, row.id])}>
                <ChevronDown size={15} /> Breakdown
              </button>
              <label className="sheet-cell event-count">Cans sold
                <input aria-label="Cans sold" inputMode="numeric" placeholder="—" value={draft.cans}
                  onMouseDown={focusCell} onFocus={e => e.target.select()} onChange={e => update({ ...draft, cans: e.target.value })} />
              </label>
              </div>
              <div className="event-reveal" inert={!open}>
                <div><div className="event-detail">
                  <Breakdown title="Income" lines={draft.income} change={income => update({ ...draft, income })} />
                  <Breakdown title="Expenses" lines={draft.costs} change={costs => update({ ...draft, costs })} />
                </div></div>
              </div>
            </article>
          })}
          {!rows.length && <p role="status" className="empty-state">No matching events.</p>}
        </div>
      </section>
      {adding && <EventEditor close={() => setAdding(false)}
        save={record => {
          save(record)
          setMonth('all')
          setYear(record.date.slice(0, 4))
          setQuery('')
          setSort('recent')
          setOpened([record.id])
          setAdding(false)
          document.getElementById('main-content')?.scrollTo(0, 0)
        }} />}
    </PageFrame>
  )
}
