import type { Expense, Order } from './order-preview'

// The source tracker reports April and May together, with no daily split.
export const combinedPeriod = '2026-04/05'
export function periodKey(date: string) {
  return date === combinedPeriod ? date : date.slice(0, 7)
}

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
  const totals = regularTotals(orders.filter(row => row.date.length === 10 && row.date !== combinedPeriod),
    expenses.filter(row => row.date.length === 10))
  const end = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Manila' }).format(new Date())
  return Array.from({ length: 60 }, (_, i) => {
    const date = new Date(end)
    date.setUTCDate(date.getUTCDate() + i - 59)
    const key = date.toISOString().slice(0, 10)
    const { sales, expenses } = totals.get(key) ?? { sales: 0, expenses: 0 }
    return { date: key, label: dateLabel.format(date), sales, expenses, result: sales - expenses }
  })
}
