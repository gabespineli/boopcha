'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { CanSales } from '@/features/dashboard/can-sales'
import { PreviewList } from '@/features/dashboard/preview-list'
import { Plus } from 'lucide-react'
import { BatchEditor } from '@/features/dashboard/batch-editor'
import { SheetCell } from '@/features/dashboard/sheet-cell'
import { useOrderPreview, type Batch } from '@/features/dashboard/order-preview'
import { regularTotals } from '@/features/dashboard/regular-totals'
import { cents } from '@/features/dashboard/amount'
import { pesos } from '@/features/dashboard/sample'

const monthLabel = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila', month: 'long', year: 'numeric',
})
const tabs = ['Can Sales', 'Monthly Expenses', 'Monthly Summary']

export default function Sales() {
  const search = useSearchParams()
  const { orders, expenses: entries, editExpense, dirty, addBatch } = useOrderPreview()
  const [editor, setEditor] = useState<Batch['kind'] | null>(null)
  const [showNotes, setShowNotes] = useState(false)
  const [itemized, setItemized] = useState(true)
  const [revision, setRevision] = useState(0)
  const days = Array.from(regularTotals(orders, entries).values())
  const months = [...new Set(days.map(day => day.date.slice(0, 7)))].sort().reverse().map(id => ({
    id, label: monthLabel.format(new Date(id + '-01')), days: days.filter(day => day.date.startsWith(id)),
  }))
  const expenseRows = months.flatMap(({ id, label }) => {
    const items = entries.filter(entry => entry.date.startsWith(id))
    return [...new Set(items.map(entry => entry.category))].map(category => {
      const rows = items.filter(entry => entry.category === category)
      return {
        id: id + '-' + category, month: id, heading: label, category, entries: rows,
        amount: rows.reduce((sum, entry) => sum + entry.amount, 0),
      }
    })
  })
  const expensesById = new Map(expenseRows.map(row => [row.id, row]))
  const tab = tabs.find(label => label === search.get('tab')) ?? tabs[0]
  const month = months.find(m => m.id === search.get('month'))?.id ?? 'all'

  // Changing the view remounts the list to reset search.
  const container = useRef<HTMLDivElement>(null)
  const restoreFocus = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (restoreFocus.current) {
      container.current?.querySelector<HTMLElement>(restoreFocus.current)?.focus({ preventScroll: true })
      restoreFocus.current = null
    }
  }, [month, tab])

  function setFilter(key: 'tab' | 'month', value: string) {
    if (search.get(key) === value || (key === 'tab' && value === tab)) return
    restoreFocus.current = key === 'month' ? 'select[aria-label="Month"]' : '.list-views [aria-pressed="true"]'
    const url = new URL(window.location.href)
    if (value === 'all') url.searchParams.delete(key)
    else url.searchParams.set(key, value)
    window.history.replaceState(null, '', url)
  }

  const periods = months.filter(period => month === 'all' || period.id === month)
  function save(batch: Batch) {
    addBatch(batch)
    if (month !== 'all' && batch.entries.some(entry => !entry.date.startsWith(month))) setFilter('month', 'all')
    if (batch.kind === 'expense') setItemized(true)
    setRevision(value => value + 1)
    setEditor(null)
    document.getElementById('main-content')?.scrollTo(0, 0)
  }

  const common = {
    title: 'Sales & Expenses',
    description: tab === tabs[2] ? 'Regular sales less recorded expenses. Events stay separate.'
      : tab === tabs[1] && !itemized ? 'Choose Edit entries to update individual expenses.'
      : 'Select a cell to edit it. Use Tab or the arrow keys to move between cells.',
    tab, tabs, onTab: (value: string) => setFilter('tab', value),
    actions: <>
      {tab !== tabs[0] && <button className="button primary" disabled={dirty} onClick={() => setEditor('expense')}>
        <Plus size={15} /> Add expense
      </button>}
      {tab !== tabs[1] && <button className="button primary" disabled={dirty} onClick={() => setEditor('sale')}>
        <Plus size={15} /> Add sale
      </button>}
    </>,
    controls: <>
      {tab === tabs[1] && <button className="button" onClick={() => setItemized(!itemized)}>
        {itemized ? 'Category totals' : 'Edit entries'}
      </button>}
      <select aria-label="Month" value={month} onChange={e => setFilter('month', e.target.value)}>
        <option value="all">All months</option>
        {months.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </select>
    </>,
  }
  const view = tab === tabs[1] && itemized ? {
    tableClass: 'expense-sheet',
    columns: ['Item', 'Qty', 'Amount', 'Category', 'Date'],
    rows: periods.flatMap(period => entries.flatMap((entry, index) => entry.date.startsWith(period.id)
      ? [[String(index), entry.quantity ?? '', entry.amount, entry.category, entry.date]] : [])),
    rowLabel: (id: string) => entries[Number(id)].item || entries[Number(id)].category,
    groupLabel: (id: string) => monthLabel.format(new Date(entries[Number(id)].date)),
    cell: (id: string, label: string, value: string | number) => {
      const index = Number(id)
      const raw = label === 'Amount' ? String(Number(value) / 100) : String(value)
      return <SheetCell label={label + ' row ' + (index + 1)} value={raw}
        display={label === 'Amount' ? pesos(Number(value)) : raw || '—'}
        mode={label === 'Amount' ? 'decimal' : label === 'Qty' ? 'numeric' : 'text'}
        commit={text => {
          if (label === 'Amount') {
            const amount = cents(text)
            if (amount === null) return 'Enter a valid amount.'
            editExpense(index, { amount })
          } else if (label === 'Qty') {
            if (text && !/^[1-9]\d{0,5}$/.test(text)) return 'Use a positive whole number.'
            editExpense(index, { quantity: text ? Number(text) : null })
          } else if (label === 'Date') {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || !Number.isFinite(Date.parse(text)) ||
                new Date(text).toISOString().slice(0, 10) !== text) return 'Use YYYY-MM-DD.'
            editExpense(index, { date: text })
          } else {
            if (!text) return 'Required.'
            editExpense(index, label === 'Category' ? { category: text } : { item: text })
          }
        }} />
    },
  } : tab === tabs[1] ? {
    columns: ['Category', 'Entries', 'Amount'],
    rows: expenseRows.filter(row => month === 'all' || row.month === month)
      .map(row => [row.id, row.entries.length, row.amount]),
    rowLabel: (id: string) => expensesById.get(id)!.category,
    groupLabel: (id: string) => expensesById.get(id)!.heading,
    searchFields: (id: string) => expensesById.get(id)?.entries.flatMap(entry => [entry.item, pesos(entry.amount)]) ?? [],
    extraDetails: (id: string) => expensesById.get(id)?.entries.map((entry, index) => (
      <div key={index}><dt>{entry.item || entry.date}</dt><dd>{pesos(entry.amount)}</dd></div>
    )),
  } : {
    columns: ['Month', 'Cans', 'Sales', 'Expenses', 'Net result'],
    rows: periods.map(({ id, days }) => {
      const total = (key: 'sales' | 'expenses' | 'quantity') => days.reduce((sum, day) => sum + day[key], 0)
      const sales = total('sales'), expenses = total('expenses')
      const complete = entries.some(entry => entry.date.startsWith(id))
      return [id, total('quantity'), sales, complete ? expenses : 'Missing', complete ? sales - expenses : 'Pending']
    }),
    rowLabel: (id: string) => months.find(period => period.id === id)!.label,
  }

  return (
    <div ref={container}>
      {tab === tabs[0] ? <CanSales key={revision} {...common} month={month}
        showNotes={showNotes} onToggleNotes={() => setShowNotes(value => !value)} /> :
        <PreviewList key={tab + month + itemized + revision} {...common} {...view}
          format={(label, value) => typeof value === 'number' && !['Cans', 'Entries', 'Qty'].includes(label) ? pesos(value) : value} />}
      {editor && <BatchEditor kind={editor} month={month} close={() => setEditor(null)} save={batch => {
        if (tab === tabs[2]) setFilter('tab', batch.kind === 'sale' ? tabs[0] : tabs[1])
        save(batch)
      }} />}
    </div>
  )
}
