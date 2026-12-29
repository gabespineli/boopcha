// Synthetic preview only. Financial amounts are integer centavos.
const currency = new Intl.NumberFormat('en-PH', {
  currency: 'PHP', style: 'currency', minimumFractionDigits: 0, maximumFractionDigits: 2,
})
const fractional = new Intl.NumberFormat('en-PH', { currency: 'PHP', style: 'currency', minimumFractionDigits: 2 })
export const pesos = (amount: number) => (amount % 100 ? fractional : currency).format(amount / 100)

const dateLabel = new Intl.DateTimeFormat('en-PH', {
  month: 'short', day: 'numeric', timeZone: 'Asia/Manila',
})
const counts = [12, 19, 13, 24, 17, 21, 30, 15, 22, 19, 29, 26, 32, 39]
const costs = [480, 640, 370, 1100, 790, 650, 1230, 600, 900, 640, 940, 1150, 840, 1390]
const channels = ['Retail', 'Wholesale', 'Custom order']
const categories = ['Packaging', 'Ingredients', 'Labor', 'Supplies']

export const activity = Array.from({ length: 60 }, (_, i) => {
  const date = new Date(Date.UTC(2026, 11, 28 - 59 + i))
  const quantity = counts[i % counts.length]
  const sales = quantity * [14000, 11500, 13500][i % 3]
  const expenses = costs[i % costs.length] * 100
  return {
    date: date.toISOString().slice(0, 10), label: dateLabel.format(date), month: date.toISOString().slice(0, 7),
    channel: channels[i % channels.length], category: categories[i % categories.length],
    quantity, sales, expenses, result: sales - expenses,
  }
})

const customers = ['Maple Café', 'Luna D.', 'Sunroom Studio', 'Sage R.', 'Orchard Pantry', 'Rio A.', 'Juniper Kitchen', 'Sienna T.']

// Split the last sample day across three orders without changing the overview totals.
export const sampleOrders = activity.flatMap((day, i) => {
  const splits = i === activity.length - 1 ? [8, 12, 4] : [day.quantity]
  return splits.map((quantity, j) => {
    const id = 982 + i + j
    const strawberry = id === 1042 ? 8 : id === 1043 ? 4 : Math.ceil(quantity / 2)
    const unitPrice = day.sales / day.quantity
    return {
      amounts: { strawberry: strawberry * unitPrice, ginger: (quantity - strawberry) * unitPrice },
      id, note: '', customer: customers[id % customers.length], date: day.date, month: day.month,
      quantity, cost: day.sales * quantity / day.quantity, channel: day.channel,
      strawberry, ginger: quantity - strawberry,
      paid: id % 5 !== 0 && id !== 1043, fulfilled: id < 1042,
    }
  })
}).reverse()

export const eventHolds = [
  { source: 'New Year Market', type: 'Event', strawberry: 12, ginger: 8 },
]

export const stock = [
  { name: 'Empty cans', group: null, count: 84, threshold: 100 },
  { name: 'Strawberry Hibiscus', group: 'strawberry', count: 62, threshold: 30 },
  { name: 'Ginger Lemon', group: 'ginger', count: 36, threshold: 30 },
] as const
