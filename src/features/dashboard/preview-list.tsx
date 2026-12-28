'use client'

import { ChevronDown, ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { PageFrame } from './page-frame'
import { TableRowCheckbox, useTableSelection } from './table-selection'
import { TableHeader, type TableSort } from './table-header'
import { DetailDialog, ListViews, PageHeading, SearchField } from './ui'

type Value = string | number
type Row = Value[]

// Narrow screens keep key values visible. The detail dialog includes every field.
function columnClass(label: string) {
  if (label === 'Amount') return 'table-number'
  if (label === 'Status') return 'stock-status'
  return ['Type', 'On hand', 'Strawberry Hibiscus', 'Ginger Lemon', 'Revenue', 'Expenses', 'Sales'].includes(label)
    ? 'secondary-column' : undefined
}

export function PreviewList({ title, description, actions, tabs, tab, onTab, columns, rows, format, controls, selectable = false, rowLabel = String, groupLabel, extraDetails, cell, tableClass }: {
  title: string
  description: string
  actions?: ReactNode
  tabs: string[]
  tab: string
  onTab: (tab: string) => void
  columns: string[]
  rows: Row[]
  format: (label: string, value: Value) => ReactNode
  controls?: ReactNode
  selectable?: boolean
  rowLabel?: (id: string) => string
  groupLabel?: (id: string) => string
  tableClass?: string
  cell?: (id: string, label: string, value: Value) => ReactNode
  extraDetails?: (id: string) => ReactNode
}) {
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<TableSort<string> | null>(null)
  const [detail, setDetail] = useState<Row | null>(null)
  const [collapsed, setCollapsed] = useState<string[]>([])
  const term = query.trim().toLowerCase()
  const amountIndex = columns.indexOf('Amount')
  const statusIndex = columns.indexOf('Status')
  const groups = new Map<string, Row[]>()
  for (const row of rows) {
    const id = String(row[0])
    const group = groupLabel?.(id) ?? ''
    if (![group, rowLabel(id), ...row].some(value => String(value).toLowerCase().includes(term))) continue
    const items = groups.get(group) ?? []
    items.push(row)
    groups.set(group, items)
  }
  const visibleIds: string[] = []
  for (const [group, items] of groups) {
    if (collapsed.includes(group)) continue
    if (sort) {
      const index = columns.indexOf(sort.column)
      items.sort((a, b) => {
        const left = a[index], right = b[index]
        const order = typeof left === 'number' && typeof right === 'number'
          ? left - right : String(left).localeCompare(String(right), 'en', { numeric: true })
        return sort.direction === 'ascending' ? order : -order
      })
    }
    visibleIds.push(...items.map(row => String(row[0])))
  }
  const selection = useTableSelection(visibleIds)
  const span = columns.length + Number(selectable)

  return (
    <PageFrame width="wide" className="dashboard-stack">
      <PageHeading title={title} description={description} demoLabel>{actions}</PageHeading>
      <section className="list-surface" aria-label={title}>
        <ListViews label={title + ' views'} options={tabs.map(label => ({ id: label, label }))}
          value={tab} onChange={onTab} />
        <div className="table-toolbar">
          <SearchField label={groupLabel ? 'Search expenses' : 'Search ' + tab.toLowerCase()} value={query} onChange={value => { setQuery(value); setCollapsed([]) }} />
          {controls}
        </div>
        {groups.size || selection.selected.size ? (
          <div className="table-scroll selectable-table-scroll">
            <table className={'data-table selectable-table ' + (tableClass ?? '')}>
              <TableHeader columns={columns.map(label => ({ label, sortBy: label, className: columnClass(label) }))}
                sort={sort} onSort={setSort}
                selection={selectable ? { state: selection, label: tab.toLowerCase() } : undefined} />
              {!groups.size && (
                <tbody><tr><td colSpan={span} className="empty-state">No matching records.</td></tr></tbody>
              )}
              {Array.from(groups, ([group, items]) => {
                const open = !collapsed.includes(group)
                const Icon = open ? ChevronDown : ChevronRight
                return (
                  <tbody key={group} aria-label={group || undefined}>
                    {group && (
                      <tr className="month-group">
                        <th scope="rowgroup" colSpan={span}>
                          <button type="button" aria-expanded={open} onClick={() => setCollapsed(open
                            ? [...collapsed, group] : collapsed.filter(name => name !== group))}>
                            <Icon size={15} aria-hidden="true" />
                            {group}
                            <span>{term ? 'Matching ' : ''}{format('Amount', items.reduce((sum, row) => sum + Number(row[amountIndex]), 0))}</span>
                          </button>
                        </th>
                      </tr>
                    )}
                    {open && items.map(row => {
                      const id = String(row[0])
                      return (
                        <tr className="record-row" key={id} data-selected={selection.selected.has(id)}>
                          {selectable && (
                            <TableRowCheckbox selection={selection} id={id} label={['Select', group, rowLabel(id)].filter(Boolean).join(' ')} />
                          )}
                          <td>{cell?.(id, columns[0], rowLabel(id)) ?? <button type="button" className="row-link detail-link"  aria-haspopup="dialog"
                            onClick={() => setDetail(row)}>{rowLabel(id)}</button>}
                            {statusIndex >= 0 && <div className="mobile-status">{format('Status', row[statusIndex])}</div>}
                          </td>
                          {row.slice(1).map((value, i) => <td key={columns[i+1]} className={columnClass(columns[i+1])}>{cell?.(id, columns[i+1], value) ?? format(columns[i+1], value)}</td>)}
                        </tr>
                      )
                    })}
                  </tbody>
                )
              })}
            </table>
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
