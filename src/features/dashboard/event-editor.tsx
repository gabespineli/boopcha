'use client'

import { useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { type EventLine, type EventRecord, subtotal } from './event-model'
import { pesos } from './sample'
import { DetailDialog } from './ui'

type DraftLine = { id: number, label: string, value: string }
const blank = (id: number): DraftLine => ({ id, label: '', value: '' })
function draft(lines: EventLine[]) {
  return lines.length ? lines.map(({ label, amount }, id) => ({ id, label, value: String(amount / 100) })) : [blank(0)]
}

function parse(lines: DraftLine[]) {
  const entries: EventLine[] = []
  for (const line of lines) {
    const label = line.label.trim()
    if (!label && !line.value) continue
    if (!label || !/^\d{1,9}(?:\.\d{1,2})?$/.test(line.value)) return null
    const [whole, cents = ''] = line.value.split('.')
    entries.push({ label, amount: Number(whole) * 100 + Number(cents.padEnd(2, '0')) })
  }
  return entries
}

function Lines({ title, lines, change }: {
  title: 'Cost' | 'Income'
  lines: DraftLine[]
  change: (lines: DraftLine[]) => void
}) {
  const next = useRef(lines.length)
  const pendingFocus = useRef<number | null>(null)
  function addLine() {
    const id = next.current++
    pendingFocus.current = id
    change([...lines, blank(id)])
  }
  const entries = parse(lines)
  const total = entries && subtotal(entries)
  const suggestions = title === 'Cost'
    ? ['Registration fee', 'Transportation', 'Stickers', 'Cups', 'Food', 'Equipment']
    : ['Can sales', 'Cup sales', 'Other sales']
  return (
    <fieldset className="event-lines">
      <legend>{title === 'Cost' ? 'Initial costs' : 'Income'}</legend>
      <datalist id={title + '-labels'}>{suggestions.map(label => <option key={label} value={label} />)}</datalist>
      {lines.map((line, index) => {
        function update(patch: Partial<DraftLine>) {
          change(lines.map(item => item.id === line.id ? { ...item, ...patch } : item))
        }
        return (
          <div className="entry-line" key={line.id}>
            <input ref={node => {
              if (node && pendingFocus.current === line.id) {
                node.focus()
                pendingFocus.current = null
              }
            }} aria-label={title + ' description ' + (index + 1)} list={title + '-labels'}
              placeholder={suggestions[0]} value={line.label} onChange={e => update({ label: e.target.value })} />
            <input aria-label={title + ' amount ' + (index + 1)} placeholder="₱ Amount" inputMode="decimal"
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  addLine()
                }
              }}
              value={line.value} onChange={e => update({ value: e.target.value })} />
            <button type="button" className="control-button" aria-label={'Remove ' + title.toLowerCase() + ' ' + (index + 1)}
              onClick={() => change(lines.filter(item => item.id !== line.id))}><X size={14} /></button>
          </div>
        )
      })}
      <div className="event-sum">
        <button type="button" className="button" onClick={addLine}>
          <Plus size={14} /> Add {title.toLowerCase()}
        </button>
        <strong>{total === null ? '—' : pesos(total)}</strong>
      </div>
    </fieldset>
  )
}

export function EventEditor({ initial, close, save }: {
  initial?: EventRecord
  close: () => void
  save: (event: EventRecord) => void
}) {
  const [costs, setCosts] = useState(() => draft(initial?.costs ?? []))
  const [income, setIncome] = useState(() => draft(initial?.income ?? []))
  const [date, setDate] = useState(initial?.date ?? '')
  const [error, setError] = useState('')
  const expenses = parse(costs), receipts = parse(income)
  const spent = expenses && subtotal(expenses), earned = receipts && subtotal(receipts)
  return (
    <DetailDialog className="event-editor" title={initial ? 'Edit event' : 'Add event'} close={close}>
      <form onSubmit={e => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        const name = String(data.get('name')).trim()
        const end = String(data.get('end'))
        const cans = String(data.get('cans'))
        if (!name) return setError('Enter an event name.')
        if (!expenses || !receipts) return setError('Each line needs a description and a nonnegative peso amount with up to two decimal places.')
        save({ name, id: initial?.id ?? crypto.randomUUID(), date, end, cans: cans ? Number(cans) : null,
          costs: expenses, income: receipts })
      }}>
        <label>Event name<input name="name" required defaultValue={initial?.name} placeholder="Weekend market" /></label>
        <div className="event-dates">
          <label>Start date<input type="date" required value={date} onChange={e => setDate(e.target.value)} /></label>
          <label>End date (optional)<input name="end" type="date" min={date} defaultValue={initial?.end} /></label>
        </div>
        <Lines title="Cost" lines={costs} change={setCosts} />
        <Lines title="Income" lines={income} change={setIncome} />
        <label>Cans sold (optional)<input name="cans" type="number" min="0" max="999999999" step="1" defaultValue={initial?.cans ?? ''} /></label>
        <div className="event-sum"><strong>Net result</strong>
          <output>{earned === null || spent === null ? 'Pending' : pesos(earned - spent)}</output>
        </div>
        <p>Leave unrecorded totals blank. Enter 0 for confirmed zero. Preview changes reset on reload.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <footer><button className="button" type="button" onClick={close}>Cancel</button>
          <button className="button primary" type="submit">Save event</button></footer>
      </form>
    </DetailDialog>
  )
}
