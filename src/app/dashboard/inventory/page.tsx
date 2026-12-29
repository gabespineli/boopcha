'use client'

import { useState } from 'react'
import { PreviewList } from '@/features/dashboard/preview-list'
import { useOrderPreview } from '@/features/dashboard/order-preview'
import { eventHolds, stock } from '@/features/dashboard/sample'
import { SheetCell } from '@/features/dashboard/sheet-cell'
import { Minus, Plus } from 'lucide-react'
import './inventory.css'
import { Badge } from '@/features/dashboard/ui'

const tabs = ['All stock', 'Reservations']

export default function Inventory() {
  const [useEmpty, setUseEmpty] = useState(false)
  const [tab, setTab] = useState(tabs[0])
  const { orders, available: remaining, empty, editStock } = useOrderPreview()
  const pending = orders.filter(order => !order.fulfilled && order.strawberry + order.ginger > 0)
  const reservations = [
    ...pending.map(order => ({
      source: 'Order #' + order.id, type: 'Pending order',
      strawberry: order.strawberry, ginger: order.ginger,
    })),
    ...eventHolds,
  ]
  const balances = stock.map(({ name, group, threshold }) => {
    const held = reservations.flatMap(entry =>
      group && entry[group] ? [{ source: entry.source, quantity: entry[group] }] : [])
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
        if (!commitments) return balances.find(item => item.name === id)?.held.map(hold => hold.source) ?? []
        const hold = reservations.find(r => r.source === id)
        return [hold?.strawberry ? 'Strawberry Hibiscus' : '', hold?.ginger ? 'Ginger Lemon' : '']
      }}
      tableClass={commitments ? undefined : 'stock-sheet'}
      cell={(id, label, value) => {
        if (commitments || (label !== 'On hand' && label !== 'Available')) return
        const balance = balances.find(item => item.name === id)!
        const count = Number(value)
        const transfer = useEmpty && balance.group !== null
        function adjust(delta: number) {
          if (balance.available + delta < 0) return 'Cannot go below reserved stock.'
          if (balance.count + delta > 9999999) return 'Maximum 9,999,999 on hand.'
          if (transfer && delta > 0) {
            if (delta > empty) return 'Only ' + empty + ' empty cans left.'
            editStock('empty', -delta)
          }
          editStock(balance.group ?? 'empty', delta)
        }
        return <div className="stock-stepper">
          <button tabIndex={-1} aria-label={'Decrease ' + id + ' ' + label.toLowerCase()}
            disabled={balance.available <= 0} onClick={() => adjust(-1)}><Minus size={14} /></button>
          <SheetCell label={label + ' ' + id} mode="numeric" value={String(value)} commit={raw => {
            if (!/^\d{1,7}$/.test(raw)) return 'Enter a whole count.'
            return adjust(Number(raw) - count)
          }} />
          <button tabIndex={-1} aria-label={'Increase ' + id + ' ' + label.toLowerCase()}
            disabled={balance.count >= 9999999 || (transfer && !empty)} onClick={() => adjust(1)}><Plus size={14} /></button>
        </div>
      }}
      format={(label, value) => label === 'Status'
        ? <Badge tone={value === 'In stock' ? 'green' : 'amber'}>{value}</Badge> : value}
      extraDetails={name => balances.find(s => s.name === name)?.held.map(item => (
        <div key={item.source}><dt>{item.source}</dt><dd>{item.quantity} reserved</dd></div>
      ))} />
  )
}
