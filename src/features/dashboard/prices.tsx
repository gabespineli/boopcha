'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'

export const channels = ['Retail', 'Wholesale', 'Consignment', 'Custom order']
export const components = ['Empty can', 'Ingredients', 'Packaging', 'Labor', 'Other'] as const
export type Rate = {
  channel: string
  start: string
  size: number
  price: number
  costs: Partial<Record<typeof components[number], number>>
  note: string
}

const costs = { 'Empty can': 2000, Ingredients: 3500, Packaging: 1000, Labor: 1500, Other: 500 }
const sampleRates: Rate[] = [
  { channel: 'Retail', start: '2026-10-01', size: 1, price: 13000, costs,
    note: 'Introductory retail price.' },
  { channel: 'Retail', start: '2026-11-01', size: 1, price: 14000, costs: { ...costs, Ingredients: 4000 },
    note: 'Adjusted for higher ingredient costs.' },
  { channel: 'Wholesale', start: '2026-10-01', size: 1, price: 11500, costs,
    note: 'Bulk orders priced per can.' },
  { channel: 'Custom order', start: '2026-10-01', size: 1, price: 13500, costs: {},
    note: 'Starting price for custom quotes.' },
]

export function rateAt(rates: Rate[], channel: string, date: string) {
  return rates.filter(r => r.channel === channel && r.start <= date)
    .sort((a, b) => b.start.localeCompare(a.start))[0] as Rate | undefined
}

export function quote(rate: Rate | undefined, quantity: number) {
  if (!rate || !Number.isInteger(quantity) || quantity <= 0 || quantity % rate.size) return null
  const total = quantity / rate.size * rate.price
  return total <= 99999999999 ? total : null
}

const Prices = createContext<{ rates: Rate[], save: (rate: Rate) => void } | null>(null)

export function PriceProvider({ children }: { children: ReactNode }) {
  const [rates, setRates] = useState(sampleRates)
  function save(rate: Rate) {
    setRates(current => [rate, ...current.filter(r => r.channel !== rate.channel || r.start !== rate.start)])
  }
  return <Prices.Provider value={{ rates, save }}>{children}</Prices.Provider>
}

export function usePrices() {
  const value = useContext(Prices)
  if (!value) throw new Error('Missing PriceProvider')
  return value
}
