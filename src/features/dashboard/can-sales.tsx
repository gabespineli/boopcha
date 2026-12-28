'use client'

import { useState, type ReactNode } from 'react'
import { DisclosureBody } from './disclosure-body'
import { searchRows } from './search'
import { ChevronRight, MessageSquareText, SlidersHorizontal } from 'lucide-react'
import { PageFrame } from './page-frame'
import { DetailDialog, ListViews, PageHeading, SearchField, useListReady } from './ui'
import { TableHeader, type TableSort } from './table-header'
import { useOrderPreview } from './order-preview'
import { SheetCell } from './sheet-cell'
import { cents } from './amount'
import { pesos } from './sample'

const columns = [
  { label: 'Customer', sortBy: 'customer' },
  { label: 'Order', sortBy: 'quantity' },
  { label: 'Cost', sortBy: 'cost' },
  { label: 'Payment', sortBy: 'paid' },
  { label: 'Fulfillment', sortBy: 'fulfilled', className: 'sale-state' },
  { label: 'Date', sortBy: 'date', className: 'secondary-column' },
] as const
type Key = typeof columns[number]['sortBy']
const monthLabel = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila', month: 'long', year: 'numeric',
})
const dateLabel = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric',
})

export function CanSales({ title, description, actions, tabs, tab, onTab, controls, month }: {
  title: string
  description: string
  actions?: ReactNode
  tabs: string[]
  tab: string
  onTab: (value: string) => void
  controls: ReactNode
  month: string
}) {
  const { orders, toggle, editOrder, available } = useOrderPreview()
  const [closed, setClosed] = useState<string[]>([])
  const ready = useListReady()
  const [query, setQuery] = useState('')
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [filter, setFilter] = useState('All statuses')
  const [sort, setSort] = useState<TableSort<Key> | null>(null)
  const [id, setId] = useState<number | null>(null)
  const detail = orders.find(order => order.id === id)
  const matches = searchRows(query)
  const rows = orders.filter(order => {
    if (month !== 'all' && order.month !== month) return false
    if (filter === 'Paid' && !order.paid || filter === 'Unpaid' && order.paid) return false
    if (filter === 'Fulfilled' && !order.fulfilled || filter === 'Unfulfilled' && order.fulfilled) return false
    const date = new Date(order.date)
    return matches(order.customer, 'Order #' + order.id, order.channel, order.note,
      order.date, dateLabel.format(date), monthLabel.format(date),
      order.quantity + ' cans', pesos(order.cost),
      order.paid ? 'Paid' : 'Unpaid', order.fulfilled ? 'Fulfilled' : 'Unfulfilled',
      order.strawberry ? 'Strawberry Hibiscus' : '', order.ginger ? 'Ginger Lemon' : '',
      order.strawberry && order.ginger ? 'Mixed' : '', !order.strawberry && !order.ginger ? 'Unspecified' : '')
  })
  if (sort) rows.sort((a, b) => {
    const left = a[sort.column], right = b[sort.column]
    const order = typeof left === 'string' ? left.localeCompare(String(right)) : Number(left) - Number(right)
    return sort.direction === 'ascending' ? order : -order
  })

  const groups = new Map<string, typeof rows>()
  for (const row of rows) {
    if (!groups.has(row.month)) groups.set(row.month, [])
    groups.get(row.month)!.push(row)
  }
  const months = [...groups.keys()].sort()
  if (sort?.column !== 'date' || sort.direction !== 'ascending') months.reverse()

  return (
    <PageFrame width="wide" className="dashboard-stack">
      <PageHeading title={title} description={description} demoLabel>{actions}</PageHeading>
      <section className="list-surface" aria-label={title} inert={!ready}>
        <ListViews label="Sales views" options={tabs.map(label => ({ id: label, label }))} value={tab} onChange={onTab} />
        <div className="table-toolbar sales-tools">
          <SearchField label="Search orders, customers, amounts, flavors or notes" value={query} count={rows.length} onChange={value => { setQuery(value); setClosed([]) }} />
          <select disabled={!ready} aria-label="Order status" value={filter} onChange={e => { setFilter(e.target.value); setClosed([]) }}>
            {['All statuses', 'Unpaid', 'Paid', 'Unfulfilled', 'Fulfilled'].map(value => <option key={value}>{value}</option>)}
          </select>
          <button className="sales-options-button" aria-expanded={optionsOpen} aria-controls="sales-options"
            aria-label="Display options" data-active={month !== 'all' || !!sort} onClick={() => setOptionsOpen(!optionsOpen)}>
            <SlidersHorizontal size={17} />
          </button>
          <div id="sales-options" data-open={optionsOpen} onChange={() => { setClosed([]) }}>
            {controls}
            <select className="mobile-sort" aria-label="Sort orders" value={sort ? sort.column + ':' + sort.direction : ''}
              onChange={event => {
                const [key, direction] = event.target.value.split(':')
                const column = columns.find(c => c.sortBy === key)
                setSort(column ? { column: column.sortBy, direction: direction === 'ascending' ? 'ascending' : 'descending' } : null)
              }}>
              <option value="">Default sort</option>
              {columns.map(c => <option key={c.sortBy} value={c.sortBy + ':ascending'}>{c.label} ↑</option>)}
              {columns.map(c => <option key={c.sortBy} value={c.sortBy + ':descending'}>{c.label} ↓</option>)}
            </select>
          </div>
        </div>
        {rows.length ? (
          <div className="table-scroll">
            <table className="data-table can-sales">
              <TableHeader<Key> columns={columns} sort={sort} onSort={setSort} />
              {months.map(key => {
                const items = groups.get(key)!
                const label = monthLabel.format(new Date(key + '-01'))
                const open = !closed.includes(key)
                const quantity = items.reduce((sum, row) => sum + row.quantity, 0)
                const total = items.reduce((sum, row) => sum + row.cost, 0)
                return <DisclosureBody key={key} label={label} open={open} header={
                  <tr className="month-group"><th scope="rowgroup" colSpan={columns.length}>
                    <button type="button" aria-expanded={open} onClick={() => {
                      setClosed(open ? [...closed, key] : closed.filter(k => k !== key))
                    }}>
                      <ChevronRight size={14} aria-hidden="true" />{label}
                      <span>{(query.trim() || filter !== 'All statuses') && 'Matching · '}{quantity} {quantity === 1 ? 'can' : 'cans'} · {pesos(total)}</span>
                    </button>
                  </th></tr>
                }>
                  {items.map(order => {
                    function status(field: 'paid' | 'fulfilled') {
                      const label = field === 'paid' ? 'Paid' : 'Fulfilled'
                      return (
                        <label className="order-toggle" data-checked={order[field]}>
                          <input type="checkbox" checked={order[field]} aria-label={label + ' for order #' + order.id}
                            onChange={() => toggle(order.id, field)} />
                          {order[field] ? label : field === 'paid' ? 'Unpaid' : 'Unfulfilled'}
                        </label>
                      )
                    }
                    return (
                      <tr key={order.id} className="record-row"
                        onClick={event => {
                          if (!(event.target as Element).closest('button, input, label, .sheet-cell')) setId(order.id)
                        }}>
                        <td className="sale-customer">
                          <div className="customer-cell">
                            <SheetCell label={'Customer #' + order.id} value={order.customer} commit={customer => {
                              if (!customer) return 'Enter a customer.'
                              editOrder(order.id, { customer })
                            }} />
                            <button className="detail-link" aria-haspopup="dialog" onClick={() => setId(order.id)}>
                              #{order.id}{order.note && <MessageSquareText size={12} aria-label="Has note" />}
                            </button>
                          </div>
                        </td>
                        <td className="sale-qty"><SheetCell label={'Order #' + order.id} value={order.strawberry && order.ginger ? order.strawberry + '+' + order.ginger : String(order.quantity)}
                          display={order.quantity + (order.quantity === 1 ? ' can' : ' cans')} hint="Enter cans, or strawberry+ginger for a mixed order"
                          commit={raw => {
                            if (!/^\d{1,6}(?:\+\d{1,6})?$/.test(raw)) return 'Enter cans or a split like 8+4.'
                            const [first, second] = raw.split('+').map(Number)
                            const quantity = first + (second ?? 0)
                            if (quantity < 1) return 'Enter a positive quantity.'
                            if (second === undefined && order.strawberry && order.ginger)
                              return 'Enter Strawberry + Ginger, e.g. 8+4.'
                            const strawberry = second !== undefined ? first : order.strawberry ? quantity : 0
                            const ginger = second ?? (order.ginger ? quantity : 0)
                            if (strawberry > available.strawberry + order.strawberry ||
                                ginger > available.ginger + order.ginger) return 'Insufficient stock.'
                            editOrder(order.id, { quantity, strawberry, ginger })
                          }} /></td>
                        <td className="sale-cost"><SheetCell label={'Cost #' + order.id} value={String(order.cost / 100)}
                          mode="decimal" display={pesos(order.cost)} commit={raw => {
                            const cost = cents(raw)
                            if (cost === null) return 'Enter a valid peso amount.'
                            editOrder(order.id, { cost })
                          }} /></td>
                        <td className="sale-paid">{status('paid')}</td>
                        <td className="sale-state">{status('fulfilled')}</td>
                        <td className="secondary-column"><SheetCell label={'Date #' + order.id}
                          value={order.date} display={dateLabel.format(new Date(order.date))} commit={date => {
                            if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
                              new Date(date).toISOString().slice(0, 10) !== date) return 'Use YYYY-MM-DD.'
                            editOrder(order.id, { date, month: date.slice(0, 7) })
                          }} /></td>
                      </tr>
                    )
                  })}
                </DisclosureBody>
              })}
            </table>
          </div>
        ) : <p className="empty-state" role="status">No matching records.</p>}
        {detail && (
          <DetailDialog title={'Order #' + detail.id} close={() => setId(null)}>
            <dl className="settings-summary">
              <div><dt>Customer</dt><dd>{detail.customer}</dd></div>
              <div><dt>Date</dt><dd>{dateLabel.format(new Date(detail.date))}</dd></div>
              <div><dt>Order total</dt><dd>{pesos(detail.cost)}</dd></div>
              <div><dt>Order</dt><dd>{detail.quantity} cans · {detail.channel}</dd></div>
              {detail.strawberry + detail.ginger === 0 ? <div><dt>Flavor</dt><dd>Unspecified</dd></div> : <>
                <div><dt>Strawberry Hibiscus</dt><dd>{detail.strawberry}</dd></div>
                <div><dt>Ginger Lemon</dt><dd>{detail.ginger}</dd></div>
              </>}
              <div><dt>Average per can</dt><dd>{pesos(Math.round(detail.cost / detail.quantity))}</dd></div>
              <div><dt>{detail.paid ? 'Paid' : 'Unpaid'}</dt><dd>
                <button className="button" onClick={() => toggle(detail.id, 'paid')}>
                  {detail.paid ? 'Mark as unpaid' : 'Mark as paid'}
                </button>
              </dd></div>
              <div><dt>{detail.fulfilled ? 'Fulfilled' : 'Unfulfilled'}</dt><dd>
                <button className="button" onClick={() => toggle(detail.id, 'fulfilled')}>
                  {detail.fulfilled ? 'Undo fulfillment' : 'Mark as fulfilled'}
                </button>
              </dd></div>
            </dl>
            <label className="order-note">Order note
              <textarea rows={2} value={detail.note} placeholder="Add pricing or order details"
                onChange={event => editOrder(detail.id, { note: event.target.value })} />
            </label>
            <p className="sale-note">Sample changes reset on reload. Payment and fulfillment are tracked separately.</p>
          </DetailDialog>
        )}
      </section>
    </PageFrame>
  )
}
