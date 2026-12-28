'use client'

import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useOrderPreview } from './order-preview'

export function SheetCell({ label, value, display = value, commit, mode = 'text', hint }: {
  label: string
  value: string
  display?: string
  mode?: 'text' | 'numeric' | 'decimal'
  hint?: string
  commit: (value: string) => string | void
}) {
  const { editing } = useOrderPreview()
  const [error, setError] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    const input = ref.current
    if (!input) return
    const focused = document.activeElement === input
    input.value = focused ? value : display
    if (focused) input.select()
  }, [display, value])

  function move(event: KeyboardEvent<HTMLInputElement>) {
    const input = event.currentTarget
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault()
      input.value = value
      input.blur()
      return
    }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(event.key)) return
    if (event.shiftKey && event.key !== 'Enter') return
    if (event.key === 'ArrowLeft' && input.selectionStart === input.selectionEnd && input.selectionStart !== 0) return
    if (event.key === 'ArrowRight' && input.selectionStart === input.selectionEnd && input.selectionEnd !== input.value.length) return
    event.preventDefault()
    const table = input.closest('table')!
    const rows = Array.from(table.querySelectorAll('tr')).map(row =>
      Array.from(row.querySelectorAll<HTMLInputElement>('.sheet-cell input')).filter(el => el.offsetWidth))
      .filter(row => row.length)
    const y = rows.findIndex(row => row.includes(input))
    const x = rows[y].indexOf(input)
    const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight'
    const step = event.key === 'ArrowUp' || event.key === 'ArrowLeft' || event.shiftKey ? -1 : 1
    const target = horizontal ? rows[y][x + step] : rows[y + step]?.[x]
    if (target) target.focus()
    else if (event.key === 'Enter') input.blur()
  }
  return (
    <span className="sheet-cell">
      <input aria-label={label} inputMode={mode} ref={ref} defaultValue={display} title={hint ?? label}
        onFocus={event => {
          setError('')
          const input = event.currentTarget
          input.value = value
          input.select()
          input.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        }}
        onChange={event => {
          editing(event.target.value !== value)
        }}
        onKeyDown={move}
        onBlur={event => {
          const raw = event.currentTarget.value.trim()
          if (raw !== value) setError(commit(raw) || '')
          event.currentTarget.value = display
          editing(false)
        }} />
      {error && <small role="alert">{error}</small>}
    </span>
  )
}
