'use client'

import { DatePicker } from './date-picker'

import { Copy, Plus, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ClipboardEvent } from 'react'
import { useOrderPreview, type Batch, type Order } from './order-preview'
import { channels, quoteOrder, storeRate, usePrices, type Rate, type StoreRate } from './prices'
import { StoreCustomer } from './store-customer'
import { FlavorFields } from './order-quantity'
import { cents } from './amount'
import { pesos } from './sample'
import { DetailDialog } from './ui'
import './batch-editor.css'

function blank(id: number, date: string) {
  return {
    id, date, name: '', amount: null as string | null, quantity: '', channel: 'Retail',
    paid: false, fulfilled: false, strawberry: '', ginger: '', note: '',
  }
}
type Line = ReturnType<typeof blank>

// A null amount follows pricing. Explicit values (including pasted zeroes) stay fixed.
function summarize(row: Line, rates: Rate[], stores: StoreRate[]) {
  const valid = [row.strawberry, row.ginger].every(value => /^\d{0,6}$/.test(value))
  const strawberry = valid ? Number(row.strawberry) : 0
  const ginger = valid ? Number(row.ginger) : 0
  const quantity = strawberry + ginger || Number(row.quantity)
  const quote = valid ? quoteOrder(rates, row.channel, row.date, { strawberry, ginger }, quantity,
    storeRate(stores, row.name, row.channel)) : null
  const suggested = quote?.total ?? null
  const amount = row.amount === null ? suggested : cents(row.amount)
  const display = row.amount ?? (suggested === null ? '' : (suggested / 100).toFixed(2))
  return { row, valid, strawberry, ginger, quantity, quote, suggested, amount, display }
}

export function BatchEditor({ kind, matchesPeriod, close, save }: {
  kind: Batch['kind']
  matchesPeriod: (date: string) => boolean
  close: () => void
  save: (batch: Batch) => void
}) {
  const { rates, stores } = usePrices()
  const { orders, available, uncounted } = useOrderPreview()
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Manila' }).format(new Date())
  const date = matchesPeriod(today) ? today : ''
  const initialCount = 5
  const [rows, setRows] = useState(() => Array.from({ length: initialCount }, (_, i) => blank(i, date)))
  const [selected, setSelected] = useState(0)
  const [error, setError] = useState('')
  const next = useRef(initialCount)
  const focus = useRef<number | null>(null)
  const form = useRef<HTMLFormElement>(null)
  useLayoutEffect(() => {
    form.current?.querySelector<HTMLInputElement>('fieldset input')?.focus()
  }, [])
  const customers = [...new Set(orders.map(order => order.customer))]
  const lines = rows.map(row => summarize(row, rates, stores))
  const active = lines.filter(({ row }) => row.name.trim() || row.quantity || row.amount || row.paid ||
    row.fulfilled || row.strawberry || row.ginger || row.note.trim())
  const remaining = {
    strawberry: available.strawberry - active.reduce((sum, line) => sum + line.strawberry, 0),
    ginger: available.ginger - active.reduce((sum, line) => sum + line.ginger, 0),
  }
  const noun = kind + (active.length === 1 ? '' : 's')

  function add(copy?: Line, count = 1) {
    const id = next.current++
    focus.current = id
    const last = rows.find(row => row.id === selected) ?? rows[rows.length - 1]
    const row = copy ? { ...copy, id } : { ...blank(id, last.date), channel: last.channel }
    const at = copy ? rows.indexOf(copy) + 1 : rows.length
    const extra = Array.from({ length: count - 1 }, () => ({ ...row, id: next.current++ }))
    setRows([...rows.slice(0, at), row, ...extra, ...rows.slice(at)])
    setError('')
  }

  function paste(event: ClipboardEvent<HTMLInputElement>, index: number) {
    const text = event.clipboardData.getData('text/plain').replace(/[\r\n]+$/, '')
    if (!text.includes('\t') && !(text.includes('\n'))) return
    event.preventDefault()
    const current = rows[index]
    const inserted: Line[] = []
    for (const line of text.split(/\r?\n/).filter(line => line.trim())) {
      const fields = line.split('\t').map(value => value.trim())
      if (fields.length === 1) {
        inserted.push({ ...blank(next.current++, current.date), name: fields[0], channel: current.channel })
        continue
      }
      // Only sales use the tracker's leading checkbox as payment.
      const checked = fields.length >= 4 && /^(true|false)$/i.test(fields[0])
        ? fields.shift()!.toLowerCase() === 'true' : false
      if (fields.length !== 3 && fields.length !== 4) {
        setError('Paste customer, cans, cost and optional notes.')
        return
      }
      const [name, second, third, fourth] = fields
      const quantity = second
      if (!/^\d+(?:\.0+)?$/.test(quantity)) {
        setError('Check the quantity column. Paste data rows without column headers.')
        return
      }
      inserted.push({
        ...blank(next.current++, current.date), name, quantity, channel: current.channel,
        paid: checked, note: fourth ?? '',
        amount: third || null,
      })
    }
    if (!inserted.length) return
    let end = index
    while (end < rows.length && end - index < inserted.length && !active.includes(lines[end])) end++
    focus.current = inserted[0].id
    setRows([...rows.slice(0, index), ...inserted, ...rows.slice(end)])
    setError('')
  }

  function navigate(event: KeyboardEvent<HTMLFieldSetElement>, index: number) {
    const input = event.target
    if (!(input instanceof HTMLInputElement) || event.nativeEvent.isComposing || event.altKey || event.defaultPrevented) return
    const row = event.currentTarget
    const cells = (node: Element) => Array.from(node.querySelectorAll<HTMLInputElement>('input'))
    const fields = cells(row)
    const col = fields.indexOf(input)
    const vertical = event.key === 'ArrowDown' || event.key === 'ArrowUp'
    const enter = event.key === 'Enter'
    if (!vertical && !enter) return
    event.preventDefault()
    if (enter && !event.shiftKey && col < 5) {
      // Fast path skips the prefilled date and calculated quantity.
      const nextField = fields.slice(Math.max(2, col + 1)).find(field => !field.readOnly)
      nextField?.focus()
      return
    }
    const step = event.key === 'ArrowUp' || event.shiftKey ? -1 : 1
    const sibling = step > 0 ? row.nextElementSibling : row.previousElementSibling
    if (sibling instanceof HTMLFieldSetElement) {
      if (enter && !active.includes(lines[index + step])) {
        const { date, channel } = rows[index]
        setRows(rows.map((line, i) => i === index + step ? { ...line, date, channel } : line))
      }
      cells(sibling)[enter ? 0 : col]?.focus()
    } else if (step > 0 && enter) add()
  }

  function submit() {
    const sales: Omit<Order, 'id'>[] = []
    if (!active.length) return setError('Enter at least one ' + kind + '.')
    for (const [index, line] of lines.entries()) {
      if (!active.includes(line)) continue
      const { row, valid, strawberry, ginger, quantity, amount } = line
      const fail = (message: string, selector: string) => {
        setError('Row ' + (index + 1) + ' — ' + message)
        form.current?.querySelectorAll('fieldset')[index]?.querySelector<HTMLInputElement>(selector)?.focus()
      }
      const name = row.name.trim()
      if (!name) return fail('Enter a customer.', 'input')
      if (!row.date) return fail('Choose a date.', '.date-entry input')
      if (!valid) return fail('Enter whole, nonnegative can counts for each flavor.', /^\d{0,6}$/.test(row.strawberry) ? '.quantity-line + .quantity-line input' : '.quantity-line input')
      if ((!Number.isInteger(quantity) || quantity < 1 || quantity > 999999))
        return fail('Enter a positive whole quantity up to 999,999.', '.quantity-line input')
      if (amount === null) return fail('Enter a nonnegative peso total with up to two decimal places.', 'input[inputmode=decimal]')
      sales.push({
        customer: name, note: row.note.trim(), cost: amount, quantity, date: row.date, month: row.date.slice(0, 7),
        amounts: row.amount === null ? line.quote?.amounts : undefined,
        channel: row.channel, strawberry, ginger, paid: row.paid, fulfilled: row.fulfilled,
      })
    }
    for (const group of ['strawberry', 'ginger'] as const) {
      if (remaining[group] < 0) {
        const count = available[group] - remaining[group]
        const flavor = group === 'strawberry' ? 'Strawberry Hibiscus' : 'Ginger Lemon'
        return setError(flavor + ' needs ' + count + ' cans. Only ' + available[group] + ' available.')
      }
    }
    save({ kind: 'sale', entries: sales })
  }

  return (
    <DetailDialog className="batch-editor batch-sales" title="Batch entry" close={close}>
      <form ref={form} onSubmit={event => { event.preventDefault(); submit() }}>
        <p>Enter advances through a sale. Paste customer, cans, cost and optional notes into Customer.</p>
        <div className="batch-scroll">
          <div className="batch-columns" aria-hidden="true">
            {['#', 'Customer', 'Date', 'Sale type', 'Strawberry', 'Ginger', 'Cans', 'Cost (₱)', 'Paid', 'Fulfilled', 'Notes', ''].map(label =>
              <span key={label}>{label}</span>)}
          </div>
        {lines.map(({ row, suggested, display, quantity, strawberry, ginger, valid }, index) => {
          const n = index + 1
          const hasBreakdown = !valid || strawberry + ginger > 0
          function update(patch: Partial<Line>) {
            setError('')
            setRows(current => current.map(item => item.id === row.id ? { ...item, ...patch } : item))
          }
          return (
            <fieldset key={row.id} onFocus={() => setSelected(row.id)}
              onKeyDownCapture={event => {
                if ((event.target as HTMLElement).getAttribute('aria-expanded') === 'true') return
                if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                  navigate(event, index)
                  if (event.defaultPrevented) event.stopPropagation()
                }
              }}
              onKeyDown={event => navigate(event, index)}>
              <legend className="sr-only">Sale {n}</legend>
              <span className="batch-index">{n}</span>
              <div className="batch-grid sale-grid">
                <label>Customer
                  <StoreCustomer label="Customer" customers={customers} onPaste={event => paste(event, index)}
                    inputRef={node => { if (node && focus.current === row.id) { node.focus(); focus.current = null } }}
                    name={row.name} channel={row.channel} change={(name, channel) => update({ name, channel })} />
                </label>
                <DatePicker label="Date" value={row.date} onChange={date => update({ date })} />
                  <label>Sale type
                    <select aria-label={'Sale type ' + n} value={row.channel} onChange={e => update({ channel: e.target.value })}>
                      {channels.map(type => <option key={type}>{type}</option>)}
                    </select>
                  </label>
                  <FlavorFields counts={row} limits={{
                    strawberry: remaining.strawberry + strawberry, ginger: remaining.ginger + ginger,
                  }} change={(key, raw) => update({ [key]: raw, quantity: Number(raw) > 0 ? '' : row.quantity })} />
                <label>Total cans
                  <input type="number" min="1" step="1" inputMode="numeric" placeholder="0"
                    readOnly={hasBreakdown} tabIndex={hasBreakdown ? -1 : undefined}
                    value={!valid ? '' : hasBreakdown ? quantity : row.quantity}
                    onChange={e => update({ quantity: e.target.value })} />
                </label>
                <label>Total cost (₱)
                  <input placeholder={quantity > 0 && suggested === null ? 'Enter cost' : '0.00'} inputMode="decimal"
                    value={display} onFocus={e => e.target.select()} onChange={e => update({ amount: !e.target.value ? null : e.target.value })}
                  />
                </label>
              </div>
                <div className="batch-options">
                  {(['paid', 'fulfilled'] as const).map(field => (
                    <label key={field} className="order-toggle" data-checked={row[field]}>
                      <input type="checkbox" checked={row[field]} onChange={e => update({ [field]: e.target.checked })} />
                      {field === 'paid' ? 'Paid' : 'Fulfilled'}
                    </label>
                  ))}
                  <input aria-label={'Order note ' + n} placeholder="Note" value={row.note}
                    onChange={e => update({ note: e.target.value })} />
                </div>
              <div className="batch-heading">
                <button type="button" className="control-button" title="Duplicate row" aria-label={'Duplicate row ' + n}
                  onClick={() => add(row)}><Copy size={14} /></button>
                <button type="button" className="control-button" title="Remove row" aria-label={'Remove row ' + n}
                  disabled={rows.length === 1} onClick={() => { setRows(rows.filter(r => r.id !== row.id)); setSelected(rows[index ? index - 1 : 1].id); setError('') }}>
                  <X size={15} />
                </button>
              </div>
            </fieldset>
          )
        })}
        </div>
        <div className="batch-tools">
          <button className="button" type="button" onClick={() => add()}><Plus size={14} />Add row</button>
          <button className="button" type="button" onClick={() => add(undefined, 5)}>+5 rows</button>
          {lines.filter(({ row, valid, quantity, suggested }) => row.id === selected && (
            !valid || !row.date || (quantity > 0 && suggested === null) || (row.amount !== null && suggested !== null)
          )).map(({ row, valid, quote, quantity, suggested, strawberry, ginger }) =>
                <div className="batch-rate" key={row.id}>
                  {!valid ? <span className="form-error">Enter whole, nonnegative counts.</span>
                    : !row.date ? 'Choose a date for pricing'
                    : suggested === null ? quote?.hint : null}
                  {valid && row.date && quantity > 0 && suggested === null && !row.amount && (strawberry || ginger) > 0 && ' · Enter cost'}
                  {row.amount !== null && suggested !== null &&
                    <button type="button" onClick={() => setRows(rows.map(item => item === row ? { ...item, amount: null } : item))}>Use {pesos(suggested)}</button>}
                </div>
          )}
        </div>
        {uncounted.some(key => key !== 'empty') && <p>Set missing flavor counts in Inventory to enable those quantities.</p>}
        <p>For orders without a flavor, enter total cans only. These orders won’t change stock.</p>
        <footer>
          {error && <p role="alert" className="form-error">{error}</p>}
          <button type="button" className="button" onClick={close}>Cancel</button>
          <button type="submit" className="button primary">Save {active.length > 1 ? active.length + ' ' + noun : kind}</button>
        </footer>
      </form>
    </DetailDialog>
  )
}
