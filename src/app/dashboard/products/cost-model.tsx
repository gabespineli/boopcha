import { useState } from 'react'
import { Boxes, Leaf, Pencil, Plus, Timer, X } from 'lucide-react'
import { DetailDialog } from '@/features/dashboard/ui'
import { type Product, type CostItem as Item, type CostModel, usePrices } from '@/features/dashboard/prices'
import { pesos } from '@/features/dashboard/sample'
import { cents } from '@/features/dashboard/amount'
import './cost-model.css'

const groups = ['Ingredients', 'Packaging', 'Production'] as const
const icons = [Leaf, Boxes, Timer]

function example(id: string): CostModel | undefined {
  if (process.env.NODE_ENV !== 'development' || !['strawberry', 'ginger'].includes(id)) return
  const berry = id === 'strawberry'
  return { yield: '24', items: [
    { group: 'Ingredients', name: 'Kombucha base', qty: '6', unit: 'L', price: '72' },
    { group: 'Ingredients', name: berry ? 'Strawberry purée' : 'Ginger juice', qty: berry ? '0.6' : '0.3', unit: 'L', price: berry ? '360' : '320' },
    { group: 'Ingredients', name: berry ? 'Dried hibiscus' : 'Lemon juice', qty: berry ? '0.05' : '0.5', unit: berry ? 'kg' : 'L', price: berry ? '960' : '240' },
    { group: 'Packaging', name: 'Empty can', qty: '24', unit: 'pc', price: '19.26' },
    { group: 'Packaging', name: 'Label sticker', qty: '24', unit: 'pc', price: '4.50' },
    { group: 'Production', name: 'Labor', qty: '2', unit: 'hr', price: '120' },
  ] }
}

function amount(item: Item) {
  const price = cents(item.price)
  if (price === null || !/^\d{1,6}(\.\d{1,3})?$/.test(item.qty) || !Number(item.qty)) return null
  const value = Math.round(Number(item.qty) * 1000) * price
  return Number.isSafeInteger(value) ? Math.round(value / 1000) : null
}

function totals(model?: CostModel) {
  if (!model?.items.length || !/^[1-9]\d{0,5}$/.test(model.yield)) return
  let batch = 0
  for (const item of model.items) {
    const cost = amount(item)
    if (cost === null || !item.name.trim()) return
    batch += cost
    if (!Number.isSafeInteger(batch)) return
  }
  return { batch, each: Math.round(batch / Number(model.yield)) }
}

export const modelCost = (product: Product) => totals(product.model)?.each

function Summary({ model, retail }: { model?: CostModel, retail?: number }) {
  const result = totals(model)
  const margin = result && retail !== undefined ? retail - result.each : null
  return <dl className="model-summary">
    <div><dt>Cost / can</dt><dd>{result ? pesos(result.each) : '—'}</dd></div>
    <div><dt>Batch cost</dt><dd>{result ? pesos(result.batch) : '—'}</dd></div>
    <div><dt>Retail margin / can</dt><dd style={{ color: margin === null ? undefined : margin < 0 ? '#b32545' : '#167256' }}>{margin === null ? '—' : pesos(margin)}</dd></div>
  </dl>
}

export function Breakdown({ product, retail }: { product: Product, retail?: number }) {
  const [open, setOpen] = useState(false)
  const model = product.model ?? example(product.id)
  const result = totals(model)
  const parts = groups.map(group => {
    const rows = model?.items.filter(item => item.group === group) ?? []
    return { group, rows, subtotal: rows.reduce((sum, item) => sum + (amount(item) ?? 0), 0) }
  })
  return <section className="cost-model">
    <Summary model={model} retail={retail} />
    {result && result.batch > 0 && <div className="model-bar" aria-hidden="true">
      {parts.map(({ group, subtotal }) => <span key={group} style={{ flex: subtotal }} />)}
    </div>}
    <div className="model-heading">
      <strong>{model ? model.yield + (model.yield === '1' ? ' can' : ' cans') + ' per batch' : 'No cost model yet'}</strong>
      {model && !product.model && <small>Example</small>}
      <button type="button" className="button" onClick={e => { e.currentTarget.focus(); setOpen(true) }}>
        <Pencil size={13} />{model ? 'Edit model' : 'Create model'}
      </button>
    </div>
    {parts.map(({ group, rows, subtotal }, i) => {
      const Icon = icons[i]
      return rows.length > 0 && <section key={group} className="model-group" data-group={group}>
        <h3><Icon size={15} />{group}<span>{pesos(subtotal)}</span></h3>
        {rows.map((item, j) => <div key={j}><span>{item.name}</span><small>{item.qty} {item.unit}</small>
          <span>{pesos(amount(item)!)}</span></div>)}
      </section>
    })}
    {open && <Editor product={product} initial={model} retail={retail} close={() => setOpen(false)} />}
  </section>
}

function Editor({ product, initial, retail, close }: {
  product: Product, initial?: CostModel, retail?: number, close: () => void
}) {
  const { saveModel } = usePrices()
  const [model, setModel] = useState<CostModel>(initial ?? { yield: '1', items: [] })
  function update(item: Item, patch: Partial<Item>) {
    setModel({ ...model, items: model.items.map(row => row === item ? { ...row, ...patch } : row) })
  }
  return <DetailDialog title={product.name + ' · Cost model'} className="model-dialog" close={close}>
    <form onSubmit={e => {
      e.preventDefault()
      if (!totals(model)) return
      saveModel(product.id, model)
      close()
    }}>
      <label className="model-yield">Cans produced per batch
        <input required inputMode="numeric" value={model.yield} onChange={e => setModel({ ...model, yield: e.target.value })} />
      </label>
      <p>Enter the quantities used in one batch and the price for one unit. Changing the yield keeps quantities fixed.</p>
      {groups.map(group => <fieldset key={group}>
        <legend>{group}</legend>
        {model.items.filter(row => row.group === group).map((item, i) => {
          const cost = amount(item)
          const key = group + ' ' + (i + 1)
          return <div className="model-line" key={i}>
            <label>Item<input aria-label={key + ' item'} required value={item.name} placeholder="Item name" maxLength={80} onChange={e => update(item, { name: e.target.value })} /></label>
            <label>Qty<input aria-label={key + ' quantity'} required inputMode="decimal" value={item.qty} onChange={e => update(item, { qty: e.target.value })} /></label>
            <label>Unit<select aria-label={key + ' unit'} value={item.unit} onChange={e => update(item, { unit: e.target.value })}>
              {['pc', 'kg', 'g', 'L', 'ml', 'hr', 'batch'].map(unit => <option key={unit}>{unit}</option>)}
            </select></label>
            <label>₱ / unit<input aria-label={key + ' price'} required inputMode="decimal" value={item.price} placeholder="0.00" onChange={e => update(item, { price: e.target.value })} /></label>
            <output>{cost === null ? '—' : pesos(cost)}</output>
            <button type="button" aria-label={'Remove ' + (item.name || key)} onClick={() => setModel({ ...model, items: model.items.filter(row => row !== item) })}><X size={15} /></button>
          </div>
        })}
        <button type="button" aria-label={'Add item to ' + group} onClick={() => setModel({ ...model, items: [...model.items,
          { group, name: '', qty: '1', unit: 'pc', price: '' }] })}><Plus size={14} /> Add item</button>
      </fieldset>)}
      <footer>
        <Summary model={model} retail={retail} />
        {!totals(model) && <small>Use a whole can count and at least one named item with a positive quantity and a price.</small>}
        <div><button type="button" className="button" onClick={close}>Discard</button>
          <button className="button primary" disabled={!totals(model)}>Save model</button></div>
      </footer>
    </form>
  </DetailDialog>
}
