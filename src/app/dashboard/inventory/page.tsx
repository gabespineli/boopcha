'use client'

import { useState } from 'react'
import { PreviewList } from '@/features/dashboard/preview-list'
import { useOrderPreview } from '@/features/dashboard/order-preview'
import { eventHolds, stock } from '@/features/dashboard/sample'
import { SheetCell } from '@/features/dashboard/sheet-cell'
import { Badge, DetailDialog } from '@/features/dashboard/ui'
import { Pricing } from './pricing'

const tabs = ['All stock', 'Reservations', 'Pricing', 'Price History']

function FillCans() {
  const { empty, editStock } = useOrderPreview()
  const [open, setOpen] = useState(false)
  const [strawberry, setStrawberry] = useState('')
  const [ginger, setGinger] = useState('')
  const total = Number(strawberry) + Number(ginger)
  const valid = [strawberry, ginger].every(value => /^\d{0,7}$/.test(value))
  function close() {
    setOpen(false)
    setStrawberry('')
    setGinger('')
  }
  return <>
    <button className="button primary" onClick={() => setOpen(true)}>Fill cans</button>
    {open && <DetailDialog title="Fill cans" close={close}>
      <form className="fill-cans" onSubmit={event => {
        event.preventDefault()
        if (!valid || total <= 0 || total > empty) return
        editStock('empty', -total)
        editStock('strawberry', Number(strawberry))
        editStock('ginger', Number(ginger))
        close()
      }}>
        <p>Enter finished cans by flavor. Each one uses one empty can.</p>
        <label>Strawberry Hibiscus<input inputMode="numeric" placeholder="0" value={strawberry}
          onChange={e => setStrawberry(e.target.value)} /></label>
        <label>Ginger Lemon<input inputMode="numeric" placeholder="0" value={ginger}
          onChange={e => setGinger(e.target.value)} /></label>
        <output>{!valid ? 'Enter whole counts.' : total > empty ? 'Only ' + empty + ' empty cans available.'
          : 'Empty cans remaining ' + (empty - total) + ' of ' + empty}</output>
        <footer>
          <button className="button" type="button" onClick={close}>Cancel</button>
          <button className="button primary" disabled={!valid || total <= 0 || total > empty}>Apply counts</button>
        </footer>
      </form>
    </DetailDialog>}
  </>
}

export default function Inventory() {
  const [tab, setTab] = useState(tabs[0])
  const { orders, available: remaining, empty, editStock } = useOrderPreview()
  if (tab === 'Pricing' || tab === 'Price History') return <Pricing tabs={tabs} tab={tab} onTab={setTab} />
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
    <PreviewList key={tab} title="Can Inventory"
      description="Edit on-hand or available counts. Reserved cans are set aside for pending orders and events."
      tab={tab} tabs={tabs} onTab={setTab} actions={!commitments && <FillCans />}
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
        return <SheetCell label={label + ' ' + id} mode="numeric" value={String(value)} commit={raw => {
          if (!/^\d{1,7}$/.test(raw)) return 'Enter a whole count.'
          const delta = Number(raw) - Number(value)
          if (balance.available + delta < 0) return 'Cannot go below reserved stock.'
          editStock(balance.group ?? 'empty', delta)
        }} />
      }}
      format={(label, value) => label === 'Status'
        ? <Badge tone={value === 'In stock' ? 'green' : 'amber'}>{value}</Badge> : value}
      extraDetails={name => balances.find(s => s.name === name)?.held.map(item => (
        <div key={item.source}><dt>{item.source}</dt><dd>{item.quantity} reserved</dd></div>
      ))} />
  )
}
