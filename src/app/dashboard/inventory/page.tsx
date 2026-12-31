'use client'

import { useId, useRef, useState } from 'react'
import { PreviewList } from '@/features/dashboard/preview-list'
import { useOrderPreview } from '@/features/dashboard/order-preview'
import { useWorkbook } from '@/features/dashboard/workbook'
import { eventHolds, stock } from '@/features/dashboard/sample'
import { SheetCell } from '@/features/dashboard/sheet-cell'
import { usePopoverPosition } from '@/features/dashboard/use-popover-position'
import { ChevronDown, History, Minus, Plus } from 'lucide-react'
import { ProductArt } from '@/features/dashboard/product-art'
import { usePrices } from '@/features/dashboard/prices'
import './inventory.css'
import { HistoryDrawer } from '@/features/dashboard/history-drawer'
import { Badge } from '@/features/dashboard/ui'

function useStockPanel() {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  usePopoverPosition(open, trigger, panel)
  return { id, trigger, panel, setOpen }
}

function Reserved({ name, total, held }: {
  name: string, total: number, held: { source: string, quantity: number, customer: string, type: string }[]
}) {
  const { id, trigger, panel, setOpen } = useStockPanel()
  return <>
    <button ref={trigger} className="reserved-count" popoverTarget={id} aria-haspopup="dialog"
      aria-label={total + ' reserved for ' + name}>{total}<ChevronDown size={13} /></button>
    <div ref={panel} id={id} popover="auto" role="dialog" aria-label={'Reservations for ' + name}
      className="stock-panel" onBeforeToggle={event => setOpen(event.newState === 'open')}>
      <strong>{name}</strong>
      <dl>{held.map(item => <div key={item.source}>
        <dt>{item.source}<small>{[item.customer, item.type].filter(Boolean).join(' · ')}</small></dt><dd>{item.quantity}</dd>
      </div>)}
        <div><dt>Total reserved</dt><dd>{total}</dd></div>
      </dl>
    </div>
  </>
}

function StockHistory() {
  const [open, setOpen] = useState(false)
  const { stockHistory } = useOrderPreview()
  const batches = Object.groupBy(stockHistory, entry => entry.batchId ?? entry.date)
  return <>
    <button className="button" onClick={() => setOpen(true)}><History size={16} /> History</button>
    {open && <HistoryDrawer title="Inventory history" icon={<History size={22} />}
      closeLabel="Close inventory history" close={() => setOpen(false)}>
      <div className="history-controls"><span>Saved changes · Philippine time</span></div>
      <div className="history-scroll">
        {!stockHistory.length && <p>No saved stock changes yet.</p>}
        {Object.entries(batches).map(([id, items]) => {
          if (!items?.length) return null
          const { date, savedBy } = items[0]
          return <section className="stock-batch" key={id}>
            <header>
              <strong>{savedBy ?? 'Account unavailable'}</strong>
              <time dateTime={date}>{new Date(date).toLocaleString('en-PH', {
                timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short',
              })}</time>
            </header>
            {items.map(({ group, method, before, after }, index) => {
              const delta = before === null ? null : after - before
              return <div className="stock-log" key={index}>
                <strong>{stock.find(item => (item.group ?? 'empty') === group)?.name}</strong>
                <strong>{delta === null ? 'Set to ' + after : (delta > 0 ? '+' : '') + delta}</strong>
                <span>{method === 'Filled' ? 'Filling adjustment' : method}</span>
                <span>{before ?? '—'} → {after}</span>
              </div>
            })}
          </section>
        })}
      </div>
    </HistoryDrawer>}
  </>
}

export default function Inventory() {
  const { products } = usePrices()
  const { orders, newSales, available: remaining, empty, uncounted, editStock, stockDelta } = useOrderPreview()
  const pending = [...newSales.map(sale => sale.order), ...orders].filter(order => !order.fulfilled && order.strawberry + order.ginger > 0)
  const workbook = useWorkbook()
  const reservations = [
    ...pending.map(order => ({
      source: 'Order #' + order.id, customer: order.customer,
      type: newSales.some(sale => sale.order.id === order.id) ? 'Draft order' : 'Pending order',
      strawberry: order.strawberry, ginger: order.ginger,
    })),
    ...(workbook ? [] : eventHolds).map(hold => ({ ...hold, customer: '' })),
  ]
  const balances = stock.map(({ name, group, threshold }) => {
    const held = reservations.flatMap(entry =>
      group && entry[group] ? [{ source: entry.source, quantity: entry[group], customer: entry.customer, type: entry.type }] : [])
    const reserved = held.reduce((sum, item) => sum + item.quantity, 0)
    const available = group ? remaining[group] : empty
    const onHand = available + reserved
    const unknown = uncounted.includes(group ?? 'empty')
    const status = unknown ? 'Count needed' : available > threshold ? 'In stock' : group ? 'Prepare more' : 'Restock cans'
    return { name, group, count: onHand, held, reserved, available, status, unknown }
  })
  const rows = balances.map(s => [s.name, stockDelta[s.group ?? 'empty'], s.unknown ? '—' : s.count, s.reserved, s.unknown ? '—' : s.available, s.status])

  return (
    <PreviewList title="Inventory" actions={<StockHistory />}
      tab="All stock"
      leading={id => {
        const group = balances.find(item => item.name === id)?.group
        const image = group ? products.find(product => product.id === group)?.image : '/empty-cans.webp'
        return <span className="stock-art" data-flavor={group}><ProductArt image={image} /></span>
      }}
      columns={['Stock group', 'Adjust by', 'On hand', 'Reserved', 'Available', 'Status']}
      rows={rows}
      searchFields={id => balances.find(item => item.name === id)?.held.flatMap(hold =>
        [hold.source, hold.customer, hold.type]) ?? []}
      tableClass="stock-sheet"
      cell={(id, label, value) => {
        const balance = balances.find(item => item.name === id)!
        if (label === 'Reserved' && balance.reserved) {
          return <Reserved name={id} total={balance.reserved} held={balance.held} />
        }
        if (label === 'Available') return <strong aria-label={'Available ' + id}>{value}</strong>
        if (label !== 'On hand' && label !== 'Adjust by') return
        const key = balance.group ?? 'empty'
        const offset = stockDelta[key]
        function apply(delta: number) {
          if (balance.available + delta < 0) return 'Cannot go below reserved stock.'
          if (balance.count + delta > 9999999) return 'Maximum 9,999,999 on hand.'
          return editStock(key, balance.count, delta, label === 'On hand' ? 'Set' : 'Adjusted')
        }
        if (label === 'On hand') return <SheetCell label={label + ' ' + id} mode="numeric"
          placeholder="—" value={balance.unknown ? '' : String(value)} commit={raw => {
            if (!/^\d{1,7}$/.test(raw)) return 'Enter a whole count.'
            return apply(Number(raw) - balance.count)
          }} />
        if (balance.unknown) return <small>Set on hand first</small>
        return <div className="stock-stepper">
          <button tabIndex={-1} aria-label={'Decrease ' + id} disabled={balance.available <= 0}
            onClick={() => apply(-1)}><Minus size={14} /></button>
          <SheetCell label={label + ' ' + id} value={String(offset)} display={offset > 0 ? '+' + offset : String(offset)}
            hint={'Change from ' + (balance.count - offset) + ' on hand'} commit={raw => {
              if (!/^[+-]?\d{1,7}$/.test(raw)) return 'Enter a signed whole number.'
              return apply(Number(raw) - offset)
            }} />
          <button tabIndex={-1} aria-label={'Increase ' + id}
            disabled={balance.count >= 9999999 || (key !== 'empty' && offset >= 0 && empty <= 0)}
            onClick={() => apply(1)}><Plus size={14} /></button>
        </div>
      }}
      format={(label, value) => label === 'Status'
        ? <Badge tone={value === 'In stock' ? 'green' : 'amber'}>{value}</Badge> : value}
      extraDetails={name => balances.find(s => s.name === name)?.held.map(item => (
        <div key={item.source}><dt>{item.source}</dt><dd>{item.quantity} reserved</dd></div>
      ))} />
  )
}
