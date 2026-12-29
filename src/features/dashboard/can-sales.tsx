'use client'

import { combinedPeriod } from './regular-totals'
import { DatePicker, normalizeDates } from './date-picker'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useRowWindow } from './row-window'
import { DisclosureBody } from './disclosure-body'
import { searchRows } from './search'
import { ChevronRight, Plus, SlidersHorizontal, X } from 'lucide-react'
import { PageFrame } from './page-frame'
import { DetailDialog, ListViews, PageHeading, SearchField, useListReady } from './ui'
import { TableHeader, type TableSort } from './table-header'
import { useOrderPreview } from './order-preview'
import { OrderNote } from './order-note'
import { OrderQuantity } from './order-quantity'
import { SheetCell } from './sheet-cell'
import { cents } from './amount'
import { pesos } from './sample'

const columns = [
  { label: 'Customer', sortBy: 'customer', className: 'sale-customer' },
  { label: 'Date', sortBy: 'date', className: 'sale-date' },
  { label: 'Notes', sortBy: 'note', className: 'sale-notes' },
  { label: 'Payment', sortBy: 'paid', className: 'sale-paid' },
  { label: 'Fulfillment', sortBy: 'fulfilled', className: 'sale-state' },
  { label: 'Order', sortBy: 'quantity', className: 'sale-qty' },
  { label: 'Cost', sortBy: 'cost', className: 'sale-cost' },
] as const
type Key = typeof columns[number]['sortBy']
const monthLabel = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila', month: 'long', year: 'numeric',
})
const dateLabel = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric',
})

export function CanSales({ title, description, actions, tabs, tab, onTab, controls, matchesPeriod, periodChanged, periodKey, saleDate }: {
  title: string
  description: string
  actions?: ReactNode
  tabs: string[]
  tab: string
  onTab: (value: string) => void
  controls: ReactNode
  matchesPeriod: (date: string) => boolean
  periodChanged: boolean
  periodKey: string
  saleDate: string
}) {
  const { orders, toggle, editOrder, newSales, insertSale, removeSale } = useOrderPreview()
  const table = useRef<HTMLTableElement>(null)
  const focusNew = useRef(false)
  useLayoutEffect(() => {
    if (!focusNew.current) return
    focusNew.current = false
    table.current?.querySelector<HTMLInputElement>('.new-sale .customer-cell input')?.focus()
  }, [newSales])
  const [closed, setClosed] = useState<string[]>([])
  const ready = useListReady()
  const [query, setQuery] = useState('')
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [filter, setFilter] = useState('All statuses')
  const [sort, setSort] = useState<TableSort<Key> | null>(null)
  const [id, setId] = useState<number | null>(null)
  const detail = orders.find(order => order.id === id)
  const matches = searchRows(normalizeDates(query))
  const when = (date: string) => date === combinedPeriod ? 'Apr–May 2026'
    : date.length === 7 ? monthLabel.format(new Date(date)) : dateLabel.format(new Date(date))
  const rows = orders.filter(order => {
    if (!matchesPeriod(order.date)) return false
    if (filter === 'Paid' && !order.paid || filter === 'Unpaid' && order.paid) return false
    if (filter === 'Fulfilled' && !order.fulfilled || filter === 'Unfulfilled' && order.fulfilled !== false) return false
    return matches(order.customer, 'Order #' + order.id, order.channel, order.note,
      order.date, when(order.date), order.date === combinedPeriod ? 'April May' : monthLabel.format(new Date(order.date)),
      order.quantity + ' cans', pesos(order.cost),
      order.paid ? 'Paid' : 'Unpaid', order.fulfilled === null ? 'Unknown' : order.fulfilled ? 'Fulfilled' : 'Unfulfilled',
      order.strawberry ? 'Strawberry Hibiscus' : '', order.ginger ? 'Ginger Lemon' : '',
      order.strawberry && order.ginger ? 'Mixed' : '', !order.strawberry && !order.ginger ? 'Unspecified' : '')
  })
  rows.sort((a, b) => {
    if (!sort) return b.id - a.id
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

  if (newSales.length) {
    months.unshift('new')
    groups.set('new', newSales.map(sale => sale.order))
  }
  const { sections, loader } = useRowWindow(
    months.map(key => [key, groups.get(key)!]), closed, JSON.stringify([query, filter, sort, periodKey]),
  )
  return (
    <PageFrame width="wide" className="dashboard-stack">
      <PageHeading title={title} description={description}>{actions}
        <button type="button" className="button primary" disabled={!ready} onClick={() => {
          focusNew.current = true
          setClosed([])
          setFilter('All statuses')
          setQuery('')
          setSort(null)
          insertSale(saleDate)
        }}><Plus size={15} /> Add sale</button>
      </PageHeading>
      <section className="list-surface" aria-label={title} inert={!ready}>
        <ListViews label="Sales views" options={tabs.map(label => ({ id: label, label }))} value={tab} onChange={onTab} />
        <div className="table-toolbar sales-tools">
          <SearchField label="Search orders, customers, amounts, flavors or notes" value={query} count={rows.length} onChange={value => { setQuery(value); setClosed([]) }} />
          <select disabled={!ready} aria-label="Order status" value={filter} onChange={e => { setFilter(e.target.value); setClosed([]) }}>
            {['All statuses', 'Unpaid', 'Paid', 'Unfulfilled', 'Fulfilled'].map(value => <option key={value}>{value}</option>)}
          </select>
          <button className="sales-options-button" aria-expanded={optionsOpen} aria-controls="sales-options"
            aria-label="Display options" data-active={periodChanged || !!sort} onClick={() => setOptionsOpen(!optionsOpen)}>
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
        {months.length ? (
          <div className="table-scroll">
            <table ref={table} className="data-table can-sales">
              <TableHeader<Key> columns={columns} sort={sort} onSort={setSort} />
              {sections.map(({ group: key, items, shown }) => {
                const adding = key === 'new'
                const label = adding ? 'New sales' : key === combinedPeriod ? 'April–May 2026' : monthLabel.format(new Date(key + '-01'))
                const open = !closed.includes(key)
                const quantity = items.reduce((sum, row) => sum + row.quantity, 0)
                const total = items.reduce((sum, row) => sum + row.cost, 0)
                return <DisclosureBody key={key} label={label} open={open} header={adding ? null :
                  <tr className="month-group">
                    <th scope="rowgroup" colSpan={columns.length - 2}>
                      <button type="button" aria-expanded={open} onClick={() => {
                        setClosed(open ? [...closed, key] : closed.filter(k => k !== key))
                      }}>
                        <ChevronRight size={14} aria-hidden="true" />{label}
                        {(query.trim() || filter !== 'All statuses') && <span>Matching</span>}
                      </button>
                    </th>
                    <td className="sale-qty">{quantity} {quantity === 1 ? 'can' : 'cans'}</td>
                    <td className="sale-cost">{pesos(total)}</td>
                  </tr>
                }>
                  {shown.map(order => {
                    function status(field: 'paid' | 'fulfilled') {
                      if (field === 'fulfilled' && order.fulfilled === null) return <select
                        aria-label={'Fulfillment for order #' + order.id} value=""
                        onChange={e => editOrder(order.id, { fulfilled: e.target.value === 'yes' })}>
                        <option disabled value="">Unknown</option><option value="yes">Fulfilled</option><option value="no">Unfulfilled</option>
                      </select>
                      const label = field === 'paid' ? 'Paid' : 'Fulfilled'
                      return (
                        <label className="order-toggle" data-checked={!!order[field]}>
                          <input type="checkbox" checked={!!order[field]} aria-label={label + ' for order #' + order.id}
                            onChange={() => toggle(order.id, field)} />
                          {order[field] ? label : field === 'paid' ? 'Unpaid' : 'Unfulfilled'}
                        </label>
                      )
                    }
                    const missingPrice = adding && newSales.find(sale => sale.order.id === order.id)?.needsPrice
                    return (
                      <tr key={order.id} className={adding ? 'record-row new-sale' : 'record-row'}>
                        <td className="sale-customer">
                          <div className="customer-cell">
                            <SheetCell placeholder="Customer" label={'Customer #' + order.id} value={order.customer} commit={customer => {
                              if (!customer) return 'Enter a customer.'
                              editOrder(order.id, { customer })
                            }} />
                            {adding ? <button className="remove-sale" aria-label={'Remove sale #' + order.id}
                              onClick={() => removeSale(order.id)}><X size={14} /></button> :
                            <button className="detail-link" aria-haspopup="dialog" onClick={() => setId(order.id)}>
                              #{order.id}
                            </button>}
                          </div>
                        </td>
                        <td className="sale-date">{order.date === combinedPeriod || order.date.length === 7 ? when(order.date) : <DatePicker sheet required label={'Date #' + order.id}
                          value={order.date} onChange={date => editOrder(order.id, { date, month: date.slice(0, 7) })} />}</td>
                        <td className="sale-notes"><OrderNote order={order} /></td>
                        <td className="sale-paid">{status('paid')}</td>
                        <td className="sale-state">{status('fulfilled')}</td>
                        <td className="sale-qty"><OrderQuantity order={order} /></td>
                        <td className="sale-cost"><SheetCell label={'Cost #' + order.id}
                          hint={order.placeholder ? 'Missing price in workbook · enter actual cost' : undefined}
                          value={missingPrice || order.placeholder ? '' : String(order.cost / 100)}
                          mode="decimal" placeholder="Cost" display={order.placeholder ? 'Missing' : missingPrice ? '' : pesos(order.cost)} commit={raw => {
                            const cost = cents(raw)
                            if (cost === null) return 'Enter a valid peso amount.'
                            editOrder(order.id, { cost })
                          }} /></td>
                      </tr>
                    )
                  })}
                </DisclosureBody>
              })}
            </table>
            {loader}
          </div>
        ) : <p className="empty-state" role="status">No matching records.</p>}
        {detail && (
          <DetailDialog title={'Order #' + detail.id} close={() => setId(null)}>
            <dl className="settings-summary">
              <div><dt>Customer</dt><dd>{detail.customer}</dd></div>
              <div><dt>Date</dt><dd>{when(detail.date)}</dd></div>
              <div><dt>Order total</dt><dd>{detail.placeholder ? 'Missing' : pesos(detail.cost)}</dd></div>
              <div><dt>Order</dt><dd>{detail.quantity} cans · {detail.channel ?? 'Unspecified'}</dd></div>
              {detail.strawberry + detail.ginger === 0 ? <div><dt>Flavor</dt><dd>Unspecified</dd></div> : <>
                <div><dt>Strawberry Hibiscus</dt><dd>{detail.strawberry}</dd></div>
                <div><dt>Ginger Lemon</dt><dd>{detail.ginger}</dd></div>
              </>}
              <div><dt>Average per can</dt><dd>{detail.placeholder ? 'Missing' : pesos(Math.round(detail.cost / detail.quantity))}</dd></div>
              <div><dt>{detail.paid ? 'Paid' : 'Unpaid'}</dt><dd>
                <button className="button" onClick={() => toggle(detail.id, 'paid')}>
                  {detail.paid ? 'Mark as unpaid' : 'Mark as paid'}
                </button>
              </dd></div>
              <div><dt>{detail.fulfilled === null ? 'Unknown' : detail.fulfilled ? 'Fulfilled' : 'Unfulfilled'}</dt><dd>
                <button className="button" onClick={() => toggle(detail.id, 'fulfilled')}>
                  {detail.fulfilled ? 'Undo fulfillment' : 'Mark as fulfilled'}
                </button>
              </dd></div>
            </dl>
            <label className="order-note">Order note
              <textarea rows={2} value={detail.note} placeholder="Add pricing or order details"
                onChange={event => editOrder(detail.id, { note: event.target.value })} />
            </label>
            <p className="sale-note">Payment and fulfillment are tracked separately.</p>
          </DetailDialog>
        )}
      </section>
    </PageFrame>
  )
}
