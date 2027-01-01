'use client'

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, LoaderCircle } from 'lucide-react'
import { ShellSkeleton } from '@/app/dashboard/skeleton'
import type { EventRecord } from './event-model'
import type { Order, Expense, StockChange } from './order-preview'
import type { Product, Rate, StoreRate } from './prices'

type Snapshot = {
  ledger: { stockHistory?: StockChange[], orders: Order[], expenses: Expense[], adjustments: { empty: number | null, ginger: number | null, strawberry: number | null } }
  events: EventRecord[]
  products?: Product[]
  rates?: Rate[]
  stores?: StoreRate[]
}

type Store = { data: Snapshot, save: (changes: Partial<Snapshot>) => void, email?: string, reset?: () => void }
const Local = createContext<Store | null>(null)
export const useWorkbook = () => useContext(Local)

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('boopcha-tracker-v1', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('preview')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })
}

async function load(db: IDBDatabase): Promise<Snapshot> {
  const saved = await new Promise<Snapshot | undefined>((resolve, reject) => {
    const read = db.transaction('preview').objectStore('preview').get('saved')
    read.onsuccess = () => resolve(read.result)
    read.onerror = () => reject(read.error)
  })
  if (saved) return saved
  const response = await fetch('/api/local-workbook', {
    cache: 'no-store', headers: { 'x-boopcha-preview': 'workbook' },
  })
  if (!response.ok) throw new Error('Seed unavailable')
  return response.json()
}

function SaveFeedback({ saving }: { saving: boolean }) {
  const [visible, setVisible] = useState(saving)
  useEffect(() => {
    if (saving) return
    const timer = window.setTimeout(() => setVisible(false), 950)
    return () => window.clearTimeout(timer)
  }, [saving])
  if (saving && !visible) setVisible(true)
  if (!visible) return null
  return <div className="save-feedback" role="status" aria-atomic="true" data-saving={saving}>
    {saving ? <LoaderCircle size={20} aria-hidden /> : <Check size={20} aria-hidden />}
    {saving ? 'Saving…' : 'Saved'}
  </div>
}

export function WorkbookPreview({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store | null | undefined>()
  const [writes, setWrites] = useState(0)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    let db: IDBDatabase | undefined
    async function start() {
      if (location.host !== '127.0.0.1:3000' || sessionStorage.getItem('boopcha-demo') === '1') {
        setStore(null)
        return
      }
      const connection = await openDatabase()
      if (!active) return connection.close()
      db = connection
      const data = await load(connection)
      if (!active) return
      function write(reset: boolean, changes?: Partial<Snapshot>) {
        const fail = () => setError('Local save failed. Keep this tab open and check browser storage.')
        try {
          const tx = connection.transaction('preview', 'readwrite')
          const records = tx.objectStore('preview')
          setWrites(count => count + 1)
          tx.onabort = fail
          tx.oncomplete = () => {
            setWrites(count => count - 1)
            if (reset) location.reload()
          }
          if (reset) records.delete('saved')
          else {
            const read = records.get('saved')
            read.onsuccess = () => records.put({ ...(read.result ?? data), ...changes }, 'saved')
          }
        } catch { fail() }
      }
      setStore({ data, save: changes => write(false, changes), reset: () => write(true) })
    }
    start().catch(() => { if (active) setError('Could not open the local tracker. Check the import file and browser storage, then reload.') })
    return () => { active = false; db?.close() }
  }, [])
  if (store === undefined) return error ? <p role="alert">{error}</p> : <ShellSkeleton />
  return <Local.Provider value={store}>
    {!error && <SaveFeedback saving={writes > 0} />}
    {error && <div className="workbook-error" role="alert">{error}</div>}
    {children}
  </Local.Provider>
}

// Persist committed state only. Unsubmitted edits belong to the sheet's draft.
export function useSavedState<K extends keyof Snapshot>(key: K, fallback: NonNullable<Snapshot[K]> | (() => NonNullable<Snapshot[K]>)) {
  const store = useWorkbook()
  const [value, setValue] = useState<NonNullable<Snapshot[K]>>(() =>
    store?.data[key] ?? (typeof fallback === 'function' ? fallback() : fallback))
  const previous = useRef(value)
  useEffect(() => {
    if (store && previous.current !== value) store.save({ [key]: value })
    previous.current = value
  }, [key, store, value])
  return [value, setValue] as const
}

export function WorkbookInfo() {
  const store = useWorkbook()
  if (!store?.reset) return null
  return <details className="workbook-info">
    <summary>Local workbook · Includes placeholders</summary>
    <p>Changes save in this browser. Imported order numbers follow sheet order. Undated rows use the first of the month, with April–May together in May. Daily charts use those dates.</p>
    <p>Historical orders start fulfilled with unspecified flavors. Unmarked sale types use Custom order. Missing prices show a highlighted ₱0. Totals include these placeholders until corrected. Stock counts and product rates are examples.</p>
    <p>The November event expense is counted only in Events. October event revenue is zero as recorded.</p>
    <button className="button" onClick={() => {
      if (confirm('Replace all saved workbook edits in this browser with the original import?')) store.reset?.()
    }}>Reset to original import</button>
  </details>
}

// The database stores missing amounts as null. Keep them distinguishable from
// confirmed zero even when the numeric sheet editor needs an initial value.
function hydrate(data: Snapshot) {
  for (const row of data.ledger.orders) {
    if (row.cost == null) { row.cost = 0; row.placeholder = true }
  }
  for (const row of data.ledger.expenses) {
    if (row.amount == null) { row.amount = 0; row.placeholder = true }
  }
  return data
}

function serialize(data: Snapshot) {
  const ledger = data.ledger
  return {
    ...data,
    ledger: {
      ...ledger,
      orders: ledger.orders.map(({ placeholder, ...row }) => ({ ...row, cost: placeholder ? null : row.cost })),
      expenses: ledger.expenses.map(({ placeholder, ...row }) => ({ ...row, amount: placeholder ? null : row.amount })),
    },
  }
}

export function LiveDashboard({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store>()
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    let pending = false
    const warn = (event: BeforeUnloadEvent) => {
      if (pending) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    async function open() {
      const result = await fetch('/api/ledger', { cache: 'no-store' })
      if (!active) return
      if (result.status === 401) return location.replace('/login')
      if (!result.ok) throw new Error()
      const record = await result.json()
      let revision: number = record.revision
      let data = hydrate(record.payload)
      let queued: Partial<Snapshot> = {}
      let writing = false
      let blocked = false
      async function flush() {
        if (writing || blocked) return
        writing = true
        try {
          while (Object.keys(queued).length) {
            data = { ...data, ...queued }
            queued = {}
            const response = await fetch('/api/ledger', {
              method: 'PUT', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ revision, payload: serialize(data) }),
            })
            if (!response.ok) throw new Error(String(response.status))
            revision++
          }
          pending = false
          setMessage('')
        } catch (error) {
          blocked = true
          setFailed(true)
          const code = error instanceof Error ? error.message : ''
          setMessage((code === '409' ? 'Another session updated this dashboard.' :
            code === '401' ? 'Your session expired.' : 'The server could not confirm the save.') +
            ' Changes are unsaved. Copy your edits before reloading.')
        } finally { writing = false }
      }
      if (active) setStore({ data, email: record.email, save(changes) {
        if (blocked) return
        pending = true
        setMessage('Saving…')
        Object.assign(queued, changes)
        // Coalesce all provider updates from one Save into one revision.
        queueMicrotask(flush)
      } })
    }
    open().catch(() => {
      if (active) setMessage('Dashboard unavailable. Reload to retry.')
    })
    return () => { active = false; window.removeEventListener('beforeunload', warn) }
  }, [])
  if (!store) return message ? <div role="alert" className="workbook-error">{message}</div> : <ShellSkeleton />
  return <Local.Provider value={store}>
    {failed ? <div className="workbook-error" role="alert">{message}</div>
      : <SaveFeedback saving={!!message} />}
    {children}
  </Local.Provider>
}
