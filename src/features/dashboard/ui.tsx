'use client'

import { Search, X } from 'lucide-react'
import { useLayoutEffect, useId, useRef, type ReactNode } from 'react'
import { PageHeader } from './page-frame'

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

export function SearchField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="table-search">
      <Search size={16} aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={label}
        aria-label={label}
      />
    </label>
  )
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
