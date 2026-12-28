import type { Expense, Order } from './order-preview'

export function regularTotals(orders: Order[], expenses: Expense[]) {
  const days = new Map<string, { date: string, sales: number, quantity: number, expenses: number }>()
  function day(date: string) {
    const row = days.get(date) ?? { date, sales: 0, quantity: 0, expenses: 0 }
    days.set(date, row)
    return row
  }
  for (const order of orders) {
    const row = day(order.date)
    row.sales += order.cost
    row.quantity += order.quantity
  }
  for (const expense of expenses) day(expense.date).expenses += expense.amount
  return days
}

const dateLabel = new Intl.DateTimeFormat('en-PH', {
  month: 'short', day: 'numeric', timeZone: 'Asia/Manila',
})

export function chartDays(orders: Order[], expenses: Expense[]) {
  const totals = regularTotals(orders, expenses)
  const end = Array.from(totals.keys()).sort().at(-1)!
  return Array.from({ length: 60 }, (_, i) => {
    const date = new Date(end)
    date.setUTCDate(date.getUTCDate() + i - 59)
    const key = date.toISOString().slice(0, 10)
    const { sales, expenses } = totals.get(key) ?? { sales: 0, expenses: 0 }
    return { date: key, label: dateLabel.format(date), sales, expenses, result: sales - expenses }
  })
}
