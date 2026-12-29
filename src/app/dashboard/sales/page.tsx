'use client'

import { displayDate } from '@/features/dashboard/date-picker'
import { useListReady } from '@/features/dashboard/ui'
import { useLayoutEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useWorkbook } from '@/features/dashboard/workbook'
import { CanSales } from '@/features/dashboard/can-sales'
import { AnnualChart } from '@/features/dashboard/metric-chart'
import { PreviewList } from '@/features/dashboard/preview-list'
import { Plus } from 'lucide-react'
import { BatchEditor } from '@/features/dashboard/batch-editor'
import { SheetCell } from '@/features/dashboard/sheet-cell'
import { useOrderPreview, type Batch, type Expense } from '@/features/dashboard/order-preview'
import { regularTotals, combinedPeriod, periodKey } from '@/features/dashboard/regular-totals'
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
  const live = !!useWorkbook()?.email
  const { orders, expenses: entries, editExpense, insertExpenses, dirty, addBatch } = useOrderPreview()
  const [editor, setEditor] = useState<Batch['kind'] | null>(null)
  const focusExpense = useRef(false)
  const [revision, setRevision] = useState(0)
  const days = Array.from(regularTotals(orders, entries).values())
  const months = [...new Set(days.map(day => periodKey(day.date)))].sort().reverse().map(id => ({
    id, label: id === combinedPeriod ? 'April–May 2026' : monthLabel.format(new Date(id + '-01')), days: days.filter(day => periodKey(day.date) === id),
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
  const monthOptions = [...new Set(inYear.filter(({ id }) => id !== combinedPeriod).map(({ id }) => id.slice(5)))].sort().reverse()
  const month = monthOptions.find(value => value === (legacy?.slice(5) ?? requested)) ?? 'all'
  const matchesPeriod = (date: string) =>
    (year === 'all' || date.startsWith(year)) && (month === 'all' || (date !== combinedPeriod && date.slice(5, 7) === month))
  const periods = months.filter(({ id }) => matchesPeriod(id))
  // Changing the view remounts the list to reset search.
  const container = useRef<HTMLDivElement>(null)
  const restoreFocus = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (focusExpense.current && tab === tabs[1]) {
      container.current?.querySelector<HTMLInputElement>('.expense-sheet input')?.focus()
      focusExpense.current = false
    }
    if (restoreFocus.current) {
      container.current?.querySelector<HTMLElement>(restoreFocus.current)?.focus({ preventScroll: true })
      restoreFocus.current = null
    }
  }, [month, year, tab, revision])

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
      ...(tab === tabs[2] && { tab: tabs[0] }),
      year: batch.entries.every(entry => entry.date.startsWith(year)) ? year : 'all',
      month: batch.entries.every(entry => entry.date.slice(5, 7) === month) ? month : 'all',
    })
    setRevision(value => value + 1)
    setEditor(null)
    document.getElementById('main-content')?.scrollTo(0, 0)
  }

  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Manila' }).format(new Date())
  const saleDate = matchesPeriod(today) ? today :
    [year === 'all' ? currentYear : year, month === 'all' ? today.slice(5, 7) : month, '01'].join('-')
  function addExpense() {
    insertExpenses([{ date: saleDate, item: '', quantity: null, amount: 0, needsPrice: true }])
    if (tab !== tabs[1]) updateView({ tab: tabs[1] })
    focusExpense.current = true
    setRevision(value => value + 1)
  }

  const common = {
    title: 'Orders',
    description: tab === tabs[2] ? 'Regular sales less recorded expenses. Events stay separate.'
      : 'Select a cell to edit it. Use Tab or the arrow keys to move between cells.',
    tab, tabs, onTab: (value: string) => setFilter('tab', value),
    actions: <>
      {tab !== tabs[0] && <button className="button primary" disabled={!ready} onClick={addExpense}>
        <Plus size={15} /> Add expense
      </button>}
      {tab !== tabs[1] && <button className={tab === tabs[0] ? 'button' : 'button primary'} disabled={!ready || dirty} onClick={() => setEditor('sale')}>
        {tab === tabs[0] ? 'Batch entry' : <><Plus size={15} /> Add sale</>}
      </button>}
    </>,
    controls: <>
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
  // Keep a new entry reachable even when later months fill the first 30 rows.
  const draftMonth = dirty ? entries[0]?.date.slice(0, 7) : undefined
  const summary = tab === tabs[2] ? inYear.map(({ id, days }) => {
    const total = (key: 'sales' | 'expenses' | 'quantity') => days.reduce((sum, day) => sum + day[key], 0)
    const sales = total('sales')
    const items = entries.filter(entry => entry.date.startsWith(id))
    const partial = items.some(entry => entry.placeholder) || orders.some(row => row.month === id && row.placeholder)
    const expenses = items.length && items.every(entry => !entry.needsPrice) ? total('expenses') : null
    return { id, quantity: total('quantity'), sales, expenses, result: partial || expenses === null ? null : sales - expenses }
  }) : []
  const view = tab === tabs[1] ? {
    tableClass: 'expense-sheet',
    columns: ['Item', 'Qty', 'Total price'],
    rows: [...periods].sort((a, b) => Number(b.id === draftMonth) - Number(a.id === draftMonth))
      .flatMap(period => entries.flatMap((entry, index) => entry.date.startsWith(period.id)
        ? [[String(index), entry.quantity ?? '', entry.amount]] : [])),
    rowLabel: (id: string) => entries[Number(id)].item,
    groupLabel: (id: string) => monthLabel.format(new Date(entries[Number(id)].date)),
    searchFields: (id: string) => [entries[Number(id)].date, entries[Number(id)].date.length === 10 ? displayDate(entries[Number(id)].date) : ''],
    cell: (id: string, label: string, value: string | number) => {
      const index = Number(id)
      const blank = entries[index].needsPrice && label === 'Total price'
      const provisional = entries[index].placeholder && label === 'Total price'
      const raw = blank || provisional ? '' : label === 'Total price' ? String(Number(value) / 100) : String(value)
      return <SheetCell label={label + ' row ' + (index + 1)} value={raw}
        hint={provisional ? 'Missing price in workbook · enter actual total' : undefined}
        placeholder={label === 'Item' ? 'Item name' : blank ? '0.00' : undefined}
        paste={label === 'Item' && !entries[index].item ? text => {
          const rows: Expense[] = []
          for (const line of text.replace(/[\r\n]+$/, '').split(/\r?\n/)) {
            const fields = line.split('\t').map(field => field.trim())
            const amount = cents(fields.at(-1) ?? '')
            const qty = fields.length === 3 ? fields[1] : ''
            if (!fields[0] || fields.length < 2 || fields.length > 3 || amount === null || (qty && !/^[1-9]\d{0,5}$/.test(qty)))
              return 'Paste item, optional quantity and total price.'
            rows.push({ date: entries[index].date, item: fields[0], quantity: qty ? Number(qty) : null, amount })
          }
          insertExpenses(rows, index)
        } : undefined}
        display={provisional ? 'Missing' : blank ? '' : label === 'Total price' ? pesos(Number(value)) : raw || '—'}
        mode={label === 'Total price' ? 'decimal' : label === 'Qty' ? 'numeric' : 'text'}
        commit={text => {
          if (label === 'Total price') {
            const amount = cents(text)
            if (amount === null) return 'Enter a valid amount.'
            editExpense(index, { amount, needsPrice: false })
          } else if (label === 'Qty') {
            if (text && !/^[1-9]\d{0,5}$/.test(text)) return 'Use a positive whole number.'
            editExpense(index, { quantity: text ? Number(text) : null })
          } else {
            if (!text) return 'Required.'
            editExpense(index, { item: text })
          }
        }} />
    },
  } : {
    tableClass: 'summary-sheet',
    columns: ['Month', 'Cans', 'Sales', 'Expenses', 'Net result'],
    chart: <AnnualChart months={summary} year={year} />,
    rows: summary.filter(row => matchesPeriod(row.id)).map(row =>
      [row.id, row.quantity, row.sales, row.expenses ?? 'Missing', row.result ?? 'Pending']),
    rowLabel: (id: string) => months.find(period => period.id === id)!.label,
  }

  return (
    <div ref={container}>
      {live && (orders.some(row => row.placeholder) || entries.some(row => row.placeholder)) &&
        <p className="ledger-warning">Totals include known amounts only. Missing prices keep affected months’ net results pending.</p>}
      {tab === tabs[0] ? <CanSales saleDate={saleDate} periodKey={year + month} key={revision} {...common}
        matchesPeriod={matchesPeriod} periodChanged={month !== 'all' || year !== currentYear} /> :
        <PreviewList incremental key={tab + year + month + revision} {...common} {...view}
          format={(label, value) => typeof value === 'number' && !['Cans', 'Entries', 'Qty'].includes(label) ? pesos(value) : value} />}
      {editor && <BatchEditor kind={editor} matchesPeriod={matchesPeriod} close={() => setEditor(null)} save={save} />}
    </div>
  )
}
