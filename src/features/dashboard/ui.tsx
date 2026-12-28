'use client'

import { Search, X } from 'lucide-react'
import { useLayoutEffect, useId, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { PageHeader } from './page-frame'

const subscribe = () => () => {}

// Avoid accepting filter or edit input before hydration attaches the handlers.
export function useListReady() {
  return useSyncExternalStore(subscribe, () => true, () => false)
}

export function PageHeading({
  title,
  description,
  children,
  demoLabel = false,
}: {
  title: string
  description?: string
  children?: ReactNode
  demoLabel?: boolean
}) {
  return (
    <PageHeader
      heading={
        <>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </>
      }
      actions={
        (demoLabel || children) && (
          <>
            {demoLabel && <span className="demo-label">Sample data</span>}
            {children}
          </>
        )
      }
    />
  )
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: 'neutral' | 'green' | 'amber'
}) {
  const toneClass = {
    neutral: 'status--neutral',
    green: '',
    amber: 'status--warning',
  }
  return (
    <span className={`status ${toneClass[tone]}`}>
      <span aria-hidden="true" />
      {children}
    </span>
  )
}

export function SearchField({ label, value, count, onChange }: {
  label: string
  value: string
  count: number
  onChange: (value: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey ||
        document.querySelector('dialog[open]') || (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.closest('input,select,textarea')))) return
      event.preventDefault()
      input.current?.focus()
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [])

  return (
    <div className="table-search">
      <Search size={16} aria-hidden="true" />
      <input type="search" ref={input} value={value} aria-keyshortcuts="/"
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          if (value) onChange('')
          else event.currentTarget.blur()
        }}
        placeholder={label} aria-label={label} />
      {value ? <>
        <small role="status">{count}<span className="sr-only"> matches</span></small>
        <button type="button" aria-label="Clear search" onClick={() => {
          onChange('')
          input.current?.focus()
        }}><X size={15} /></button>
      </> : <kbd aria-hidden="true">/</kbd>}
    </div>
  )
}

const shortViews: Record<string, string> = {
  'Monthly Expenses': 'Expenses', 'Monthly Summary': 'Summary', 'Price History': 'History', 'All stock': 'Stock',
}

export function ListViews<T extends string>({
  label,
  options,
  value,
  onChange,
  leading,
}: {
  label: string
  options: readonly { id: T; label: string; count?: number }[]
  value: T
  onChange: (value: T) => void
  leading?: ReactNode
}) {
  return (
    <div className="list-views" role="group" aria-label={label}>
      {leading}
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          data-short={shortViews[option.label]}
          aria-label={shortViews[option.label] ? option.label : undefined}
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
        >
          {option.label}
          {option.count !== undefined && <span>{option.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function DetailDialog({
  title,
  close,
  children,
  className,
}: {
  title: string
  close: () => void
  children: ReactNode
  className?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useLayoutEffect(() => {
    const node = dialog.current
    node?.showModal()
    return () => {
      node?.close()
    }
  }, [])

  return (
    <dialog
      ref={dialog}
      className={className ? 'detail-dialog ' + className : 'detail-dialog'}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          className="close-button"
          aria-label="Close details"
          onClick={close}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>
      {children}
    </dialog>
  )
}
