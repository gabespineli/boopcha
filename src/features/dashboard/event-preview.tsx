'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { sampleEvents, type EventRecord } from './event-model'

const Events = createContext<{
  events: EventRecord[]
  save: (record: EventRecord) => void
} | null>(null)

export function EventPreviewProvider({ children }: { children: ReactNode }) {
  const [events, setEvents] = useState(sampleEvents)
  function save(record: EventRecord) {
    setEvents(current => [record, ...current.filter(item => item.id !== record.id)])
  }
  return <Events.Provider value={{ events, save }}>{children}</Events.Provider>
}

export function useEvents() {
  const value = useContext(Events)
  if (!value) throw new Error('Events require the dashboard layout.')
  return value
}
