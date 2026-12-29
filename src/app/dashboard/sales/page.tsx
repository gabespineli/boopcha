'use client'

import { DatePicker, displayDate } from '@/features/dashboard/date-picker'
import { useListReady } from '@/features/dashboard/ui'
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
const yearLabel = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', year: 'numeric' })
const monthName = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'long' })
const tabs = ['Sales', 'Expenses', 'Summary']
const previousTabs = ['Can Sales', 'Monthly Expenses', 'Monthly Summary']

export default function Sales() {
  const search = useSearchParams()
  const ready = useListReady()
  const { orders, expenses: entries, editExpense, dirty, addBatch } = useOrderPreview()
  const [editor, setEditor] = useState<Batch['kind'] | null>(null)
  const [itemized, setItemized] = useState(true)
  const [revision, setRevision] = useState(0)
  const days = Array.from(regularTotals(orders, entries).values())
  const months = [...new Set(days.map(day => day.date.slice(0, 7)))].sort().reverse().map(id => ({
    id, label: monthLabel.format(new Date(id + '-01')), days: days.filter(day => day.date.startsWith(id)),
  }))
  const requestedTab = search.get('tab') ?? ''
  const tab = tabs.find(label => label === requestedTab) ?? tabs[previousTabs.indexOf(requestedTab)] ?? tabs[0]
  const currentYear = yearLabel.format(new Date())
  const years = [...new Set([currentYear, ...months.map(({ id }) => id.slice(0, 4))])].sort().reverse()
  // Older links stored both filters in month=YYYY-MM.
  const requested = search.get('month') ?? ''
  const legacy = months.find(({ id }) => id === requested)?.id
  const requestedYear = search.get('year') ?? legacy?.slice(0, 4)
  const year = requestedYear && (requestedYear === 'all' || years.includes(requestedYear)) ? requestedYear : currentYear
  const inYear = months.filter(({ id }) => year === 'all' || id.startsWith(year))
  const monthOptions = [...new Set(inYear.map(({ id }) => id.slice(5)))].sort().reverse()
  const month = monthOptions.find(value => value === (legacy?.slice(5) ?? requested)) ?? 'all'
  const matchesPeriod = (date: string) =>
    (year === 'all' || date.startsWith(year)) && (month === 'all' || date.slice(5, 7) === month)
  const periods = months.filter(({ id }) => matchesPeriod(id))
  const expenseRows = periods.flatMap(({ id, label }) => {
    const items = entries.filter(entry => entry.date.startsWith(id))
    return [...new Set(items.map(entry => entry.category))].map(category => {
      const rows = items.filter(entry => entry.category === category)
      return {
        id: id + '-' + category, heading: label, category, entries: rows,
        amount: rows.reduce((sum, entry) => sum + entry.amount, 0),
      }
    })
  })
  const expensesById = new Map(expenseRows.map(row => [row.id, row]))

  // Changing the view remounts the list to reset search.
  const container = useRef<HTMLDivElement>(null)
  const restoreFocus = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (restoreFocus.current) {
      container.current?.querySelector<HTMLElement>(restoreFocus.current)?.focus({ preventScroll: true })
      restoreFocus.current = null
    }
  }, [month, year, tab])

  function updateView(next: { tab?: string, month?: string, year?: string }) {
    const url = new URL(window.location.href)
    const filters = { month, year, ...next }
    for (const [key, value] of Object.entries(filters)) {
      if (key === 'year' ? value === currentYear : value === 'all') url.searchParams.delete(key)
      else url.searchParams.set(key, value)
    }
    if (url.href !== window.location.href) window.history.replaceState(null, '', url)
  }

  function setFilter(key: 'tab' | 'month' | 'year', value: string) {
    if (key === 'tab' && value === tab) return
    restoreFocus.current = key === 'tab' ? '.list-views [aria-pressed="true"]'
      : key === 'month' ? 'select[aria-label="Month"]' : 'select[aria-label="Year"]'
    if (key === 'year') {
      // A second selection can arrive before useSearchParams reflects the last month change.
      const latest = new URL(window.location.href).searchParams.get('month')?.slice(-2) ?? 'all'
      const available = months.some(({ id }) => id.endsWith('-' + latest) && (value === 'all' || id.startsWith(value)))
      updateView({ year: value, month: available ? latest : 'all' })
    } else updateView({ [key]: value })
  }

  function save(batch: Batch) {
    addBatch(batch)
    updateView({
      ...(tab === tabs[2] && { tab: batch.kind === 'sale' ? tabs[0] : tabs[1] }),
      year: batch.entries.every(entry => entry.date.startsWith(year)) ? year : 'all',
      month: batch.entries.every(entry => entry.date.slice(5, 7) === month) ? month : 'all',
    })
    if (batch.kind === 'expense') setItemized(true)
    setRevision(value => value + 1)
    setEditor(null)
    document.getElementById('main-content')?.scrollTo(0, 0)
  }

  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Manila' }).format(new Date())
  const saleDate = matchesPeriod(today) ? today :
    [year === 'all' ? currentYear : year, month === 'all' ? today.slice(5, 7) : month, '01'].join('-')
  const common = {
    title: 'Orders',
    description: tab === tabs[2] ? 'Regular sales less recorded expenses. Events stay separate.'
      : tab === tabs[1] && !itemized ? 'Choose Edit entries to update individual expenses.'
      : 'Select a cell to edit it. Use Tab or the arrow keys to move between cells.',
    tab, tabs, onTab: (value: string) => setFilter('tab', value),
    actions: <>
      {tab !== tabs[0] && <button className="button primary" disabled={!ready || dirty} onClick={() => setEditor('expense')}>
        <Plus size={15} /> Add expense
      </button>}
      {tab !== tabs[1] && <button className={tab === tabs[0] ? 'button' : 'button primary'} disabled={!ready || dirty} onClick={() => setEditor('sale')}>
        {tab === tabs[0] ? 'Batch entry' : <><Plus size={15} /> Add sale</>}
      </button>}
    </>,
    controls: <>
      {tab === tabs[1] && <button className="button expense-view-toggle" onClick={() => setItemized(!itemized)}>
        {itemized ? 'Category totals' : 'Edit entries'}
      </button>}
      <select aria-label="Month" value={month} onChange={e => setFilter('month', e.target.value)}>
        <option value="all">All months</option>
        {monthOptions.map(value => <option key={value} value={value}>{monthName.format(new Date('2000-' + value + '-01'))}</option>)}
      </select>
      <select aria-label="Year" value={year} onChange={e => setFilter('year', e.target.value)}>
        <option value="all">All years</option>
        {years.map(value => <option key={value} value={value}>{value}</option>)}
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
    searchFields: (id: string) => [displayDate(entries[Number(id)].date)],
    cell: (id: string, label: string, value: string | number) => {
      const index = Number(id)
      if (label === 'Date') return <DatePicker sheet required label={'Date row ' + (index + 1)}
        value={String(value)} onChange={date => editExpense(index, { date })} />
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
          } else {
            if (!text) return 'Required.'
            editExpense(index, label === 'Category' ? { category: text } : { item: text })
          }
        }} />
    },
  } : tab === tabs[1] ? {
    columns: ['Category', 'Entries', 'Amount'],
    rows: expenseRows.map(row => [row.id, row.entries.length, row.amount]),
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
      {tab === tabs[0] ? <CanSales saleDate={saleDate} periodKey={year + month} key={revision} {...common}
        matchesPeriod={matchesPeriod} periodChanged={month !== 'all' || year !== currentYear} /> :
        <PreviewList incremental key={tab + year + month + itemized + revision} {...common} {...view}
          format={(label, value) => typeof value === 'number' && !['Cans', 'Entries', 'Qty'].includes(label) ? pesos(value) : value} />}
      {editor && <BatchEditor kind={editor} matchesPeriod={matchesPeriod} close={() => setEditor(null)} save={save} />}
    </div>
  )
}
