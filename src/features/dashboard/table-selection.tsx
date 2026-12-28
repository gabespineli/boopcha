'use client'

import { useState } from 'react'

export function useTableSelection(visibleIds: string[]) {
  const [selected, setSelected] = useState(new Set<string>())
  const visibleCount = visibleIds.filter((id) => selected.has(id)).length

  function update(ids: string[], checked: boolean) {
    setSelected((current) => {
      const next = new Set(current)
      for (const id of ids) {
        if (checked) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }

  return {
    selected,
    visibleCount,
    visibleIds,
    clear: () => setSelected(new Set()),
    update,
  }
}

export type TableSelection = ReturnType<typeof useTableSelection>

export function TableSelectionHeader({ selection, label }: { selection: TableSelection; label: string }) {
  const { selected, visibleCount, visibleIds, clear, update } = selection
  const allSelected = visibleIds.length > 0 && visibleCount === visibleIds.length
  return (
    <th scope="col" className="table-select-cell">
      <input
        type="checkbox"
        aria-label={(allSelected ? 'Deselect' : 'Select') + ' all visible ' + label}
        checked={allSelected}
        disabled={!visibleIds.length}
        ref={(input) => {
          if (input) input.indeterminate = visibleCount > 0 && !allSelected
        }}
        onChange={(event) => update(visibleIds, event.target.checked)}
      />
      {selected.size > 0 && (
        <div className="table-selection">
          <span role="status">{selected.size} selected</span>
          <button type="button" className="button" onClick={clear}>Clear selection</button>
        </div>
      )}
    </th>
  )
}

export function TableRowCheckbox({
  selection, id, label,
}: {
  selection: TableSelection
  id: string
  label: string
}) {
  return (
    <td className="table-select-cell">
      <input
        type="checkbox"
        aria-label={label}
        checked={selection.selected.has(id)}
        onChange={(event) => selection.update([id], event.target.checked)}
      />
    </td>
  )
}
