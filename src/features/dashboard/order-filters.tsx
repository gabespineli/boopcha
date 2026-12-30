import { useState, type ReactNode } from 'react'
import { SlidersHorizontal } from 'lucide-react'

export function OrderFilters({ children, active, onChange }: {
  children: ReactNode
  active: boolean
  onChange?: () => void
}) {
  const [open, setOpen] = useState(false)
  return <>
    <button type="button" className="sales-options-button" aria-expanded={open} aria-controls="sales-options"
      aria-label="Display options" data-active={active} onClick={() => setOpen(!open)}>
      <SlidersHorizontal size={17} />
    </button>
    <div id="sales-options" data-open={open} onChange={onChange}>{children}</div>
  </>
}
