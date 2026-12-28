'use client'

import { useState, type ReactNode } from 'react'
import { PageFrame } from './page-frame'
import { DetailDialog, ListViews, PageHeading, SearchField } from './ui'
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
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('All statuses')
  const [sort, setSort] = useState<TableSort<Key> | null>(null)
  const [id, setId] = useState<number | null>(null)
  const detail = orders.find(order => order.id === id)
  const rows = orders.filter(order => {
    if (month !== 'all' && order.month !== month) return false
    if (filter === 'Paid' && !order.paid || filter === 'Unpaid' && order.paid) return false
    if (filter === 'Fulfilled' && !order.fulfilled || filter === 'Unfulfilled' && order.fulfilled) return false
    return [order.customer, '#' + order.id, order.channel, dateLabel.format(new Date(order.date))]
      .some(value => value.toLowerCase().includes(query.trim().toLowerCase()))
  })
  if (sort) rows.sort((a, b) => {
    const left = a[sort.column], right = b[sort.column]
    const order = typeof left === 'string' ? left.localeCompare(String(right)) : Number(left) - Number(right)
    return sort.direction === 'ascending' ? order : -order
  })

  return (
    <PageFrame width="wide" className="dashboard-stack">
      <PageHeading title={title} description={description} demoLabel>{actions}</PageHeading>
      <section className="list-surface" aria-label={title}>
        <ListViews label="Sales views" options={tabs.map(label => ({ id: label, label }))} value={tab} onChange={onTab} />
        <div className="table-toolbar">
          <SearchField label="Search customer or order" value={query} onChange={setQuery} />
          <select aria-label="Order status" value={filter} onChange={e => setFilter(e.target.value)}>
            {['All statuses', 'Unpaid', 'Paid', 'Unfulfilled', 'Fulfilled'].map(value => <option key={value}>{value}</option>)}
          </select>
          {controls}
        </div>
        {rows.length ? (
          <div className="table-scroll">
            <table className="data-table can-sales">
              <TableHeader<Key> columns={columns} sort={sort} onSort={setSort} />
              <tbody>
                {rows.map(order => {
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
                    <tr key={order.id} className="record-row">
                      <td>
                        <div className="customer-cell">
                          <SheetCell label={'Customer #' + order.id} value={order.customer} commit={customer => {
                            if (!customer) return 'Enter a customer.'
                            editOrder(order.id, { customer })
                          }} />
                          <button className="detail-link" aria-haspopup="dialog" onClick={() => setId(order.id)}>
                            #{order.id}
                          </button>
                        </div>
                        <div className="compact-fulfillment">{status('fulfilled')}</div>
                      </td>
                      <td><SheetCell label={'Order #' + order.id} value={order.strawberry && order.ginger ? order.strawberry + '+' + order.ginger : String(order.quantity)}
                        display={order.quantity + ' cans'} hint="Enter cans, or strawberry+ginger for a mixed order"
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
                      <td><SheetCell label={'Cost #' + order.id} value={String(order.cost / 100)}
                        mode="decimal" display={pesos(order.cost)} commit={raw => {
                          const cost = cents(raw)
                          if (cost === null) return 'Enter a valid peso amount.'
                          editOrder(order.id, { cost })
                        }} /></td>
                      <td>{status('paid')}</td>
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
              </tbody>
            </table>
          </div>
        ) : <p className="empty-state" role="status">No matching records.</p>}
        {detail && (
          <DetailDialog title={'Order #' + detail.id} close={() => setId(null)}>
            <dl className="settings-summary">
              <div><dt>Customer</dt><dd>{detail.customer}</dd></div>
              <div><dt>Date</dt><dd>{dateLabel.format(new Date(detail.date))}</dd></div>
              <div><dt>Order</dt><dd>{detail.quantity} cans · {detail.channel}</dd></div>
              {detail.strawberry + detail.ginger === 0 ? <div><dt>Flavor</dt><dd>Unspecified</dd></div> : <>
                <div><dt>Strawberry Hibiscus</dt><dd>{detail.strawberry}</dd></div>
                <div><dt>Ginger Lemon</dt><dd>{detail.ginger}</dd></div>
              </>}
              <div><dt>Cost</dt><dd>{pesos(detail.cost)}</dd></div>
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
            <p className="sale-note">Sample changes reset on reload. Payment and fulfillment are tracked separately.</p>
          </DetailDialog>
        )}
      </section>
    </PageFrame>
  )
}
