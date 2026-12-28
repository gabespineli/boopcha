'use client'

import { Copy, Plus, X } from 'lucide-react'
import { useRef, useState, type ClipboardEvent } from 'react'
import { useOrderPreview, type Batch, type Expense, type Order } from './order-preview'
import { channels, quote, rateAt, usePrices, type Rate } from './prices'
import { FlavorFields } from './order-quantity'
import { cents } from './amount'
import { pesos } from './sample'
import { DetailDialog } from './ui'
import './batch-editor.css'

function blank(id: number, date: string) {
  return {
    id, date, name: '', amount: null as string | null, quantity: '', category: '', channel: 'Retail',
    paid: false, fulfilled: false, strawberry: '', ginger: '', note: '',
  }
}
type Line = ReturnType<typeof blank>

// A null amount follows pricing. Explicit values (including pasted zeroes) stay fixed.
function summarize(row: Line, rates?: Rate[]) {
  const valid = [row.strawberry, row.ginger].every(value => /^\d{0,6}$/.test(value))
  const strawberry = valid ? Number(row.strawberry) : 0
  const ginger = valid ? Number(row.ginger) : 0
  const quantity = strawberry + ginger || Number(row.quantity)
  const rate = rates && rateAt(rates, row.channel, row.date)
  const suggested = valid ? quote(rate, quantity) : null
  const amount = row.amount === null ? suggested : cents(row.amount)
  const display = row.amount ?? (suggested === null ? '' : (suggested / 100).toFixed(2))
  return { row, valid, strawberry, ginger, quantity, rate, suggested, amount, display }
}

function priceHint(rate: Rate | undefined, quantity: number, suggested: number | null, manual: boolean) {
  const action = manual ? 'manual cost' : 'enter cost'
  if (!rate) return 'No rate for this date and sale type · ' + action
  if (quantity % rate.size) return 'Partial pack of ' + rate.size + ' · ' + action
  if (quantity > 0 && suggested === null) return 'Outside price range · ' + action
  return pesos(rate.price) + (rate.size === 1 ? ' per can' : ' per pack of ' + rate.size)
}

export function BatchEditor({ kind, matchesPeriod, close, save }: {
  kind: Batch['kind']
  matchesPeriod: (date: string) => boolean
  close: () => void
  save: (batch: Batch) => void
}) {
  const { rates } = usePrices()
  const { orders, expenses, available } = useOrderPreview()
  const sale = kind === 'sale'
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Manila' }).format(new Date())
  const date = matchesPeriod(today) ? today : ''
  const [rows, setRows] = useState(() => [blank(0, date)])
  const [error, setError] = useState('')
  const next = useRef(1)
  const focus = useRef<number | null>(null)
  const customers = [...new Set(orders.map(order => order.customer))]
  const categories = [...new Set([...expenses.map(item => item.category), 'Equipment', 'Other'])]
  const lines = rows.map(row => summarize(row, sale ? rates : undefined))
  const active = lines.filter(({ row }) => row.name.trim() || row.quantity || row.amount || row.paid ||
    row.fulfilled || row.strawberry || row.ginger || row.note.trim())
  const remaining = {
    strawberry: available.strawberry - active.reduce((sum, line) => sum + line.strawberry, 0),
    ginger: available.ginger - active.reduce((sum, line) => sum + line.ginger, 0),
  }
  const noun = kind + (active.length === 1 ? '' : 's')

  function add(copy?: Line) {
    const id = next.current++
    focus.current = id
    const last = rows[rows.length - 1]
    const row = copy ? { ...copy, id } : { ...blank(id, last.date), channel: last.channel, category: last.category }
    setRows([...rows, row])
    setError('')
  }

  function paste(event: ClipboardEvent<HTMLInputElement>, index: number) {
    const text = event.clipboardData.getData('text/plain').replace(/[\r\n]+$/, '')
    if (!text.includes('\t')) return
    event.preventDefault()
    const current = rows[index]
    const inserted: Line[] = []
    for (const line of text.split(/\r?\n/).filter(line => line.trim())) {
      const fields = line.split('\t').map(value => value.trim())
      // Only sales use the tracker's leading checkbox as payment.
      const checked = fields.length >= 4 && /^(true|false)$/i.test(fields[0])
        ? fields.shift()!.toLowerCase() === 'true' : false
      if (fields.length !== 3 && fields.length !== 4) {
        setError(sale ? 'Paste customer, cans, cost and optional notes.' : 'Paste item, optional category, quantity and amount.')
        return
      }
      const [name, second, third, fourth] = fields
      const categorized = !sale && fields.length === 4
      const quantity = categorized ? third : second
      if ((sale || quantity) && !/^\d+(?:\.0+)?$/.test(quantity)) {
        setError('Check the quantity column. Paste data rows without column headers.')
        return
      }
      inserted.push({
        ...blank(next.current++, current.date), name, quantity, channel: current.channel,
        paid: sale && checked, note: sale ? fourth ?? '' : '',
        category: sale ? '' : categorized ? second : current.category || 'Uncategorized',
        amount: categorized ? fourth : third || null,
      })
    }
    if (!inserted.length) return
    const replace = !active.includes(lines[index])
    setRows([...rows.slice(0, index), ...inserted, ...rows.slice(index + Number(replace))])
    setError('')
  }

  function submit() {
    const sales: Omit<Order, 'id'>[] = []
    const costs: Expense[] = []
    if (!active.length) return setError('Enter at least one ' + kind + '.')
    for (const [index, line] of lines.entries()) {
      if (!active.includes(line)) continue
      const { row, valid, strawberry, ginger, quantity, amount } = line
      const fail = (message: string) => setError('Row ' + (index + 1) + ' — ' + message)
      const name = row.name.trim()
      if (!name) return fail(sale ? 'Enter a customer.' : 'Enter an expense description.')
      if (!row.date) return fail('Choose a date.')
      if (!valid) return fail('Enter whole, nonnegative can counts for each flavor.')
      if ((sale || row.quantity) && (!Number.isInteger(quantity) || quantity < 1 || quantity > 999999))
        return fail('Enter a positive whole quantity up to 999,999.')
      if (amount === null) return fail('Enter a nonnegative peso total with up to two decimal places.')
      if (sale) {
        sales.push({
          customer: name, note: row.note.trim(), cost: amount, quantity, date: row.date, month: row.date.slice(0, 7),
          channel: row.channel, strawberry, ginger, paid: row.paid, fulfilled: row.fulfilled,
        })
      } else {
        const category = row.category.trim() || 'Uncategorized'
        costs.push({ date: row.date, item: name, category, amount, quantity: quantity || null })
      }
    }
    for (const group of ['strawberry', 'ginger'] as const) {
      if (remaining[group] < 0) {
        const count = available[group] - remaining[group]
        const flavor = group === 'strawberry' ? 'Strawberry Hibiscus' : 'Ginger Lemon'
        return setError(flavor + ' needs ' + count + ' cans. Only ' + available[group] + ' available.')
      }
    }
    save(sale ? { kind: 'sale', entries: sales } : { kind: 'expense', entries: costs })
  }

  return (
    <DetailDialog className="batch-editor" title={'Add ' + kind} close={close}>
      <form onSubmit={event => { event.preventDefault(); submit() }}>
        <p>{sale
          ? 'Press Enter in Total cost to add a sale. Paste rows into Customer (optional paid checkbox, customer, cans, cost, optional note).'
          : 'Press Enter in Total amount to add a row. Paste rows into Description (item, optional category, quantity, amount).'}</p>
        <datalist id="batch-options">
          {(sale ? customers : categories).map(value => <option key={value} value={value} />)}
        </datalist>
        {lines.map(({ row, rate, suggested, display, quantity, strawberry, ginger, valid }, index) => {
          const n = index + 1
          const hasBreakdown = !valid || strawberry + ginger > 0
          function update(patch: Partial<Line>) {
            setError('')
            setRows(current => current.map(item => item.id === row.id ? { ...item, ...patch } : item))
          }
          return (
            <fieldset key={row.id}>
              <legend className="sr-only">{sale ? 'Sale' : 'Expense'} {n}</legend>
              <div className="batch-heading">
                <strong>{sale ? 'Sale' : 'Expense'} {n}</strong>
                <button type="button" className="control-button" title="Duplicate row" aria-label={'Duplicate row ' + n}
                  onClick={() => add(row)}><Copy size={14} /></button>
                <button type="button" className="control-button" title="Remove row" aria-label={'Remove row ' + n}
                  disabled={rows.length === 1} onClick={() => { setRows(rows.filter(r => r.id !== row.id)); setError('') }}>
                  <X size={15} />
                </button>
              </div>
              <div className={sale ? 'batch-grid sale-grid' : 'batch-grid'}
                onKeyDown={event => {
                  if (!sale || event.key !== 'Enter' || event.nativeEvent.isComposing) return
                  const field = event.target
                  if (!(field instanceof HTMLInputElement) || field.inputMode !== 'numeric') return
                  event.preventDefault()
                  const fields = Array.from(event.currentTarget.querySelectorAll<HTMLInputElement>(
                    'input[inputmode="numeric"], input[inputmode="decimal"]'
                  ))
                  fields.slice(fields.indexOf(field) + 1).find(input => !input.readOnly)?.focus()
                }}>
                <label>{sale ? 'Customer' : 'Description'}
                  <input onPaste={event => paste(event, index)} list={sale ? 'batch-options' : undefined} placeholder={sale ? 'Customer name' : 'e.g. Can labels'}
                    ref={node => { if (node && focus.current === row.id) { node.focus(); focus.current = null } }}
                    value={row.name} onChange={e => update({ name: e.target.value })} />
                </label>
                <label>Date<input type="date" value={row.date} onChange={e => update({ date: e.target.value })} /></label>
                {sale && <>
                  <label>Sale type
                    <select aria-label={'Sale type ' + n} value={row.channel} onChange={e => update({ channel: e.target.value })}>
                      {channels.map(type => <option key={type}>{type}</option>)}
                    </select>
                  </label>
                  <FlavorFields counts={row} limits={{
                    strawberry: remaining.strawberry + strawberry, ginger: remaining.ginger + ginger,
                  }} change={(key, raw) => update({ [key]: raw, quantity: Number(raw) > 0 ? '' : row.quantity })} />
                </>}
                <label>{sale ? 'Total cans' : 'Qty (optional)'}
                  <input type="number" min="1" step="1" inputMode="numeric" placeholder={sale ? '0' : undefined}
                    readOnly={hasBreakdown} tabIndex={hasBreakdown ? -1 : undefined}
                    value={!valid ? '' : hasBreakdown ? quantity : row.quantity}
                    onChange={e => update({ quantity: e.target.value })} />
                </label>
                <label>{sale ? 'Total cost (₱)' : 'Total amount (₱)'}
                  <input placeholder={sale && quantity > 0 && suggested === null ? 'Enter cost' : '0.00'} inputMode="decimal"
                    value={display} onFocus={e => e.target.select()} onChange={e => update({ amount: e.target.value })}
                    onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add() } }} />
                </label>
              </div>
              {sale ? <>
                <div className="batch-rate">
                  {!valid ? <span className="form-error">Enter whole, nonnegative counts.</span>
                    : !row.date ? 'Choose a date for pricing'
                    : priceHint(rate, quantity, suggested, !!row.amount)}
                  {row.amount !== null && suggested !== null &&
                    <button type="button" onClick={() => update({ amount: null })}>Use {pesos(suggested)}</button>}
                </div>
                <div className="batch-options">
                  {(['paid', 'fulfilled'] as const).map(field => (
                    <label key={field} className="order-toggle" data-checked={row[field]}>
                      <input type="checkbox" checked={row[field]} onChange={e => update({ [field]: e.target.checked })} />
                      {field === 'paid' ? 'Paid' : 'Fulfilled'}
                    </label>
                  ))}
                  <input aria-label={'Order note ' + n} placeholder="Order note (optional)" value={row.note}
                    onChange={e => update({ note: e.target.value })} />
                </div>
              </> : <label className="batch-category">Category
                <input list="batch-options" placeholder="Optional · Uncategorized" value={row.category}
                  onChange={e => update({ category: e.target.value })} />
              </label>}
            </fieldset>
          )
        })}
        <button className="button batch-add" type="button" onClick={() => add()}><Plus size={14} />Add another {kind}</button>
        <p>{sale && 'For orders without a flavor, enter total cans only. These orders won’t change stock. '}Preview changes reset on reload.</p>
        <footer>
          {error && <p role="alert" className="form-error">{error}</p>}
          {!sale && <output>{active.length} {noun} · {pesos(active.reduce((sum, line) => sum + (line.amount ?? 0), 0))}</output>}
          <button type="button" className="button" onClick={close}>Cancel</button>
          <button type="submit" className="button primary">Save {active.length > 1 ? active.length + ' ' + noun : kind}</button>
        </footer>
      </form>
    </DetailDialog>
  )
}
