'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { useSavedState } from './workbook'
import { sampleEvents, subtotal, type EventRecord, type EventLine } from './event-model'
import { cents } from './amount'

export type Item = { id: string, label: string, amount: string }
export type EventDraft = Omit<EventRecord, 'cans' | 'income' | 'costs'> & {
  cans: string, income: Item[], costs: Item[]
}

export function toDraft(record: EventRecord): EventDraft {
  const items = (lines: EventLine[]) => lines.map((line, i) => ({
    id: String(i), label: line.label, amount: String(line.amount / 100),
  }))
  return { ...record, cans: String(record.cans ?? ''), income: items(record.income), costs: items(record.costs) }
}

export function parseEvent(draft: EventDraft) {
  function parse(lines: Item[]) {
    const result: EventLine[] = []
    for (const line of lines) {
      const amount = cents(line.amount)
      if (amount === null || !line.label.trim()) return null
      result.push({ label: line.label.trim(), amount })
    }
    return result
  }
  const income = parse(draft.income), costs = parse(draft.costs)
  const revenue = income && subtotal(income), expenses = costs && subtotal(costs)
  const result = revenue === null || expenses === null ? null : revenue - expenses
  const error = !draft.name.trim() ? 'Enter an event name.'
    : !draft.date || (draft.end && draft.end < draft.date) ? 'Check the start and end dates.'
    : !/^\d{0,9}$/.test(draft.cans) ? 'Enter a whole can count up to 999,999,999.'
    : !income || !costs ? 'Each item needs a description and a nonnegative amount with up to two decimal places.'
    : ''
  const record = error || !income || !costs ? null : {
    ...draft, name: draft.name.trim(), cans: draft.cans ? Number(draft.cans) : null, income, costs,
  }
  return { record, error, revenue, expenses, result }
}

const Events = createContext<{
  events: EventRecord[]
  drafts: Record<string, EventDraft>
  save: (record: EventRecord) => void
  update: (draft: EventDraft) => void
  dirty: boolean
  invalid: boolean
  commit: () => void
  discard: () => void
} | null>(null)

export function EventPreviewProvider({ children }: { children: ReactNode }) {
  const [events, setEvents] = useSavedState('events', sampleEvents)
  const [drafts, setDrafts] = useState<Record<string, EventDraft>>({})
  const changes = Object.values(drafts).map(draft => parseEvent(draft).record)
  const invalid = changes.some(record => !record)
  function save(record: EventRecord) {
    setEvents(current => [record, ...current.filter(item => item.id !== record.id)])
  }
  function update(draft: EventDraft) {
    setDrafts(current => ({ ...current, [draft.id]: draft }))
  }
  function discard() { setDrafts({}) }
  function commit() {
    if (invalid || !changes.length) return
    setEvents(current => current.map(event => changes.find(record => record?.id === event.id) ?? event))
    discard()
  }
  return <Events.Provider value={{ events, drafts, save, update, dirty: !!changes.length, invalid, commit, discard }}>
    {children}
  </Events.Provider>
}

export function useEvents() {
  const value = useContext(Events)
  if (!value) throw new Error('Events require the dashboard layout.')
  return value
}
