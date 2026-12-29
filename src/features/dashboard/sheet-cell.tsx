'use client'

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { useOrderPreview } from './order-preview'

// Preserve the first focus selection. Subsequent clicks position the caret normally.
export function focusCell(event: MouseEvent<HTMLInputElement>) {
  if (event.button !== 0 || document.activeElement === event.currentTarget) return
  event.preventDefault()
  event.currentTarget.focus()
}

export function moveCell(event: KeyboardEvent<HTMLInputElement | HTMLButtonElement>) {
  const input = event.currentTarget
  if (event.nativeEvent.isComposing) return
  const text = input instanceof HTMLInputElement
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(event.key)) return
  if (event.key === 'Enter' && !text) return
  if (event.shiftKey && event.key !== 'Enter') return
  if (text && input.selectionStart === input.selectionEnd) {
    if (event.key === 'ArrowLeft' && input.selectionStart !== 0) return
    if (event.key === 'ArrowRight' && input.selectionEnd !== input.value.length) return
  }
  event.preventDefault()
  const table = input.closest('table, [data-sheet]')!
  const rows = Array.from(table.querySelectorAll('tr, [data-sheet-row]')).map(row =>
    Array.from(row.querySelectorAll<HTMLElement>('.sheet-cell > input, .quantity-trigger')).filter(el => el.offsetWidth))
    .filter(row => row.length)
  const y = rows.findIndex(row => row.includes(input))
  const x = rows[y].indexOf(input)
  const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight'
  const step = event.key === 'ArrowUp' || event.key === 'ArrowLeft' || event.shiftKey ? -1 : 1
  const target = horizontal ? rows[y][x + step] : rows[y + step]?.[x]
  if (target) target.focus()
  else if (event.key === 'Enter') input.blur()
}

export function SheetCell({ label, value, display = value, commit, mode = 'text', hint, placeholder, paste }: {
  label: string
  value: string
  display?: string
  mode?: 'text' | 'numeric' | 'decimal'
  hint?: string
  placeholder?: string
  paste?: (text: string) => string | void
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

  return (
    <span className="sheet-cell">
      <input placeholder={placeholder} aria-label={label} onMouseDown={focusCell} inputMode={mode} ref={ref} defaultValue={display} title={hint ?? label}
        onFocus={event => {
          setError('')
          const input = event.currentTarget
          input.value = value
          input.select()
          input.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        }}
        onPaste={paste && (event => {
          const text = event.clipboardData.getData('text/plain')
          if (!text.includes('\t')) return
          event.preventDefault()
          setError(paste(text) || '')
        })}
        onChange={event => {
          editing(event.target.value !== value)
        }}
        onKeyDown={event => {
          if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
            event.preventDefault()
            event.currentTarget.value = value
            event.currentTarget.blur()
          } else moveCell(event)
        }}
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
