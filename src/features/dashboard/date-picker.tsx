'use client'

import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useOrderPreview } from './order-preview'
import { focusCell, moveCell } from './sheet-cell'
import { usePopoverPosition } from './use-popover-position'
import './date-picker.css'

const manila = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Manila' })
const fullDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeZone: 'UTC' })
const months = Array.from({ length: 12 }, (_, i) =>
  new Date(Date.UTC(2026, i)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' }))

export function displayDate(date: string) {
  if (!date) return ''
  const [year, month, day] = date.split('-')
  return [month, day, year].join('/')
}

export function normalizeDates(text: string) {
  return text.replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, (_, month, day, year) =>
    [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-'))
}

function valid(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date
}

type Props = {
  label: string
  caption?: string
  value: string
  onChange: (date: string) => void
  min?: string
  required?: boolean
  sheet?: boolean
  className?: string
}

export function DatePicker({ label, caption, value, onChange, min, required, sheet, className = '' }: Props) {
  const { editing } = useOrderPreview()
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [raw, setRaw] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [cursor, setCursor] = useState('')
  const first = min && min > '1900-01-01' ? min : '1900-01-01'
  const today = open ? manila.format(new Date()) : ''
  const active = cursor || value || first
  const year = Number(active.slice(0, 4))
  const month = Number(active.slice(5, 7)) - 1
  const start = Date.UTC(year, month, 1)
  const offset = new Date(start).getUTCDay()
  const minimum = Number(first.slice(0, 4))
  usePopoverPosition(open, trigger, panel)
  useLayoutEffect(() => {
    if (!open) return
    panel.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus({ preventScroll: true })
  }, [open, cursor])

  function choose(date: string) {
    input.current?.setCustomValidity('')
    setError('')
    setRaw(null)
    if (date !== value) onChange(date)
    panel.current?.hidePopover()
    trigger.current?.focus({ preventScroll: true })
  }

  function jump(y: number, m: number) {
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
    const next = new Date(Date.UTC(y, m, Math.min(last, Number(active.slice(-2)))))
    if (next.getUTCFullYear() > 9999) return
    const iso = next.toISOString().slice(0, 10)
    setCursor(iso < first ? first : iso)
  }

  return <div className={'date-field ' + className}>
    {caption && <label htmlFor={id}>{caption}</label>}
    <div className={'date-entry' + (sheet ? ' sheet-cell' : '')}>
      <input id={id} ref={input} type="text" aria-label={label} placeholder="MM/DD/YYYY"
        autoComplete="off" required={required} value={raw ?? displayDate(value)} aria-invalid={!!error}
        onMouseDown={focusCell} onFocus={e => e.target.select()}
        onChange={e => {
          const text = e.target.value
          const iso = normalizeDates(text.trim())
          const message = !iso && !required ? '' : !valid(iso) ? 'Use MM/DD/YYYY.'
            : iso < first ? 'Use ' + displayDate(first) + ' or later.' : ''
          e.target.setCustomValidity(message)
          setError('')
          setRaw(text)
          if (sheet) editing(iso !== value)
          else if (!message) onChange(iso)
        }}
        onBlur={e => {
          if (raw === null) return
          if (sheet) editing(false)
          const message = e.target.validationMessage
          setError(message)
          if (message && !sheet) return
          e.target.setCustomValidity('')
          setRaw(null)
          const iso = normalizeDates(raw.trim())
          if (sheet && !message && iso !== value) onChange(iso)
        }}
        onKeyDown={e => {
          if (e.key === 'Escape' && raw !== null) {
            e.preventDefault()
            setRaw(null)
            setError('')
            e.currentTarget.setCustomValidity('')
            if (sheet) editing(false)
          } else if (e.altKey && e.key === 'ArrowDown') {
            e.preventDefault()
            trigger.current?.click()
          } else if (sheet && !caption) moveCell(e)
          else if (sheet && e.key === 'Enter') e.currentTarget.blur()
        }} />
      <button type="button" className="date-trigger" ref={trigger} popoverTarget={id + '-calendar'}
        aria-label="Open calendar" title={'Choose ' + label.toLowerCase()} aria-haspopup="dialog" tabIndex={sheet ? -1 : 0}>
        <CalendarDays size={15} />
      </button>
      {error && <small role="alert">{error}</small>}
    </div>
    <div popover="auto" role="dialog" aria-label="Calendar" ref={panel} id={id + '-calendar'} className="calendar-panel"
      onBeforeToggle={e => {
        const opening = e.newState === 'open'
        if (opening) {
          const now = manila.format(new Date())
          setCursor(value >= first ? value : now >= first ? now : first)
        }
        setOpen(opening)
      }}>
      {open && <>
        <div className="calendar-nav">
          <button type="button" aria-label="Previous month" disabled={active.slice(0, 7) <= first.slice(0, 7)}
            onClick={() => jump(year, month - 1)}><ChevronLeft size={17} /></button>
          <select aria-label="Calendar month" value={month} onChange={e => jump(year, Number(e.target.value))}>
            {months.map((name, i) => <option key={name} value={i}
              disabled={year === minimum && i + 1 < Number(first.slice(5, 7))}>{name}</option>)}
          </select>
          <select aria-label="Calendar year" value={year} onChange={e => jump(Number(e.target.value), month)}>
            {Array.from({ length: Math.min(9999, Math.max(2100, year + 10)) - minimum + 1 }, (_, i) =>
              <option key={i}>{minimum + i}</option>)}
          </select>
          <button type="button" aria-label="Next month" disabled={year === 9999 && month === 11}
            onClick={() => jump(year, month + 1)}><ChevronRight size={17} /></button>
        </div>
        <div className="calendar-days">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(name => <span key={name}>{name}</span>)}
          {Array.from({ length: 42 }, (_, i) => {
            const day = new Date(start + (i - offset) * 86400000)
            const iso = day.toISOString().slice(0, 10)
            return <button key={i} type="button" disabled={iso < first || day.getUTCFullYear() > 9999}
              tabIndex={iso === active ? 0 : -1} data-other={day.getUTCMonth() !== month}
              aria-label={fullDate.format(day)} aria-pressed={iso === value} aria-current={iso === today ? 'date' : undefined}
              onClick={() => choose(iso)} onKeyDown={e => {
                const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
                if (delta) {
                  e.preventDefault()
                  const next = new Date(day.getTime() + delta * 86400000)
                  if (next.getUTCFullYear() <= 9999 && next.toISOString().slice(0, 10) >= first)
                    setCursor(next.toISOString().slice(0, 10))
                }
              }}>{day.getUTCDate()}</button>
          })}
        </div>
        <div className="calendar-actions">
          {!required && <button type="button" onClick={() => choose('')}>Clear</button>}
          <button type="button" disabled={today < first} onClick={() => choose(today)}>Today</button>
        </div>
      </>}
    </div>
  </div>
}
