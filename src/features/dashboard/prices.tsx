'use client'

import { createContext, useContext, type ReactNode } from 'react'
import { useSavedState, useWorkbook } from './workbook'
import { pesos, stock } from './sample'

export type CostItem = { group: 'Ingredients' | 'Packaging' | 'Production', name: string, qty: string, unit: string, price: string }
export type CostModel = { yield: string, items: CostItem[] }
export type Product = { id: string, name: string, image?: string, model?: CostModel }
const initialProducts: Product[] = stock.flatMap(item => item.group ? [{ id: item.group, name: item.name }] : [])


export const channels = ['Retail', 'Wholesale', 'Consignment'] as const
export const components = ['Empty can', 'Ingredients', 'Packaging', 'Labor', 'Other'] as const
export type Rate = {
  productId: string
  channel: string
  start: string
  size: number
  price: number
  costs: Partial<Record<typeof components[number], number>>
  note: string
}

const costs = { 'Empty can': 2000, Ingredients: 3500, Packaging: 1000, Labor: 1500, Other: 500 }
const sampleRates: Omit<Rate, 'productId'>[] = [
  { channel: 'Retail', start: '2026-10-01', size: 1, price: 13000, costs,
    note: 'Introductory retail price.' },
  { channel: 'Retail', start: '2026-11-01', size: 1, price: 14000, costs: { ...costs, Ingredients: 4000 },
    note: 'Adjusted for higher ingredient costs.' },
  { channel: 'Wholesale', start: '2026-10-01', size: 1, price: 11500, costs,
    note: 'Bulk orders priced per can.' },
  { channel: 'Custom order', start: '2026-10-01', size: 1, price: 13500, costs: {},
    note: 'Starting price for custom quotes.' },
]

export function rateAt(rates: Rate[], productId: string, channel: string, date: string) {
  let latest: Rate | undefined
  for (const rate of rates) {
    if (rate.productId !== productId || rate.channel !== channel || rate.start > date) continue
    if (!latest || latest.start < rate.start) latest = rate
  }
  return latest
}

export type StoreRate = { name: string, channel: 'Wholesale' | 'Consignment', price?: number, prices?: Record<string, number> }

// Older store contracts used a single price for the two original drinks.
export function storePrices(store: StoreRate): Record<string, number> {
  return store.prices ?? (store.price === undefined ? {} : { strawberry: store.price, ginger: store.price })
}
export const storeKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()

export function storeRate(stores: StoreRate[], name: string, channel: string) {
  return stores.find(s => s.channel === channel && storeKey(s.name) === storeKey(name))
}

type Split = { strawberry: number, ginger: number }
type Quote = { total: number | null, hint: string, amounts?: Split }

export function quoteOrder(rates: Rate[], channel: string, date: string, counts: Split, quantity: number, fixed?: StoreRate): Quote {
  const prices = fixed && storePrices(fixed)
  const resolve = (id: string) => prices?.[id] !== undefined
    ? { size: 1, price: prices[id] }
    : rateAt(rates, id, channel, date)
  const strawberry = resolve('strawberry')
  const ginger = resolve('ginger')
  const unspecified = !counts.strawberry && !counts.ginger
  if (unspecified && (strawberry?.price !== ginger?.price || strawberry?.size !== ginger?.size)) {
    return { total: null, hint: 'Choose flavors or enter a total' }
  }
  const lines = [
    { id: 'strawberry', name: 'Strawberry', rate: strawberry, count: unspecified ? quantity : counts.strawberry },
    { id: 'ginger', name: 'Ginger', rate: ginger, count: counts.ginger },
  ] as const
  const amounts = { strawberry: 0, ginger: 0 }
  const hints: string[] = []
  for (const { id, name, rate, count } of lines) {
    if (!count && !(unspecified && id === 'strawberry')) continue
    const prefix = unspecified ? '' : name + ' · '
    if (!rate) return { total: null, hint: prefix + 'No rate for this date and sale type' }
    if (count % rate.size) return { total: null, hint: prefix + 'Partial pack of ' + rate.size }
    amounts[id] = count / rate.size * rate.price
    hints.push(unspecified ? pesos(rate.price) + (rate.size === 1 ? ' per can' : ' per pack of ' + rate.size)
      : name + ' ' + pesos(amounts[id]))
  }
  const total = amounts.strawberry + amounts.ginger
  if (total > 99999999999) return { total: null, hint: 'Outside price range' }
  return { total: quantity ? total : null, hint: hints.join(' + '), amounts: unspecified ? undefined : amounts }
}

const Prices = createContext<{
  stores: StoreRate[]
  setStores: (stores: StoreRate[]) => void
  products: Product[]
  rates: Rate[]
  save: (rate: Rate) => void
  addProduct: (product: Product) => void
  saveModel: (id: string, model: CostModel) => void
  setImage: (id: string, image?: string) => void
} | null>(null)

export function PriceProvider({ children }: { children: ReactNode }) {
  const workbook = useWorkbook()
  const [stores, setStores] = useSavedState('stores', () => {
    // The private preview predates the hosted store import. Mirror its labeled entries locally.
    if (process.env.NODE_ENV !== 'development' || !workbook || workbook.email) return []
    const result: StoreRate[] = []
    for (const { customer, channel, note, cost, quantity } of workbook.data.ledger.orders) {
      if (channel !== 'Wholesale' && channel !== 'Consignment') continue
      const explicit = note?.match(/(\d+(?:\.\d+)?)\s*\/\s*can/i)
      const price = explicit ? Math.round(Number(explicit[1]) * 100) : Math.round(cost / quantity)
      if (price > 0 && Number.isSafeInteger(price) && !storeRate(result, customer, channel)) {
        result.push({ name: customer.trim(), channel, price })
      }
    }
    return result
  })
  const [products, setProducts] = useSavedState('products', initialProducts)
  const [rates, setRates] = useSavedState('rates', () => initialProducts.flatMap(product =>
    sampleRates.map(rate => ({ ...rate, productId: product.id }))))
  function save(rate: Rate) {
    setRates(current => [rate, ...current.filter(r =>
      r.productId !== rate.productId || r.channel !== rate.channel || r.start !== rate.start)])
  }
  function addProduct(product: Product) {
    setProducts(current => [product, ...current])
  }
  function setImage(id: string, image?: string) {
    setProducts(current => current.map(product => product.id === id ? { ...product, image } : product))
  }
  function saveModel(id: string, model: CostModel) {
    setProducts(current => current.map(product => product.id === id ? { ...product, model } : product))
  }
  return <Prices.Provider value={{ saveModel, stores, setStores, products, rates, save, addProduct, setImage }}>{children}</Prices.Provider>
}

export function usePrices() {
  const value = useContext(Prices)
  if (!value) throw new Error('Missing PriceProvider')
  return value
}
