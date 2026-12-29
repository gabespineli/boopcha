'use client'

import { useId, useRef, useState } from 'react'
import { PreviewList } from '@/features/dashboard/preview-list'
import { useOrderPreview } from '@/features/dashboard/order-preview'
import { eventHolds, stock } from '@/features/dashboard/sample'
import { SheetCell } from '@/features/dashboard/sheet-cell'
import { usePopoverPosition } from '@/features/dashboard/use-popover-position'
import { ChevronDown, Minus, Plus } from 'lucide-react'
import './inventory.css'
import { Badge } from '@/features/dashboard/ui'

const tabs = ['All stock', 'Reservations']

function useStockPanel() {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  usePopoverPosition(open, trigger, panel)
  return { id, trigger, panel, setOpen }
}

function Reserved({ name, total, held }: {
  name: string, total: number, held: { source: string, quantity: number, customer?: string }[]
}) {
  const { id, trigger, panel, setOpen } = useStockPanel()
  return <>
    <button ref={trigger} className="reserved-count" popoverTarget={id} aria-haspopup="dialog"
      aria-label={total + ' reserved for ' + name}>{total}<ChevronDown size={13} /></button>
    <div ref={panel} id={id} popover="auto" role="dialog" aria-label={'Reservations for ' + name}
      className="stock-panel" onBeforeToggle={event => setOpen(event.newState === 'open')}>
      <strong>{name}</strong>
      <dl>{held.map(item => <div key={item.source}>
        <dt>{item.source}{item.customer && <small>{item.customer}</small>}</dt><dd>{item.quantity}</dd>
      </div>)}
        <div><dt>Total reserved</dt><dd>{total}</dd></div>
      </dl>
    </div>
  </>
}

function Adjustment({ name, label, count, available, onHand, transfer, validate, adjust }: {
  name: string, label: string, count: number, available: number, onHand: number, transfer: boolean,
  validate: (delta: number) => string | undefined, adjust: (delta: number) => void
}) {
  const { id, trigger, panel, setOpen } = useStockPanel()
  const [relative, setRelative] = useState(true)
  const [raw, setRaw] = useState('')
  const delta = Number(raw) - (relative ? 0 : count)
  const error = !raw ? undefined : !(relative ? /^[+-]?\d+$/ : /^\d+$/).test(raw)
    ? 'Enter a whole count.' : validate(delta)
  const change = !raw || error ? 0 : delta

  return <>
    <button ref={trigger} type="button" popoverTarget={id} aria-haspopup="dialog"
      title="Adjust by or set to" aria-label={'Adjust ' + name + ' ' + label.toLowerCase()}>
      <ChevronDown size={14} />
    </button>
    <div ref={panel} id={id} popover="auto" role="dialog" aria-label={label + ' adjustment for ' + name}
      className="stock-panel" onBeforeToggle={event => {
        setOpen(event.newState === 'open')
        setRelative(true)
        setRaw('')
      }} onToggle={event => {
        if (event.newState === 'open') panel.current?.querySelector('input')?.focus({ preventScroll: true })
      }}>
      <strong>{name} · {label.toLowerCase()}</strong>
      <form onSubmit={event => {
        event.preventDefault()
        if (!change) return
        adjust(change)
        panel.current?.hidePopover()
        trigger.current?.focus({ preventScroll: true })
      }}>
        <div className="adjust-fields">
          <select aria-label="Adjustment type" value={relative ? 'by' : 'to'} onChange={event => {
            setRelative(event.target.value === 'by')
            setRaw('')
          }}>
            <option value="by">Adjust by</option><option value="to">Set to</option>
          </select>
          <input aria-label="Quantity" inputMode={relative ? 'text' : 'numeric'} value={raw}
            placeholder={relative ? '+12 or −3' : String(count)} onChange={event => setRaw(event.target.value.replace('−', '-'))} />
        </div>
        <dl>
          <div><dt>On hand</dt><dd>{onHand} → {onHand + change}</dd></div>
          <div><dt>Available</dt><dd>{available} → {available + change}</dd></div>
        </dl>
        {transfer && change > 0 && <small>Uses {change} empty {change === 1 ? 'can' : 'cans'}.</small>}
        {error && <small role="alert">{error}</small>}
        <footer>
          <button className="button" type="button" onClick={() => panel.current?.hidePopover()}>Cancel</button>
          <button className="button primary" disabled={!change}>Done</button>
        </footer>
      </form>
    </div>
  </>
}

export default function Inventory() {
  const [useEmpty, setUseEmpty] = useState(false)
  const [tab, setTab] = useState(tabs[0])
  const { orders, newSales, available: remaining, empty, editStock } = useOrderPreview()
  const pending = [...newSales.map(sale => sale.order), ...orders].filter(order => !order.fulfilled && order.strawberry + order.ginger > 0)
  const reservations = [
    ...pending.map(order => ({
      source: 'Order #' + order.id, customer: order.customer,
      type: newSales.some(sale => sale.order.id === order.id) ? 'Draft order' : 'Pending order',
      strawberry: order.strawberry, ginger: order.ginger,
    })),
    ...eventHolds.map(hold => ({ ...hold, customer: '' })),
  ]
  const balances = stock.map(({ name, group, threshold }) => {
    const held = reservations.flatMap(entry =>
      group && entry[group] ? [{ source: entry.source, quantity: entry[group], customer: entry.customer }] : [])
    const reserved = held.reduce((sum, item) => sum + item.quantity, 0)
    const available = group ? remaining[group] : empty
    const onHand = available + reserved
    const status = available > threshold ? 'In stock' : group ? 'Prepare more' : 'Restock cans'
    return { name, group, count: onHand, held, reserved, available, status }
  })
  const commitments = tab === 'Reservations'
  const rows = commitments
    ? reservations.map(r => [r.source, r.type, r.strawberry, r.ginger, r.strawberry + r.ginger])
    : balances
      .map(s => [s.name, s.count, s.reserved, s.available, s.status])

  return (
    <PreviewList key={tab} title="Inventory"
      description={commitments ? 'Cans held for pending orders and events.' : useEmpty
        ? 'Each increase in finished stock uses one empty can. Decreases only correct stock.'
        : 'Type a count or use − and +. Reserved cans stay set aside.'}
      tab={tab} tabs={tabs} onTab={setTab} actions={!commitments && <label className="stock-transfer">
        <input type="checkbox" checked={useEmpty} onChange={e => setUseEmpty(e.target.checked)} />
        Use empty cans for increases
      </label>}
      columns={commitments
        ? ['Reserved for', 'Type', 'Strawberry Hibiscus', 'Ginger Lemon', 'Total']
        : ['Stock group', 'On hand', 'Reserved', 'Available', 'Status']}
      rows={rows}
      searchFields={id => {
        if (!commitments) return balances.find(item => item.name === id)?.held.flatMap(hold => [hold.source, hold.customer ?? '']) ?? []
        const hold = reservations.find(r => r.source === id)
        return [hold?.customer ?? '', hold?.strawberry ? 'Strawberry Hibiscus' : '', hold?.ginger ? 'Ginger Lemon' : '']
      }}
      tableClass={commitments ? undefined : 'stock-sheet'}
      cell={(id, label, value) => {
        if (commitments) return
        const balance = balances.find(item => item.name === id)!
        if (label === 'Reserved' && balance.reserved) {
          return <Reserved name={id} total={balance.reserved} held={balance.held} />
        }
        if (label !== 'On hand' && label !== 'Available') return
        const count = Number(value)
        const transfer = useEmpty && balance.group !== null
        function validate(delta: number) {
          if (balance.available + delta < 0) return 'Cannot go below reserved stock.'
          if (balance.count + delta > 9999999) return 'Maximum 9,999,999 on hand.'
          if (transfer && delta > empty) return 'Only ' + empty + ' empty cans left.'
        }
        function adjust(delta: number) {
          const error = validate(delta)
          if (error) return error
          if (transfer && delta > 0) editStock('empty', -delta)
          editStock(balance.group ?? 'empty', delta)
        }
        return <div className="stock-control"><div className="stock-stepper">
          <button tabIndex={-1} aria-label={'Decrease ' + id + ' ' + label.toLowerCase()}
            disabled={balance.available <= 0} onClick={() => adjust(-1)}><Minus size={14} /></button>
          <SheetCell label={label + ' ' + id} mode="numeric" value={String(value)} commit={raw => {
            if (!/^\d{1,7}$/.test(raw)) return 'Enter a whole count.'
            return adjust(Number(raw) - count)
          }} />
          <button tabIndex={-1} aria-label={'Increase ' + id + ' ' + label.toLowerCase()}
            disabled={balance.count >= 9999999 || (transfer && !empty)} onClick={() => adjust(1)}><Plus size={14} /></button>
        </div>
          <Adjustment name={id} label={label} count={count} available={balance.available} onHand={balance.count}
            transfer={transfer} validate={validate} adjust={adjust} />
        </div>
      }}
      format={(label, value) => label === 'Status'
        ? <Badge tone={value === 'In stock' ? 'green' : 'amber'}>{value}</Badge> : value}
      extraDetails={name => balances.find(s => s.name === name)?.held.map(item => (
        <div key={item.source}><dt>{item.source}</dt><dd>{item.quantity} reserved</dd></div>
      ))} />
  )
}
