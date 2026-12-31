'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useSavedState, useWorkbook } from './workbook'
import { quoteOrder, storeRate, usePrices } from './prices'
import { useEvents } from './event-preview'
import { activity, eventHolds, sampleOrders, stock } from './sample'

type SampleOrder = typeof sampleOrders[number]
export type Order = Omit<SampleOrder, 'amounts' | 'channel' | 'fulfilled'> & { channel: string | null, fulfilled: boolean | null, amounts?: SampleOrder['amounts'], placeholder?: boolean, sourceRow?: number }
export type Expense = {
  date: string
  sourceRow?: number
  placeholder?: boolean
  needsPrice?: boolean
  item: string
  amount: number
  quantity: number | null
}
export type Batch = { kind: 'sale', entries: Omit<Order, 'id'>[] }

type NewSale = { order: Order, manual: boolean, needsPrice: boolean }

export type StockChange = {
  batchId?: string
  savedBy?: string
  group: StockKey
  method: 'Set' | 'Adjusted' | 'Filled'
  before: number | null
  after: number
  date: string
}

type OrderPreview = {
  newSales: NewSale[]
  insertExpenses: (rows: Expense[], replace?: number) => void
  insertSale: (date: string) => void
  removeSale: (id: number) => void
  orders: Order[]
  expenses: Expense[]
  available: { strawberry: number, ginger: number }
  dirty: boolean
  editOrder: (id: number, patch: Partial<Omit<Order, 'id'>>) => void
  editExpense: (index: number, patch: Partial<Expense>) => void
  stockHistory: StockChange[]
  stockDelta: Record<StockKey, number>
  editStock: (group: StockKey, before: number, delta: number, method: 'Set' | 'Adjusted') => string | void
  editing: (active: boolean) => void
  empty: number
  uncounted: StockKey[]
  addBatch: (batch: Batch) => void
  toggle: (id: number, field: 'paid' | 'fulfilled') => void
}

const Preview = createContext<OrderPreview | null>(null)
const sampleItems: Record<string, string> = {
  Packaging: 'Can labels', Labor: 'Packing shift', Ingredients: 'Tea leaves', Supplies: 'Cleaning supplies',
}
const initialExpenses: Expense[] = activity.map(day => ({
  date: day.date, item: sampleItems[day.category], amount: day.expenses, quantity: null,
})).reverse()
type StockKey = 'strawberry' | 'ginger' | 'empty'
const initial = {
  orders: sampleOrders as Order[], expenses: initialExpenses,
  adjustments: { strawberry: 0, ginger: 0, empty: 0 },
}

function remaining(orders: Order[], group: 'strawberry' | 'ginger', workbook: boolean, live: boolean) {
  const opening = live ? 0 : stock.find(item => item.group === group)!.count
  if (workbook) return opening - orders.reduce((sum, row) => sum + row[group], 0)
  // Starting stock already accounts for the fulfilled sample orders.
  return opening + sampleOrders.reduce((sum, row) => sum + (row.fulfilled ? row[group] : 0), 0)
    - eventHolds.reduce((sum, row) => sum + row[group], 0)
    - orders.reduce((sum, row) => sum + row[group], 0)
}

export function OrderPreviewProvider({ children }: { children: ReactNode }) {
  const { rates, stores } = usePrices()
  const [newSales, setNewSales] = useState<NewSale[]>([])
  const source = useWorkbook()
  const workbook = !!source
  const live = !!source?.email
  const [saved, setSaved] = useSavedState('ledger', initial)
  const [draft, setDraft] = useState(saved)
  const [typing, editing] = useState(false)
  const { orders, expenses, adjustments } = draft
  const events = useEvents()
  const incomplete = newSales.find(({ order, needsPrice }) => !order.customer.trim() || !order.quantity || needsPrice)
  const pendingExpense = expenses.find(row => !row.item)
  const missing = pendingExpense ? 'Enter item' : incomplete && (!incomplete.order.customer.trim() ? 'Enter customer' :
    !incomplete.order.quantity ? 'Add cans' : 'Enter cost')
  const dirty = newSales.length > 0 || typing || draft !== saved || events.dirty
  const combined = [...newSales.map(sale => sale.order), ...orders]
  const available = {
    strawberry: remaining(combined, 'strawberry', workbook, live) + (adjustments.strawberry ?? 0),
    ginger: remaining(combined, 'ginger', workbook, live) + (adjustments.ginger ?? 0),
  }
  const empty = (live ? 0 : stock[0].count) + (adjustments.empty ?? 0)
  const uncounted = (Object.keys(adjustments) as StockKey[]).filter(key => adjustments[key] === null)

  useEffect(() => {
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function saveLedger(next: typeof draft) {
    const history = saved.stockHistory ?? []
    const pending = (next.stockHistory ?? []).slice(0, (next.stockHistory?.length ?? 0) - history.length)
    if (pending.length) {
      const batchId = crypto.randomUUID()
      const date = new Date().toISOString()
      const totals = new Map<StockKey, StockChange>()
      for (const entry of pending.reverse()) {
        const first = totals.get(entry.group)
        totals.set(entry.group, {
          ...entry, batchId, date, savedBy: source?.email ?? 'Local preview',
          before: first ? first.before : entry.before,
          method: entry.method === 'Filled' && first ? first.method : entry.method,
        })
      }
      const changed = [...totals.values()].filter(entry => entry.before !== entry.after)
      next = { ...next, stockHistory: [...changed, ...history] }
    }
    setSaved(next)
    setDraft(next)
  }

  function addBatch(batch: Batch) {
    const next = { ...draft }
    const firstId = orders.reduce((max, order) => Math.max(max, order.id), 0) + 1
    next.orders = [...batch.entries.map((row, i) => ({ ...row, id: firstId + i })), ...orders]
    saveLedger(next)
  }
  function insertExpenses(rows: Expense[], replace?: number) {
    setDraft(current => {
      const expenses = [...current.expenses]
      expenses.splice(replace ?? 0, replace === undefined ? 0 : 1, ...rows)
      return { ...current, expenses }
    })
  }
  function insertSale(date: string) {
    const id = combined.reduce((max, row) => Math.max(max, row.id), 0) + 1
    const order = { id, date, month: date.slice(0, 7), customer: '', channel: 'Retail', note: '',
      cost: 0, quantity: 0, strawberry: 0, ginger: 0, paid: false, fulfilled: false }
    setNewSales(current => [{ order, manual: false, needsPrice: true }, ...current])
  }
  function removeSale(id: number) {
    setNewSales(current => current.filter(sale => sale.order.id !== id))
  }
  function commit() {
    events.commit()
    const next = { ...draft, orders: combined, expenses: expenses.map(row =>
      row.needsPrice ? { ...row, needsPrice: false, placeholder: true } : row) }
    saveLedger(next)
    setNewSales([])
    editing(false)
  }
  function editOrder(id: number, patch: Partial<Omit<Order, 'id'>>) {
    if (newSales.some(sale => sale.order.id === id)) {
      setNewSales(current => current.map(sale => {
        if (sale.order.id !== id) return sale
        const order = { ...sale.order, ...patch }
        if ('cost' in patch || sale.manual) return { order: { ...order, amounts: undefined }, manual: true, needsPrice: false }
        const quote = quoteOrder(rates, order.channel ?? '', order.date, order, order.quantity,
          storeRate(stores, order.customer, order.channel ?? ''))
        return { order: { ...order, cost: quote.total ?? 0, amounts: quote.amounts },
          manual: false, needsPrice: quote.total === null }
      }))
      return
    }
    if ('cost' in patch) patch = { ...patch, placeholder: false }
    // A manual price or quantity edit invalidates the original per-flavor amounts.
    const resetSplit = 'cost' in patch || 'quantity' in patch
    setDraft(current => ({ ...current, orders: current.orders.map(order =>
      order.id === id ? { ...order, ...patch, amounts: resetSplit ? undefined : order.amounts } : order) }))
  }
  function editExpense(index: number, patch: Partial<Expense>) {
    if ('amount' in patch && !patch.placeholder) patch = { ...patch, placeholder: false }
    setDraft(current => ({ ...current, expenses: current.expenses.map((row, i) =>
      i === index ? { ...row, ...patch } : row) }))
  }
  function change(key: StockKey) {
    const current = adjustments[key]
    if (current === null) return 0
    // The first live count offsets past deliveries. Only cans still on hand use empties.
    const baseline = saved.adjustments[key] ?? (live && key !== 'empty'
      ? combined.reduce((sum, order) => sum + (order.fulfilled ? order[key] : 0), 0)
      : 0)
    return current - baseline
  }
  const filled = (key: StockKey, delta = 0) => Math.max(0, change(key) + delta)
  const stockDelta = {
    strawberry: change('strawberry'), ginger: change('ginger'),
    empty: change('empty'),
  }
  function editStock(group: StockKey, before: number, delta: number, method: 'Set' | 'Adjusted') {
    const used = group === 'empty' ? 0 : uncounted.includes(group)
      ? before + delta : filled(group, delta) - filled(group)
    if (used > 0 && uncounted.includes('empty')) return 'Set empty cans first.'
    if (used > empty) return 'Not enough empty cans.'
    const date = new Date().toISOString()
    const entries: StockChange[] = [{
      group, method, before: uncounted.includes(group) ? null : before, after: before + delta, date,
    }]
    const next = { ...adjustments, [group]: (adjustments[group] ?? 0) + delta }
    if (used) {
      next.empty = (adjustments.empty ?? 0) - used
      entries.push({ group: 'empty', method: 'Filled', before: empty, after: empty - used, date })
    }
    setDraft({ ...draft, adjustments: next, stockHistory: [...entries, ...(draft.stockHistory ?? [])] })
  }
  function toggle(id: number, field: 'paid' | 'fulfilled') {
    const order = combined.find(item => item.id === id)!
    editOrder(id, { [field]: !order[field] })
  }
  return (
    <Preview.Provider value={{ insertExpenses, newSales, insertSale, removeSale, orders, expenses, available, empty, uncounted, addBatch, toggle, dirty,
      editOrder, editExpense, editStock, stockDelta, stockHistory: saved.stockHistory ?? [], editing }}>
      <div className="record-save-dock" data-active={dirty} inert={!dirty}>
        <div className="record-save-bar">
          <span role="status">{events.invalid ? 'Check event fields' : missing ?? 'Unsaved changes'}</span>
          <div className="record-actions">
            <button className="button" onClick={() => { events.discard(); setNewSales([]); setDraft(saved); editing(false) }}>Discard</button>
            <button className="button primary" disabled={events.invalid || !!missing} onClick={commit}>Save</button>
          </div>
        </div>
      </div>
      {children}
    </Preview.Provider>
  )
}

export function useOrderPreview() {
  const preview = useContext(Preview)
  if (!preview) throw new Error('Order preview requires the dashboard layout.')
  return preview
}
