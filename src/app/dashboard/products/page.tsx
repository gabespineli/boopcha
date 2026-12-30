'use client'

import { DatePicker } from '@/features/dashboard/date-picker'

import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Camera, ChevronRight, History, Pencil, Plus, X } from 'lucide-react'
import { PageFrame } from '@/features/dashboard/page-frame'
import { StorePricing } from '@/features/dashboard/store-pricing'
import { Breakdown as CostBreakdown, modelCost } from './cost-model'
import { ListViews, PageHeading, DetailDialog, useListReady } from '@/features/dashboard/ui'
import { channels, components, rateAt, usePrices, type Product, type Rate } from '@/features/dashboard/prices'
import { useOrderPreview } from '@/features/dashboard/order-preview'
import { pesos } from '@/features/dashboard/sample'
import { cents } from '@/features/dashboard/amount'
import { ProductArt } from '@/features/dashboard/product-art'
import './pricing.css'

const manilaDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Manila' })
const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'Asia/Manila' })
const label = (date: string) => day.format(new Date(date))
const unit = (rate: Rate) => rate.size === 1 ? 'can' : rate.size + '-pack'
const perCan = (rate: Rate) => pesos(Math.round(rate.price / rate.size))

function marginPerCan(rate: Pick<Rate, 'costs' | 'price' | 'size'>) {
  if (!components.every(key => rate.costs[key] !== undefined)) return null
  const cost = Object.values(rate.costs).reduce((sum, value) => sum + value, 0)
  return { cost, margin: (rate.price - cost * rate.size) / rate.size }
}


function ImageEditor({ product, close }: { product: Product, close: () => void }) {
  const { setImage } = usePrices()
  const [preview, setPreview] = useState(product.image)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  function choose(file: File) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Choose a JPG, PNG or WebP up to 5 MB.')
      return
    }
    setBusy(true)
    setError('')
    const fail = () => { setError('Could not read that image. Try another file.'); setBusy(false) }
    const reader = new FileReader()
    reader.onerror = fail
    reader.onload = () => {
      const image = new Image()
      image.src = String(reader.result)
      image.decode().then(() => { setPreview(image.src); setBusy(false) }, fail)
    }
    reader.readAsDataURL(file)
  }

  return <DetailDialog title={'Change image · ' + product.name} close={close} className="photo-dialog">
    <div className="photo-content" data-flavor={product.id}>
      <ProductArt image={preview} />
      <input hidden ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={event => {
        const file = event.target.files?.[0]
        if (file) choose(file)
        event.target.value = ''
      }} />
      <button className="button" disabled={busy} onClick={() => input.current?.click()}>
        <Camera size={15} /> {busy ? 'Loading…' : 'Choose image'}
      </button>
      {preview && <button className="photo-reset" disabled={busy} onClick={() => {
        setPreview(undefined)
        setError('')
      }}>Use placeholder</button>}
      <small>JPG, PNG or WebP up to 5 MB.</small>
      {error && <div role="alert">{error}</div>}
      <footer>
        <button className="button" onClick={close}>Cancel</button>
        <button className="button primary" disabled={busy || !!error || preview === product.image}
          onClick={() => { setImage(product.id, preview); close() }}>Save image</button>
      </footer>
    </div>
  </DetailDialog>
}

function ProductCard({ product, date, edit, history, pricing }: {
  pricing: boolean
  product: Product, date: string, edit: (rate: Rate) => void, history: () => void
}) {
  const { rates } = usePrices()
  const ready = useListReady()
  const [photo, setPhoto] = useState(false)
  const { available, uncounted } = useOrderPreview()
  const { id, name } = product
  const count = id === 'strawberry' || id === 'ginger' ? available[id] : null
  const retail = rateAt(rates, id, 'Retail', date)

  return <article className="product-card" data-flavor={id} aria-label={name}>
    <header>
      <button className="photo-trigger" disabled={!ready} aria-label={'Change image for ' + name}
        aria-haspopup="dialog" onClick={() => setPhoto(true)}>
        <ProductArt image={product.image} />
        <span className="photo-action"><Camera size={14} /></span>
      </button>
      <div>
        <h2>{name}</h2>
        <p className="product-stock">{count === null ? 'Not tracked in inventory' : uncounted.some(key => key === id) ? 'Count needed' : count + (count === 1 ? ' can' : ' cans') + ' available now'}</p>
        <p className="product-price">{retail ? <>
          <strong>{perCan(retail)}</strong> / can · Retail
        </> : 'No retail rate'}</p>
      </div>
    </header>
    {!pricing ? <CostBreakdown product={product} retail={retail && Math.round(retail.price / retail.size)} /> :
    <div className="product-rates">
      <div className="product-columns"><span>Sale type</span><span>Price</span><span>Cost / can</span><span>Margin / can</span></div>
      {channels.map(channel => {
        const rate = rateAt(rates, id, channel, date)
        const cost = modelCost(product)
        const estimate = rate && (cost === undefined ? marginPerCan(rate) : { cost, margin: rate.price / rate.size - cost })
        return <div className="channel-block" key={channel}>
          <button className="product-row" disabled={!ready}
          aria-label={(rate ? 'Change ' : 'Add ') + channel + ' rate for ' + name}
          onClick={() => edit({ productId: id, channel, start: date, size: rate?.size ?? 1,
            price: rate?.price ?? 0, costs: rate?.costs ?? {}, note: rate?.start === date ? rate.note : '' })}>
          <span>{channel}<small>{rate ? label(rate.start) : 'Manual entry'}</small></span>
          {rate ? <>
            <span>{pesos(rate.price)}{rate.size > 1 && <small>per {unit(rate)}</small>}</span>
            <span>{estimate ? pesos(estimate.cost) : '—'}</span>
            <span>{estimate ? pesos(Math.round(estimate.margin)) : '—'}</span>
            <Pencil size={14} />
          </> : <span className="product-add"><Plus size={14} /> Add rate</span>}
          </button>
          {channel !== 'Retail' && <StorePricing product={product} channel={channel} rate={rate} />}
        </div>
      })}
    </div>}
    <footer className="product-actions">
      <button className="product-history" disabled={!ready} aria-haspopup="dialog" onClick={event => { event.currentTarget.focus({ preventScroll: true }); history() }}>
        <History size={16} /> View price history
      </button>
    </footer>
    {photo && <ImageEditor product={product} close={() => setPhoto(false)} />}
  </article>
}

function AddProduct({ date, close }: { date: string, close: () => void }) {
  const { products, addProduct, save } = usePrices()
  const [error, setError] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name')).trim().replace(/\s+/g, ' ')
    const raw = String(data.get('price')).trim()
    const price = cents(raw)
    if (!name) return setError('Enter a product name.')
    if (products.some(p => p.name.toLowerCase() === name.toLowerCase())) return setError('That product already exists.')
    if (raw && !price) return setError('Enter a positive retail price with up to two decimal places.')
    const product = { id: crypto.randomUUID(), name }
    addProduct(product)
    if (price) save({ productId: product.id, channel: 'Retail', price, size: 1, start: date, costs: {}, note: '' })
    close()
  }
  return <DetailDialog title="Add product" close={close} className="rate-dialog">
    <form onSubmit={submit}>
      <label className="rate-note">Product name<input required name="name" maxLength={60} /></label>
      <label className="rate-note">Retail price per can (₱)<input name="price" placeholder="Optional" inputMode="decimal" /></label>
      <small>Pricing starts {label(date)}. New products are for pricing only. Orders and inventory still track Strawberry Hibiscus and Ginger Lemon.</small>
      {error && <div role="alert">{error}</div>}
      <footer><button type="button" className="button" onClick={close}>Cancel</button>
        <button className="button primary">Add product</button></footer>
    </form>
  </DetailDialog>
}

function RateEditor({ initial, close, done }: {
  initial: Rate, close: () => void, done: (rate: Rate) => void
}) {
  const { products, rates } = usePrices()
  const product = products.find(p => p.id === initial.productId)!
  const [start, setStart] = useState(initial.start)
  const [pack, setPack] = useState(initial.size > 1)
  const [size, setSize] = useState(String(initial.size > 1 ? initial.size : 6))
  const [prices, setPrices] = useState({
    can: initial.price && initial.size === 1 ? String(initial.price / 100) : '',
    pack: initial.size > 1 ? String(initial.price / 100) : '',
  })
  const [costInput, setCostInput] = useState<Partial<Record<typeof components[number], string>>>({})
  const [note, setNote] = useState<string>()
  const extras = useRef<HTMLDetailsElement>(null)
  const priceField = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    priceField.current?.focus()
    priceField.current?.select()
  }, [])
  const [error, setError] = useState('')
  const existing = rates.find(r => r.productId === initial.productId && r.channel === initial.channel && r.start === start)
  const model = pack ? 'pack' : 'can'
  const price = cents(prices[model])
  const count = pack ? Number(size) : 1
  const costs: Rate['costs'] = {}
  let invalidCost = ''
  for (const key of components) {
    const raw = costInput[key]
    const amount = raw === undefined ? (existing ?? initial).costs[key] : raw.trim() ? cents(raw) : undefined
    if (amount === null) invalidCost ||= key
    else if (amount !== undefined) costs[key] = amount
  }
  const currentCost = modelCost(product)
  const estimate = price && Number.isInteger(count) && count >= (pack ? 2 : 1)
    ? currentCost === undefined ? marginPerCan({ price, size: count, costs })
      : { cost: currentCost, margin: price / count - currentCost }
    : null

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!price) return setError('Enter a positive price with up to two decimal places.')
    if (invalidCost) {
      if (extras.current) extras.current.open = true
      return setError('Check the amount for ' + invalidCost.toLowerCase() + '.')
    }
    done({ productId: initial.productId, channel: initial.channel, start, price, size: count,
      costs, note: (note ?? existing?.note ?? '').trim() })
  }

  return <DetailDialog title={product.name + ' · ' + initial.channel} close={close} className="rate-dialog">
    <form onSubmit={submit} onChange={() => setError('')}>
      <label>Price per {pack ? 'pack' : 'can'} (₱)
        <input ref={priceField} required inputMode="decimal" placeholder="0.00" value={prices[model]}
          onChange={e => setPrices({ ...prices, [model]: e.target.value })} />
      </label>
      <label>Pricing model<select value={model} onChange={e => setPack(e.target.value === 'pack')}>
        <option value="can">Per can</option><option value="pack">Per pack</option>
      </select></label>
      {pack && <label>Cans per pack<input required type="number" min="2" max="999999"
        value={size} onChange={e => setSize(e.target.value)} /></label>}
      <DatePicker label="Effective from" caption="Effective from" className={pack ? '' : 'rate-note'}
        required value={start} onChange={setStart} />
      <details className="rate-extras" ref={extras}>
        <summary><ChevronRight size={15} /> Costs and notes
          {estimate && <span>Cost {pesos(estimate.cost)} / can</span>}
        </summary>
        <div>
          {currentCost !== undefined ? <small>Cost per can comes from the saved product model.</small> : <>
          <small>Estimated costs per can (₱). Enter 0 for unused items.</small>
          {components.map(key => <label key={key}>{key}<input inputMode="decimal" placeholder="Unknown"
            value={costInput[key] ?? (costs[key] === undefined ? '' : costs[key] / 100)}
            onChange={e => setCostInput({ ...costInput, [key]: e.target.value })} /></label>)}
          </>}
          <label className="rate-note">Pricing notes<textarea rows={2} value={note ?? existing?.note ?? ''}
            onChange={e => setNote(e.target.value)} placeholder="What changed and why?" /></label>
        </div>
      </details>
      {estimate && <div className="rate-preview">Estimated margin per can
        <strong>{pesos(Math.round(estimate.margin))}</strong>
      </div>}
      {existing && <small>This replaces the rate for {label(start)}. Recorded orders stay unchanged.</small>}
      {start > initial.start && <small>This price will appear on the card from {label(start)}.</small>}
      {error && <div role="alert">{error}</div>}
      <footer><button type="button" className="button" onClick={close}>Cancel</button>
        <button className="button primary">{existing ? 'Update rate' : 'Save rate'}</button></footer>
    </form>
  </DetailDialog>
}

function Breakdown({ rate, end, expanded }: { rate: Rate, end?: string, expanded: boolean }) {
  const { orders } = useOrderPreview()
  const id = rate.productId
  const groups = new Map<string, { count: number, quantity: number, total: number }>()
  let unallocated = 0
  let total = 0
  let cans = 0
  for (const order of orders) {
    if (id !== 'strawberry' && id !== 'ginger') break
    if (order.channel !== rate.channel || order.date < rate.start || (end && order.date >= end)) continue
    const quantity = order[id]
    if (!quantity) continue
    cans += quantity
    const amount = quantity === order.quantity ? order.cost : order.amounts?.[id]
    if (amount === undefined) {
      unallocated += quantity
      continue
    }
    total += amount
    const key = pesos(Math.round(amount / quantity))
    const group = groups.get(key) ?? { count: 0, quantity: 0, total: 0 }
    group.count++
    group.quantity += quantity
    group.total += amount
    groups.set(key, group)
  }
  const estimate = marginPerCan(rate)
  const until = end && day.format(new Date(Date.parse(end) - 86400000))
  return <details className="rate-period" open={expanded}>
    <summary>
      <strong>{rate.channel}</strong>
      <b>{pesos(rate.price)} <small>/ {unit(rate)}</small></b>
      <span>{until ? label(rate.start) + ' – ' + until : 'From ' + label(rate.start)}</span>
      <span>{cans} {cans === 1 ? 'can' : 'cans'} ordered</span>
      <ChevronRight size={16} />
    </summary>
    <div className="rate-details">
      {rate.note && <p>{rate.note}</p>}
      <div><strong>Estimated cost per can</strong>
        {components.map(key => <div key={key}>{key}<span>{rate.costs[key] === undefined ? 'Unknown' : pesos(rate.costs[key])}</span></div>)}
        {estimate ? <>
          <div className="history-total">Total cost<b>{pesos(estimate.cost)}</b></div>
          <div className="history-margin">Margin at {perCan(rate)} / can<b>{pesos(Math.round(estimate.margin))} · {(100 * estimate.margin * rate.size / rate.price).toFixed(1)}%</b></div>
        </> : <small>Complete all costs to estimate the margin. Enter 0 for unused items.</small>}
      </div>
      <div><strong>Recorded orders · including unpaid</strong>
        {Array.from(groups, ([price, group]) => <div key={price}>
          <span>{group.quantity} {group.quantity === 1 ? 'can' : 'cans'} × {price} avg. · {group.count} {group.count === 1 ? 'order' : 'orders'}</span>
          <b>{pesos(group.total)}</b></div>)}
        {groups.size > 0 && <div className="history-total">Product subtotal<b>{pesos(total)}</b></div>}
        {unallocated > 0 && <p>{unallocated} cans in mixed orders have no price split and are excluded from this subtotal.</p>}
        {!cans && <p>No orders in this period.</p>}
      </div>
    </div>
  </details>
}

function PriceHistory({ product, close }: { product: Product, close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { rates } = usePrices()
  const [filter, setFilter] = useState('')
  const periods = rates.filter(r => r.productId === product.id && r.channel !== 'Custom order' && (!filter || r.channel === filter))
    .sort((a, b) => b.start.localeCompare(a.start))
  const nextStart = new Map<string, string>()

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

  return <dialog ref={dialog} className="history-drawer" data-flavor={product.id}
    aria-labelledby="history-title" onCancel={event => { event.preventDefault(); dismiss() }}
    onClick={event => {
      if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left) dismiss()
    }}>
    <header>
      <ProductArt image={product.image} />
      <h2 id="history-title"><span>Price history</span> {product.name}</h2>
      <button type="button" aria-label="Close price history" onClick={dismiss}><X size={19} /></button>
    </header>
    <div className="history-controls rate-controls">
      <select aria-label="Sale type" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">All sale types</option>{channels.map(c => <option key={c}>{c}</option>)}
      </select>
      <span role="status">{periods.length} {periods.length === 1 ? 'period' : 'periods'}</span>
    </div>
    <div key={filter} className="history-scroll">
      {!periods.length && <p>{filter ? 'No ' + filter.toLowerCase() + ' rates recorded.' : 'No rates recorded for this product yet.'}</p>}
      {periods.map((rate, i) => {
        const end = nextStart.get(rate.channel)
        nextStart.set(rate.channel, rate.start)
        return <Breakdown key={rate.channel + rate.start} rate={rate} end={end} expanded={i === 0} />
      })}
    </div>
  </dialog>
}

export default function Products() {
  const { products, save } = usePrices()
  const ready = useListReady()
  const date = manilaDate.format(new Date())
  const [editor, setEditor] = useState<Rate>()
  const [adding, setAdding] = useState(false)
  const [view, setView] = useState<'cost' | 'pricing'>('cost')
  const [history, setHistory] = useState<Product>()
  return <PageFrame width="wide" className="dashboard-stack">
    <PageHeading title="Products">
      <button className="button primary" disabled={!ready} onClick={() => setAdding(true)}>
        <Plus size={16} /> Add product
      </button>
    </PageHeading>
    <section className="list-surface">
      <ListViews label="Product views" value={view} onChange={setView}
        options={[{ id: 'cost', label: 'Cost breakdown' }, { id: 'pricing', label: 'Selling prices' }]} />
      <div className="product-grid" data-view={view}>
        {products.map(product => <ProductCard pricing={view === 'pricing'} key={product.id} product={product} date={date} edit={setEditor}
          history={() => setHistory(product)} />)}
      </div>
    </section>
    {history && <PriceHistory product={history} close={() => setHistory(undefined)} />}
    {adding && <AddProduct date={date} close={() => setAdding(false)} />}
    {editor && <RateEditor initial={editor} close={() => setEditor(undefined)} done={rate => {
      save(rate)
      setEditor(undefined)
    }} />}
  </PageFrame>
}
