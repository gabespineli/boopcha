'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useEvents } from './event-preview'
import { activity, eventHolds, sampleOrders, stock } from './sample'

type SampleOrder = typeof sampleOrders[number]
export type Order = Omit<SampleOrder, 'amounts'> & { amounts?: SampleOrder['amounts'] }
export type Expense = {
  date: string
  category: string
  item: string
  amount: number
  quantity: number | null
}
export type Batch =
  | { kind: 'sale', entries: Omit<Order, 'id'>[] }
  | { kind: 'expense', entries: Expense[] }

type OrderPreview = {
  orders: Order[]
  expenses: Expense[]
  available: { strawberry: number, ginger: number }
  dirty: boolean
  editOrder: (id: number, patch: Partial<Omit<Order, 'id'>>) => void
  editExpense: (index: number, patch: Partial<Expense>) => void
  editStock: (group: StockKey, delta: number) => void
  editing: (active: boolean) => void
  empty: number
  addBatch: (batch: Batch) => void
  toggle: (id: number, field: 'paid' | 'fulfilled') => void
}

const Preview = createContext<OrderPreview | null>(null)
const sampleItems: Record<string, string> = {
  Packaging: 'Can labels', Labor: 'Packing shift', Ingredients: 'Tea leaves', Supplies: 'Cleaning supplies',
}
const initialExpenses: Expense[] = activity.map(day => ({
  date: day.date, category: day.category, item: sampleItems[day.category], amount: day.expenses, quantity: null,
})).reverse()
type StockKey = 'strawberry' | 'ginger' | 'empty'
const initial = {
  orders: sampleOrders as Order[], expenses: initialExpenses,
  adjustments: { strawberry: 0, ginger: 0, empty: 0 },
}

function remaining(orders: Order[], group: 'strawberry' | 'ginger') {
  const opening = stock.find(item => item.group === group)!.count
  // Starting stock already accounts for the fulfilled sample orders.
  return opening + sampleOrders.reduce((sum, row) => sum + (row.fulfilled ? row[group] : 0), 0)
    - eventHolds.reduce((sum, row) => sum + row[group], 0)
    - orders.reduce((sum, row) => sum + row[group], 0)
}

export function OrderPreviewProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState(initial)
  const [draft, setDraft] = useState(initial)
  const [typing, editing] = useState(false)
  const { orders, expenses, adjustments } = draft
  const events = useEvents()
  const dirty = typing || draft !== saved || events.dirty
  const available = {
    strawberry: remaining(orders, 'strawberry') + adjustments.strawberry,
    ginger: remaining(orders, 'ginger') + adjustments.ginger,
  }
  const empty = stock[0].count + adjustments.empty

  useEffect(() => {
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function addBatch(batch: Batch) {
    const next = { ...draft }
    if (batch.kind === 'expense') next.expenses = [...batch.entries, ...expenses]
    else {
      const firstId = Math.max(...orders.map(order => order.id)) + 1
      next.orders = [...batch.entries.map((row, i) => ({ ...row, id: firstId + i })), ...orders]
    }
    setSaved(next)
    setDraft(next)
  }
  function editOrder(id: number, patch: Partial<Omit<Order, 'id'>>) {
    // A manual price or quantity edit invalidates the original per-flavor amounts.
    const resetSplit = 'cost' in patch || 'quantity' in patch
    setDraft(current => ({ ...current, orders: current.orders.map(order =>
      order.id === id ? { ...order, ...patch, amounts: resetSplit ? undefined : order.amounts } : order) }))
  }
  function editExpense(index: number, patch: Partial<Expense>) {
    setDraft(current => ({ ...current, expenses: current.expenses.map((row, i) =>
      i === index ? { ...row, ...patch } : row) }))
  }
  function editStock(group: StockKey, delta: number) {
    setDraft(current => ({ ...current, adjustments: {
      ...current.adjustments, [group]: current.adjustments[group] + delta,
    } }))
  }
  function toggle(id: number, field: 'paid' | 'fulfilled') {
    const order = orders.find(item => item.id === id)!
    editOrder(id, { [field]: !order[field] })
  }
  return (
    <Preview.Provider value={{ orders, expenses, available, empty, addBatch, toggle, dirty,
      editOrder, editExpense, editStock, editing }}>
      <div className="record-save-dock" data-active={dirty} inert={!dirty}>
        <div className="record-save-bar">
          <span role="status">{events.invalid ? 'Check event fields' : 'Unsaved changes'}</span>
          <div className="record-actions">
            <button className="button" onClick={() => { events.discard(); setDraft(saved); editing(false) }}>Discard</button>
            <button className="button primary" disabled={events.invalid} onClick={() => { events.commit(); setSaved(draft); editing(false) }}>Save</button>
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
