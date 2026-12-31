'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import './history-drawer.css'

export function HistoryDrawer({ close, title, icon, flavor, closeLabel, children }: {
  close: () => void
  title: ReactNode
  icon: ReactNode
  flavor?: string
  closeLabel: string
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])

  async function dismiss() {
    const node = dialog.current
    if (!node || node.dataset.closing) return
    node.dataset.closing = 'true'
    // Keep focus inside the dialog until the slide finishes. Reduced motion closes immediately.
    await Promise.allSettled(node.getAnimations().map(animation => animation.finished))
    close()
  }

  return <dialog ref={dialog} className="history-drawer" data-flavor={flavor}
    aria-labelledby="history-title" onCancel={event => { event.preventDefault(); dismiss() }}
    onClick={event => {
      if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left) dismiss()
    }}>
    <header>
      {icon}
      <h2 id="history-title">{title}</h2>
      <button type="button" aria-label={closeLabel} onClick={dismiss}><X size={19} /></button>
    </header>
    {children}
  </dialog>
}
