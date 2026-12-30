'use client'

import { usePopoverPosition } from './use-popover-position'

import { ChevronDown, Minus, Plus } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { useOrderPreview, type Order } from './order-preview'
import { moveCell } from './sheet-cell'
import './order-quantity.css'

const flavors = [
  { key: 'strawberry', label: 'Strawberry Hibiscus' },
  { key: 'ginger', label: 'Ginger Lemon' },
] as const

type Counts = Record<'strawberry' | 'ginger' | 'unspecified', string>

type Flavor = typeof flavors[number]['key']

export function FlavorFields({ counts, limits, change }: {
  counts: Record<Flavor, string>
  limits: Record<Flavor, number>
  change: (key: Flavor, raw: string) => void
}) {
  const id = useId()
  return flavors.map(({ key, label }) => {
    const count = Number(counts[key])
    return <div className="quantity-line" key={key}>
      <label htmlFor={id + key}>{label}</label>
      <div className="quantity-stepper">
        <button type="button" tabIndex={-1} aria-label={'Decrease ' + label} disabled={!Number.isInteger(count) || count <= 0}
          onClick={() => change(key, String(count - 1))}><Minus size={14} /></button>
        <input id={id + key} inputMode="numeric" value={counts[key]} placeholder="0"
          onFocus={e => e.target.select()} onChange={e => change(key, e.target.value)}
          onKeyDown={event => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
            event.preventDefault()
            if (event.key === 'ArrowUp' && count < limits[key]) change(key, String(count + 1))
            if (event.key === 'ArrowDown' && count > 0) change(key, String(count - 1))
          }} />
        <button type="button" tabIndex={-1} aria-label={'Increase ' + label} disabled={!Number.isInteger(count) || count >= limits[key]}
          onClick={() => change(key, String(count + 1))}><Plus size={14} /></button>
      </div>
    </div>
  })
}

function breakdown(counts: Counts, order: Order, available: ReturnType<typeof useOrderPreview>['available']) {
  const strawberry = Number(counts.strawberry)
  const ginger = Number(counts.ginger)
  const quantity = strawberry + ginger || Number(counts.unspecified)
  const valid = Object.values(counts).every(raw => /^\d{0,6}$/.test(raw))
  let error = ''
  if (!valid || quantity > 999999) error = 'Enter whole counts up to 999,999 cans in total.'
  else if (!quantity) error = 'Enter at least one can.'
  else {
    for (const { key, label } of flavors) {
      const limit = available[key] + order[key]
      if (Number(counts[key]) > limit) {
        error = label + ' has a maximum of ' + limit + ' for this order.'
        break
      }
    }
  }
  const changed = strawberry !== order.strawberry || ginger !== order.ginger || quantity !== order.quantity
  return { strawberry, ginger, quantity, valid, error, changed }
}

export function OrderQuantity({ order }: { order: Order }) {
  const { available, uncounted, editOrder, editing } = useOrderPreview()
  const [counts, setCounts] = useState<Counts | null>(null)
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const cancel = useRef(false)
  const open = counts !== null
  const result = counts && breakdown(counts, order, available)
  const unassigned = !order.strawberry && !order.ginger

  usePopoverPosition(open, trigger, panel)

  function change(key: keyof Counts, raw: string) {
    if (!counts) return
    const next = { ...counts, [key]: raw }
    if (key !== 'unspecified' && Number(raw) > 0) next.unspecified = ''
    const check = breakdown(next, order, available)
    editing(check.changed && !check.error)
    setCounts(next)
  }

  function close(discard: boolean) {
    cancel.current = discard
    panel.current?.hidePopover()
    trigger.current?.focus({ preventScroll: true })
  }

  return <div className="sheet-cell order-quantity">
    <button ref={trigger} type="button" className="quantity-trigger" popoverTarget={id} aria-haspopup="dialog"
      aria-label={'Order #' + order.id + ', ' + order.quantity + (order.quantity === 1 ? ' can' : ' cans')} onKeyDown={moveCell}>
      {order.quantity ? order.quantity + (order.quantity === 1 ? ' can' : ' cans') : 'Add cans'} <ChevronDown size={13} aria-hidden="true" />
    </button>
    <div ref={panel} id={id} popover="auto" role="dialog" className="order-panel quantity-panel" aria-label={'Order breakdown #' + order.id}
      onToggle={event => {
        if (event.newState === 'open') {
          const first = event.currentTarget.querySelector('input')
          first?.focus({ preventScroll: true })
        }
      }}
      onBeforeToggle={event => {
        if (event.newState === 'open') {
          cancel.current = false
          setCounts({ strawberry: String(order.strawberry), ginger: String(order.ginger),
            unspecified: unassigned ? String(order.quantity) : '' })
        } else {
          if (!cancel.current && result?.changed && !result.error) {
            const { quantity, strawberry, ginger } = result
            editOrder(order.id, { quantity, strawberry, ginger })
          }
          editing(false)
          setCounts(null)
        }
      }}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault()
          close(true)
        }
      }}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) &&
          event.currentTarget.matches(':popover-open')) event.currentTarget.hidePopover()
      }}>
      {counts && result && <form onSubmit={event => {
        event.preventDefault()
        if (!result.error) close(false)
      }}>
        <header><strong>Order breakdown</strong><span>#{order.id}</span></header>
        {uncounted.some(key => key !== 'empty') && <p>Set missing flavor counts in Inventory to enable those quantities.</p>}
        <FlavorFields counts={counts} change={change} limits={{
          strawberry: available.strawberry + order.strawberry, ginger: available.ginger + order.ginger,
        }} />
        {unassigned && !result.strawberry && !result.ginger && <label className="quantity-line">
          Unspecified flavor
          <input inputMode="numeric" value={counts.unspecified} onFocus={e => e.target.select()}
            onChange={e => change('unspecified', e.target.value)} />
        </label>}
        <div className="quantity-total">Total
          <output>{result.valid ? result.quantity + (result.quantity === 1 ? ' can' : ' cans') : '—'}</output>
        </div>
        {result.error && <p role="alert">{result.error}</p>}
        <footer>
          <button type="button" className="button" onClick={() => close(true)}>Cancel</button>
          <button className="button primary" disabled={!!result.error}>Done</button>
        </footer>
      </form>}
    </div>
  </div>
}
