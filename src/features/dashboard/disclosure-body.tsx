'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

// Preserve native table columns and keyboard traversal while the rows fade out.
export function DisclosureBody({ label, open, header, children }: {
  label?: string
  open: boolean
  header?: ReactNode
  children: ReactNode
}) {
  const body = useRef<HTMLTableSectionElement>(null)
  const [present, setPresent] = useState(open)
  if (open && !present) setPresent(true)
  const previous = useRef(open)

  useLayoutEffect(() => {
    const node = body.current
    if (!node || previous.current === open) return
    previous.current = open
    let cancelled = false
    const rows = Array.from(node.rows).slice(1)
    const animations = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? [] :
      rows.map(row => row.animate([
        { opacity: 0, transform: 'translateY(-5px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], {
        duration: open ? 165 : 120, direction: open ? 'normal' : 'reverse',
        easing: 'ease-out', fill: 'backwards',
      }))
    if (!open) {
      Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
        if (!cancelled) setPresent(false)
      })
    }
    return () => {
      cancelled = true
      for (const animation of animations) animation.cancel()
    }
  }, [open])

  return <tbody ref={body} aria-label={label} data-expanded={open}>
    {header}
    {present && children}
  </tbody>
}
