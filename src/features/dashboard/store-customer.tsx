import { useId, useLayoutEffect, useRef, useState, type ClipboardEventHandler } from 'react'
import { usePopoverPosition } from './use-popover-position'
import { storeKey, storeRate, storePrices, type StoreRate, usePrices } from './prices'
import { focusCell, moveCell } from './sheet-cell'
import { pesos } from './sample'

function describe(store: StoreRate) {
  const { strawberry, ginger } = storePrices(store)
  if (strawberry === ginger) return store.channel + ' · ' + pesos(strawberry) + '/can'
  const lines = []
  if (strawberry !== undefined) lines.push('Strawberry ' + pesos(strawberry))
  if (ginger !== undefined) lines.push('Ginger ' + pesos(ginger))
  return store.channel + ' · ' + lines.join(' / ')
}

export function StoreCustomer({ label, name, channel, change, customers, inputRef, onPaste }: {
  label: string
  name: string
  channel: string
  change: (name: string, channel: string) => void
  customers?: string[]
  inputRef?: (node: HTMLInputElement | null) => void
  onPaste?: ClipboardEventHandler<HTMLInputElement>
}) {
  const { stores } = usePrices()
  const input = useRef<HTMLInputElement>(null)
  const panel = useRef<HTMLSpanElement>(null)
  const id = useId()
  const [search, setSearch] = useState(false)
  const [active, setActive] = useState(-1)
  const query = storeKey(name)
  const orderStores = stores.filter(s => {
    const prices = storePrices(s)
    return prices.strawberry !== undefined || prices.ginger !== undefined
  })
  const selected = storeRate(orderStores, name, channel)
  const matches = query ? orderStores.filter(s => storeKey(s.name).includes(query)) : []
  const options = [
    ...matches.map(s => ({ ...s, detail: describe(s) })),
    ...(query ? customers ?? [] : []).filter(c => storeKey(c).includes(query) &&
      !matches.some(s => storeKey(s.name) === storeKey(c))).slice(0, 6)
      .map(c => ({ name: c, channel, detail: '' })),
  ]
  if (matches.some(s => storeKey(s.name) === query)) options.push({ name, channel: 'Retail', detail: 'Retail' })
  const open = search && options.length > 0
  useLayoutEffect(() => {
    if (open) panel.current?.showPopover()
    else panel.current?.hidePopover()
  }, [open])
  usePopoverPosition(open, input, panel)
  useLayoutEffect(() => {
    if (open && active >= 0) panel.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])
  function pick(index: number) {
    const choice = options[index]
    change(choice.name.trim(), choice.channel)
    setSearch(false)
    setActive(-1)
  }
  return <>
    <input ref={node => { input.current = node; inputRef?.(node) }} aria-label={label} placeholder="Customer"
      autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={id}
      aria-activedescendant={open && active >= 0 ? id + '-' + active : undefined}
      title={selected ? describe(selected) : label}
      value={name} onPaste={onPaste} onMouseDown={focusCell}
      onFocus={() => { setSearch(true); setActive(-1) }}
      onClick={() => setSearch(true)}
      onBlur={() => { setSearch(false); if (name !== name.trim()) change(name.trim(), channel) }}
      onChange={e => {
        change(e.target.value, selected ? 'Retail' : channel)
        setSearch(true)
        setActive(-1)
      }}
      onKeyDown={e => {
        if (e.nativeEvent.isComposing) return
        if (open && ['ArrowDown', 'ArrowUp', 'Escape'].includes(e.key)) {
          e.preventDefault()
          e.stopPropagation()
          if (e.key === 'Escape') setSearch(false)
          else setActive(e.key === 'ArrowDown' ? (active + 1) % options.length : active <= 0 ? options.length - 1 : active - 1)
        } else if (open && e.key === 'Enter' && active >= 0) {
          e.preventDefault()
          e.stopPropagation()
          pick(active)
        } else if (!customers) moveCell(e)
      }} />
    {!customers && selected && <small className="chosen-store">{describe(selected)}</small>}
    <span popover="manual" id={id} role="listbox" aria-label="Store suggestions" className="store-options" ref={panel}>
      {open && options.map((option, i) =>
        <span key={i} role="option" id={id + '-' + i} aria-selected={active === i}
          onMouseDown={e => e.preventDefault()} onClick={e => { e.preventDefault(); pick(i) }}>
          <strong>{option.name}</strong><span>{option.detail}</span>
        </span>)}
    </span>
  </>
}
