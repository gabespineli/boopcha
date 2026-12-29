export type EventLine = { label: string, amount: number }
export type EventRecord = {
  id: string
  name: string
  date: string
  end: string
  cans: number | null
  costs: EventLine[]
  income: EventLine[]
}

export function subtotal(lines: EventLine[]) {
  return lines.length ? lines.reduce((sum, line) => sum + line.amount, 0) : null
}

export function eventTotals(event: EventRecord) {
  const expenses = subtotal(event.costs)
  const revenue = subtotal(event.income)
  const result = expenses === null || revenue === null ? null : revenue - expenses
  return { expenses, revenue, result }
}

const dateFormat = new Intl.DateTimeFormat('en-PH', {
  timeZone: 'Asia/Manila', year: 'numeric', month: 'short', day: 'numeric',
})
export function eventDate(event: EventRecord) {
  if (event.date.length === 7) return event.date
  return event.end
    ? dateFormat.formatRange(new Date(event.date), new Date(event.end)).replace(/\s+/g, ' ')
    : dateFormat.format(new Date(event.date))
}

// Synthetic examples in centavos. A can count is never added to income.
export const sampleEvents: EventRecord[] = [
  {
    id: 'winter', name: 'Winter Market', date: '2026-12-19', end: '2026-12-20', cans: 90,
    costs: [
      { label: 'Registration fee', amount: 350000 },
      { label: 'Transportation', amount: 125000 },
      { label: 'Cups', amount: 90000 },
      { label: 'Stickers', amount: 60000 },
    ],
    income: [{ label: 'Can sales', amount: 1260000 }, { label: 'Cup sales', amount: 220000 }],
  },
  {
    id: 'sunday', name: 'Sunday Pop-up', date: '2026-12-06', end: '', cans: 60,
    costs: [{ label: 'Registration fee', amount: 250000 }, { label: 'Food', amount: 90000 }],
    income: [{ label: 'Can sales', amount: 870000 }],
  },
  {
    id: 'makers', name: 'Makers Fair', date: '2026-11-21', end: '', cans: 0,
    costs: [{ label: 'Booth rental', amount: 800000 }, { label: 'Supplies', amount: 150000 }],
    income: [{ label: 'Cup sales', amount: 920000 }],
  },
  {
    id: 'weekend', name: 'Weekend Bazaar', date: '2026-11-08', end: '', cans: 80,
    costs: [{ label: 'Booth rental', amount: 480000 }, { label: 'Transportation', amount: 88000 }],
    income: [{ label: 'Can sales', amount: 1120000 }, { label: 'Cup sales', amount: 120000 }],
  },
]
