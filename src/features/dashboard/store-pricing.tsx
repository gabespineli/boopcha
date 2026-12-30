import { useState } from 'react'
import { ChevronDown, Pencil, Plus, Store } from 'lucide-react'
import { DetailDialog } from './ui'
import { storeRate, storePrices, usePrices, type StoreRate, type Product, type Rate } from './prices'
import { cents } from './amount'
import { pesos } from './sample'

type Context = { product: Product, channel: StoreRate['channel'] }

export function StorePricing({ product, channel, rate }: Context & { rate?: Rate }) {
  const { stores } = usePrices()
  const [editor, setEditor] = useState<StoreRate | 'new'>()
  const companies = stores.filter(s => s.channel === channel).sort((a, b) => a.name.localeCompare(b.name))
  return <details className="company-rates">
    <summary aria-label={channel + ' store prices for ' + product.name}>
      <Store size={14} /> Store prices <span>{companies.length}</span><ChevronDown size={15} />
    </summary>
    <div>
      {companies.map(company => {
        const price = storePrices(company)[product.id]
        const standard = rate ? pesos(Math.round(rate.price / rate.size)) + '/can' : 'Manual entry'
        return <button key={company.name} onClick={e => { e.currentTarget.focus(); setEditor(company) }}>
          <strong>{company.name}</strong>
          <span>{price === undefined ? standard : pesos(price) + '/can'}
            {price === undefined && rate && <small>Standard{rate.size > 1 ? ' · pack of ' + rate.size : ''}</small>}
          </span>
          <Pencil size={13} />
        </button>
      })}
      <button className="add-company" onClick={e => { e.currentTarget.focus(); setEditor('new') }}>
        <Plus size={14} /> Add store
      </button>
    </div>
    {editor && <Editor product={product} channel={channel} editing={editor === 'new' ? undefined : editor}
      close={() => setEditor(undefined)} />}
  </details>
}

function Editor({ product, channel, editing, close }: Context & { editing?: StoreRate, close: () => void }) {
  const { stores, setStores } = usePrices()
  const [error, setError] = useState('')
  const price = editing && storePrices(editing)[product.id]
  function save(name: string, amount?: number, both = false) {
    const prices = editing ? { ...storePrices(editing) } : {}
    if (amount === undefined) delete prices[product.id]
    else if (both) prices.strawberry = prices.ginger = amount
    else prices[product.id] = amount
    const rest = stores.filter(s => s !== editing)
    setStores(Object.keys(prices).length ? [{ name, channel, prices }, ...rest] : rest)
    close()
  }
  return <DetailDialog title={channel + ' · ' + product.name} close={close} className="rate-dialog">
    <form onSubmit={e => {
      e.preventDefault()
      const data = new FormData(e.currentTarget)
      const name = String(data.get('name')).trim()
      const amount = cents(String(data.get('price')))
      if (!name || !amount) return setError('Enter a store name and a price above zero.')
      if (!editing && storeRate(stores, name, channel)) return setError('This store is already listed. Select its row to edit the price.')
      save(name, amount, data.has('both'))
    }}>
      <label className="rate-note">Store name<input required name="name" maxLength={100} readOnly={!!editing}
        defaultValue={editing?.name} placeholder="Company or branch" /></label>
      <label className="rate-note">Price per can (₱)<input required name="price" inputMode="decimal"
        defaultValue={price === undefined ? '' : (price / 100).toFixed(2)} /></label>
      {!editing && ['strawberry', 'ginger'].includes(product.id) && <label className="rate-note both-drinks">
        <input type="checkbox" name="both" /> Apply to both original flavors
      </label>}
      {error && <div role="alert">{error}</div>}
      <footer>
        {editing && price !== undefined && <button type="button" className="button" onClick={() => save(editing.name)}>Remove rate</button>}
        <button type="button" className="button" onClick={close}>Cancel</button>
        <button className="button primary">Save rate</button>
      </footer>
    </form>
  </DetailDialog>
}
