import { useEffect, useRef, useState } from 'react'

const batch = 30

// Keep complete groups for subtotals. Closed months don't consume the row budget.
export function useRowWindow<T>(groups: [string, T[]][], closed: string[], key: string, enabled = true) {
  const [page, setPage] = useState({ key, limit: batch })
  if (page.key !== key) setPage({ key, limit: batch })
  let remaining = enabled ? page.limit : Infinity
  const sections = []
  let more = false
  for (const [group, items] of groups) {
    if (remaining <= 0) {
      more = true
      break
    }
    sections.push({ group, items, shown: items.slice(0, remaining) })
    if (!closed.includes(group)) remaining -= items.length
    if (remaining < 0) more = true
  }

  const marker = useRef<HTMLButtonElement>(null)
  function loadMore() {
    setPage(current => ({ ...current, limit: current.limit + batch }))
  }
  useEffect(() => {
    const target = marker.current
    if (!target || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect()
        loadMore()
      }
    })
    observer.observe(target)
    return () => observer.disconnect()
  }, [more, page])

  const loader = more && <button className="button load-rows" ref={marker} onClick={loadMore}>Load more rows</button>
  return { sections, loader }
}
