import { MessageSquarePlus, MessageSquareText, Plus } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { type Order, useOrderPreview } from './order-preview'
import { usePopoverPosition } from './use-popover-position'

export function OrderNote({ order }: { order: Order }) {
  const { editing, editOrder } = useOrderPreview()
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const cancel = useRef(false)
  const [draft, setDraft] = useState<string | null>(null)
  const hasNote = !!order.note.trim()
  usePopoverPosition(draft !== null, trigger, panel)

  function close(discard: boolean) {
    cancel.current = discard
    panel.current?.hidePopover()
    trigger.current?.focus({ preventScroll: true })
  }

  return <>
    <button className="note-trigger" data-filled={hasNote} type="button" aria-haspopup="dialog"
      ref={trigger} popoverTarget={id} aria-label={(hasNote ? 'Show' : 'Add') + ' note for order #' + order.id}
      title={order.note.trim() || 'Add note'}>
      {hasNote ? <MessageSquareText className="phone-note" size={18} /> : <MessageSquarePlus className="phone-note" size={18} />}
      {hasNote ? <span>{order.note}</span> : <Plus size={14} aria-hidden="true" />}
    </button>
    <div ref={panel} id={id} popover="auto" role="dialog" aria-label={'Order note #' + order.id}
      className="order-panel note-panel" onClick={event => event.stopPropagation()}
      onBeforeToggle={event => {
        if (event.newState === 'open') {
          cancel.current = false
          setDraft(order.note)
        } else {
          if (!cancel.current && draft !== null && draft.trim() !== order.note) {
            editOrder(order.id, { note: draft.trim() })
          }
          editing(false)
          setDraft(null)
        }
      }}
      onToggle={event => {
        if (event.newState === 'open') event.currentTarget.querySelector('textarea')?.focus({ preventScroll: true })
      }}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget) &&
          event.currentTarget.matches(':popover-open')) event.currentTarget.hidePopover()
      }}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault()
          close(true)
        }
      }}>
      {draft !== null && <>
        <header><strong>Order note</strong><span>#{order.id}</span></header>
        <textarea aria-label="Order note" rows={4} placeholder="Write a note…" value={draft}
          onChange={event => {
            setDraft(event.target.value)
            editing(event.target.value.trim() !== order.note)
          }} />
        <footer>
          <button type="button" className="button" onClick={() => close(true)}>Cancel</button>
          <button type="button" className="button primary" onClick={() => close(false)}>Done</button>
        </footer>
      </>}
    </div>
  </>
}
