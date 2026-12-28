'use client'

import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { TableSelectionHeader, type TableSelection } from './table-selection'

type Direction = 'ascending' | 'descending'

export type TableSort<Column extends string> = { column: Column; direction: Direction }

export type TableColumn<Column extends string> = {
  label: string
  sortBy?: Column
  firstDirection?: Direction
  className?: string
}

export function TableHeader<Column extends string>({
  columns,
  sort,
  onSort,
  selection,
}: {
  columns: readonly TableColumn<Column>[]
  sort?: TableSort<Column> | null
  onSort?: (sort: TableSort<Column>) => void
  selection?: { state: TableSelection; label: string }
}) {
  const selecting = Boolean(selection?.state.selected.size)
  return (
    <thead className="table-header" data-selecting={selecting}>
      <tr>
        {selection && <TableSelectionHeader selection={selection.state} label={selection.label} />}
        {columns.map(({ label, sortBy, firstDirection = 'ascending', className }) => {
          const active = sort && sort.column === sortBy ? sort.direction : undefined
          const next = active === 'ascending' ? 'descending' : active === 'descending' ? 'ascending' : firstDirection
          const Icon = active === 'ascending' ? ArrowUp : active === 'descending' ? ArrowDown : ArrowUpDown
          return (
            <th key={label} scope="col" className={className} aria-sort={active}
              aria-label={selecting ? label : undefined}>
              {sortBy && onSort ? (
                <button type="button" className="table-sort" aria-label={`Sort by ${label}, ${next}`}
                  onClick={() => onSort({ column: sortBy, direction: next })}>
                  {label}<Icon size={13} aria-hidden="true" />
                </button>
              ) : <span className="table-column-label">{label}</span>}
            </th>
          )
        })}
      </tr>
    </thead>
  )
}
