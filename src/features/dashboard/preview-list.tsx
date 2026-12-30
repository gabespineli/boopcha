'use client'

import { OrderFilters } from './order-filters'
import { ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { PageFrame } from './page-frame'
import { useRowWindow } from './row-window'
import { DisclosureBody } from './disclosure-body'
import { searchRows } from './search'
import { TableHeader, type TableSort } from './table-header'
import { DetailDialog, ListViews, PageHeading, SearchField, useListReady } from './ui'

type Value = string | number
type Row = Value[]

// Narrow screens keep key values visible. The detail dialog includes every field.
function columnClass(label: string) {
  if (['Amount', 'Total price', 'Qty', 'Cans', 'Entries', 'Net result'].includes(label)) return 'table-number'
  if (['Expenses', 'Sales'].includes(label)) return 'secondary-column table-number'
  if (label === 'Status') return 'stock-status'
  return ['Type', 'On hand', 'Strawberry Hibiscus', 'Ginger Lemon', 'Revenue'].includes(label)
    ? 'secondary-column' : undefined
}

export function PreviewList({ title, actions, tabs, tab, onTab, columns, rows, format, periodChanged, controls, chart, searchFields, rowLabel = String, groupLabel, extraDetails, leading, cell, tableClass, incremental }: {
  title: string
  actions?: ReactNode
  tabs?: string[]
  tab: string
  onTab?: (tab: string) => void
  columns: string[]
  rows: Row[]
  format: (label: string, value: Value) => ReactNode
  periodChanged?: boolean
  controls?: ReactNode
  chart?: ReactNode
  searchFields?: (id: string) => string[]
  rowLabel?: (id: string) => string
  groupLabel?: (id: string) => string
  tableClass?: string
  incremental?: boolean
  leading?: (id: string) => ReactNode
  cell?: (id: string, label: string, value: Value) => ReactNode
  extraDetails?: (id: string) => ReactNode
}) {
  const ready = useListReady()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<TableSort<string> | null>(null)
  const [detail, setDetail] = useState<Row | null>(null)
  const [collapsed, setCollapsed] = useState<string[]>([])
  const term = query.trim()
  const matches = searchRows(term)
  const amountIndex = columns.findIndex(label => label === 'Amount' || label === 'Total price')
  const statusIndex = columns.indexOf('Status')
  const groups = new Map<string, Row[]>()
  for (const row of rows) {
    const id = String(row[0])
    const group = groupLabel?.(id) ?? ''
    if (term && !matches(group, rowLabel(id), ...row.slice(1).map((value, i) => {
      const formatted = format(columns[i + 1], value)
      return typeof formatted === 'string' ? formatted : value
    }), ...(searchFields?.(id) ?? []))) continue
    const items = groups.get(group) ?? []
    items.push(row)
    groups.set(group, items)
  }
  let count = 0
  for (const items of groups.values()) {
    count += items.length
    if (sort) {
      const index = columns.indexOf(sort.column)
      items.sort((a, b) => {
        const left = a[index], right = b[index]
        const order = typeof left === 'number' && typeof right === 'number'
          ? left - right : String(left).localeCompare(String(right), 'en', { numeric: true })
        return sort.direction === 'ascending' ? order : -order
      })
    }
  }

  const { sections, loader } = useRowWindow([...groups], collapsed, JSON.stringify([query, sort]), !!incremental)
  return (
    <PageFrame width="wide" className="dashboard-stack">
      <PageHeading title={title}>{actions}</PageHeading>
      <section inert={!ready} className="list-surface" aria-label={title}>
        {tabs && onTab && <ListViews label={title + ' views'} options={tabs.map(label => ({ id: label, label }))}
          value={tab} onChange={onTab} />}
        <div className={controls ? 'table-toolbar sales-tools' : 'table-toolbar'}>
          <SearchField label={groupLabel ? 'Search expenses' : 'Search ' + tab.toLowerCase()} value={query} count={count} onChange={value => { setQuery(value); setCollapsed([]) }} />
          {controls && <OrderFilters active={!!periodChanged}>{controls}</OrderFilters>}
        </div>
        {chart}
        {groups.size ? (
          <div className="table-scroll list-scroll">
            <table className={'data-table ' + (tableClass ?? '')}>
              <TableHeader columns={columns.map(label => ({ label, sortBy: label, className: columnClass(label) }))}
                sort={sort} onSort={setSort} />
              {sections.map(({ group, items, shown }) => {
                const open = !collapsed.includes(group)
                return (
                  <DisclosureBody key={group} label={group || undefined} open={open} header={group && (
                      <tr className="month-group">
                        <th scope="rowgroup" colSpan={columns.length}>
                          <button type="button" aria-expanded={open} onClick={() => setCollapsed(open
                            ? [...collapsed, group] : collapsed.filter(name => name !== group))}>
                            <ChevronRight size={15} aria-hidden="true" />
                            {group}
                            <span>{term ? 'Matching ' : ''}{format('Amount', items.reduce((sum, row) => sum + Number(row[amountIndex]), 0))}</span>
                          </button>
                        </th>
                      </tr>
                  )}>
                    {shown.map(row => {
                      const id = String(row[0])
                      return (
                        <tr className="record-row" key={id}>
                          <td>{cell?.(id, columns[0], rowLabel(id)) ?? <button type="button" className="row-link detail-link"  aria-haspopup="dialog"
                            onClick={e => { e.currentTarget.focus({ preventScroll: true }); setDetail(row) }}>{leading?.(id)}{rowLabel(id)}</button>}

                            {statusIndex >= 0 && <div className="mobile-status">{format('Status', row[statusIndex])}</div>}
                          </td>
                          {row.slice(1).map((value, i) => <td key={columns[i+1]} className={columnClass(columns[i+1])}>{cell?.(id, columns[i+1], value) ?? format(columns[i+1], value)}</td>)}
                        </tr>
                      )
                    })}
                  </DisclosureBody>
                )
              })}
            </table>
            {loader}
          </div>
        ) : <p className="empty-state" role="status">No matching records.</p>}
        {detail && (
          <DetailDialog title={[groupLabel?.(String(detail[0])), rowLabel(String(detail[0]))].filter(Boolean).join(' · ')} close={() => setDetail(null)}>
            <dl className="settings-summary">
              {detail.slice(1).map((value, i) => (
                <div key={columns[i+1]}><dt>{columns[i+1]}</dt><dd>{format(columns[i+1], value)}</dd></div>
              ))}
              {extraDetails?.(String(detail[0]))}
            </dl>
          </DetailDialog>
        )}
      </section>
    </PageFrame>
  )
}
