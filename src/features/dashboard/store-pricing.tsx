import { useState } from 'react'
import { DetailDialog } from './ui'
import { storeRate, usePrices, type StoreRate } from './prices'
import { cents } from './amount'
import { pesos } from './sample'

export function StorePricing() {
  const [open, setOpen] = useState(false)
  return <>
    <button className="button" onClick={e => { e.currentTarget.focus(); setOpen(true) }}>Store pricing</button>
    {open && <Editor close={() => setOpen(false)} />}
  </>
}

function Editor({ close }: { close: () => void }) {
  const { stores, setStores } = usePrices()
  const [editing, setEditing] = useState<StoreRate>()
  const [error, setError] = useState('')
  return <DetailDialog title="Store pricing" close={close} className="rate-dialog">
    <form key={JSON.stringify(editing)} onSubmit={e => {
      e.preventDefault()
      const data = new FormData(e.currentTarget)
      const name = String(data.get('name')).trim()
      const channel = data.get('channel') === 'Wholesale' ? 'Wholesale' : 'Consignment'
      const price = cents(String(data.get('price')))
      if (!name || !price) return setError('Enter a store name and a price above zero.')
      const rest = stores.filter(s => s !== editing)
      if (storeRate(rest, name, channel)) return setError('This rate already exists. Select it below to edit.')
      setStores([{ name, channel, price }, ...rest])
      close()
    }}>
      <label className="rate-note">Store name<input required name="name" maxLength={100} defaultValue={editing?.name} placeholder="Company or branch" /></label>
      <label>Sale type<select name="channel" defaultValue={editing?.channel}>
        <option>Wholesale</option><option>Consignment</option>
      </select></label>
      <label>Price per can (₱)<input required name="price" inputMode="decimal" defaultValue={editing && (editing.price / 100).toFixed(2)} /></label>
      <small>Applies to both flavors on new orders. Add a separate rate for each sale type.</small>
      {error && <div role="alert">{error}</div>}
      <footer>
        {editing && <button type="button" className="button" onClick={() => {
          setStores(stores.filter(s => s !== editing))
          close()
        }}>Remove rate</button>}
        <button type="button" className="button" onClick={close}>Cancel</button>
        <button className="button primary">Save rate</button>
      </footer>
    </form>
    {stores.map(s => <button key={s.name + s.channel} className="store-line" onClick={() => { setEditing(s); setError('') }}>
      <strong>{s.name}</strong><span>{s.channel} · {pesos(s.price)}/can</span>
    </button>)}
  </DetailDialog>
}
