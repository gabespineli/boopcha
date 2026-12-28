import { useState, type FormEvent } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import { PageFrame } from '@/features/dashboard/page-frame'
import { ListViews, PageHeading, DetailDialog } from '@/features/dashboard/ui'
import { channels, components, rateAt, usePrices, type Rate } from '@/features/dashboard/prices'
import { useOrderPreview } from '@/features/dashboard/order-preview'
import { pesos } from '@/features/dashboard/sample'
import { cents } from '@/features/dashboard/amount'
import './pricing.css'

const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'Asia/Manila' })
const label = (date: string) => day.format(new Date(date))
const unit = (rate: Rate) => rate.size === 1 ? 'can' : rate.size + '-pack'
const perCan = (rate: Rate) => pesos(Math.round(rate.price / rate.size))

function RateEditor({ initial, close, done }: {
  initial: Rate, close: () => void, done: (rate: Rate) => void
}) {
  const { rates } = usePrices()
  const [start, setStart] = useState(initial.start)
  const [pack, setPack] = useState(initial.size > 1)
  const [error, setError] = useState('')
  const replacing = rates.some(r => r.channel === initial.channel && r.start === start)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const price = cents(String(data.get('price')))
    const costs: Rate['costs'] = {}
    if (price === null || price <= 0) return setError('Enter a positive price with up to two decimal places.')
    for (const key of components) {
      const raw = String(data.get(key)).trim()
      if (!raw) continue
      const amount = cents(raw)
      if (amount === null) return setError('Check the amount for ' + key.toLowerCase() + '.')
      costs[key] = amount
    }
    done({ channel: initial.channel, start, price, size: pack ? Number(data.get('size')) : 1,
      costs, note: String(data.get('note')).trim() })
  }

  return <DetailDialog title={initial.channel + ' pricing'} close={close} className="rate-dialog">
    <form onSubmit={submit}>
      <label>Effective from<input required type="date" min="1900-01-01" max="9999-12-31" value={start}
        onChange={e => setStart(e.target.value)} /></label>
      <label>Pricing model<select value={pack ? 'pack' : 'can'} onChange={e => setPack(e.target.value === 'pack')}>
        <option value="can">Per can</option><option value="pack">Per pack</option>
      </select></label>
      {pack && <label>Cans per pack<input required type="number" name="size" min="2" max="999999"
        defaultValue={initial.size > 1 ? initial.size : 6} /></label>}
      <label>Price per {pack ? 'pack' : 'can'} (₱)<input key={String(pack)} required inputMode="decimal" name="price"
        defaultValue={initial.price && pack === (initial.size > 1) ? initial.price / 100 : ''} /></label>
      <strong>Estimated costs per can (₱)</strong>
      {components.map(key => <label key={key}>{key}<input inputMode="decimal" name={key} placeholder="Unknown"
        defaultValue={initial.costs[key] === undefined ? '' : initial.costs[key] / 100} /></label>)}
      <label className="rate-note">Pricing notes<textarea name="note" rows={2} defaultValue={initial.note}
        placeholder="What changed and why?" /></label>
      <small>{replacing ? 'This updates the rate for this date. Choose another date to keep both versions.' :
        'This creates a new price period.'} Recorded order totals stay unchanged.</small>
      {error && <div role="alert">{error}</div>}
      <footer><button type="button" className="button" onClick={close}>Cancel</button>
        <button className="button primary">{replacing ? 'Update rate' : 'Save rate'}</button></footer>
    </form>
  </DetailDialog>
}

function Breakdown({ rate, end }: { rate: Rate, end?: string }) {
  const { orders } = useOrderPreview()
  const sales = orders.filter(o => o.channel === rate.channel && o.date >= rate.start && (!end || o.date < end))
  const groups = new Map<string, { count: number, quantity: number, total: number }>()
  for (const order of sales) {
    const key = pesos(Math.round(order.cost / order.quantity))
    const group = groups.get(key) ?? { count: 0, quantity: 0, total: 0 }
    group.count++
    group.quantity += order.quantity
    group.total += order.cost
    groups.set(key, group)
  }
  const complete = components.every(key => rate.costs[key] !== undefined)
  const cost = Object.values(rate.costs).reduce((sum, value) => sum + value, 0)
  const margin = rate.price - cost * rate.size
  const until = end && day.format(new Date(Date.parse(end) - 86400000))
  return <details className="rate-period">
    <summary><ChevronRight size={16} /><strong>{rate.channel}</strong>
      <span>{label(rate.start)} – {until ?? 'Onward'}</span>
      <b>{pesos(rate.price)} / {unit(rate)}</b>
      <span>{sales.reduce((sum, o) => sum + o.quantity, 0)} cans sold</span>
    </summary>
    <div className="rate-details">
      {rate.note && <p>{rate.note}</p>}
      <div><strong>Estimated cost per can</strong>
        {components.map(key => <div key={key}>{key}<span>{rate.costs[key] === undefined ? 'Unknown' : pesos(rate.costs[key])}</span></div>)}
        {complete ? <>
          <div>Total cost<b>{pesos(cost)}</b></div>
          <div>Margin at {perCan(rate)} / can<b>{pesos(Math.round(margin / rate.size))} · {(100 * margin / rate.price).toFixed(1)}%</b></div>
        </> : <small>Complete all costs to estimate the margin. Enter 0 for unused items.</small>}
      </div>
      <div><strong>Recorded orders · including unpaid</strong>
        {Array.from(groups, ([price, group]) => <div key={price}>
          <span>{group.quantity} cans × {price} avg. · {group.count} {group.count === 1 ? 'order' : 'orders'}</span>
          <b>{pesos(group.total)}</b></div>)}
        {sales.length ? <div>Order total<b>{pesos(sales.reduce((sum, o) => sum + o.cost, 0))}</b></div> :
          <p>No orders in this period.</p>}
      </div>
    </div>
  </details>
}

export function Pricing({ tabs, tab, onTab }: { tabs: string[], tab: string, onTab: (tab: string) => void }) {
  const { rates, save } = usePrices()
  const [date, setDate] = useState(() => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Manila' }).format(new Date()))
  const [editor, setEditor] = useState<Rate>()
  const [filter, setFilter] = useState('')
  const history = tab === 'Price History'
  const periods = rates.filter(r => !filter || r.channel === filter).sort((a, b) => b.start.localeCompare(a.start))
  return <PageFrame width="wide" className="dashboard-stack">
    <PageHeading title="Can Inventory" demoLabel description={history
      ? 'Expand a period to compare estimated costs with recorded orders.'
      : 'Set prices for new sales. Existing orders keep their recorded totals.'} />
    <section className="list-surface">
      <ListViews label="Can Inventory views" options={tabs.map(label => ({ id: label, label }))} value={tab} onChange={onTab} />
      {history ? <>
        <div className="rate-controls"><select aria-label="Sale type" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">All sale types</option>{channels.map(c => <option key={c}>{c}</option>)}
        </select></div>
        {!periods.length && <p>No rates recorded for this sale type.</p>}
        {periods.map((rate, i) => <Breakdown key={rate.channel + rate.start} rate={rate}
          end={periods.slice(0, i).reverse().find(r => r.channel === rate.channel)?.start} />)}
      </> : <>
        <label className="rate-controls">Rates on<input type="date" min="1900-01-01" max="9999-12-31" value={date}
          onChange={e => setDate(e.target.value)} /></label>
        <div className="table-scroll"><table className="data-table rate-table">
          <thead className="table-header"><tr>{['Sale type', 'Model', 'Price', 'Per can', 'Effective from', ''].map(h => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>{channels.map(channel => {
            const rate = rateAt(rates, channel, date)
            return <tr key={channel} data-manual={!rate}><td><strong>{channel}</strong></td>
              <td>{rate ? rate.size === 1 ? 'Single can' : rate.size + '-pack' : 'Manual'}</td>
              <td>{rate ? pesos(rate.price) : '—'}</td><td>{rate ? perCan(rate) : '—'}</td>
              <td>{rate ? label(rate.start) : '—'}</td>
              <td><button className="button" disabled={!date} aria-label={(rate ? 'Change ' : 'Add ') + channel + ' rate'}
                onClick={() => setEditor({ channel, start: date, size: rate?.size ?? 1, price: rate?.price ?? 0,
                  costs: rate?.costs ?? {}, note: rate?.start === date ? rate.note : '' })}>
                {rate ? 'Change rate' : <><Plus size={14} /> Add rate</>}</button></td></tr>
          })}</tbody>
        </table></div>
      </>}
    </section>
    {editor && <RateEditor initial={editor} close={() => setEditor(undefined)} done={rate => {
      save(rate)
      setDate(rate.start)
      setEditor(undefined)
    }} />}
  </PageFrame>
}
