'use client'

import { usePathname } from 'next/navigation'

function Lines({ count }: { count: number }) {
  return Array.from({ length: count }, (_, index) => (
    <div key={index} className="sk-line"><i /><i /><i /><i /></div>
  ))
}

export function DashboardSkeleton({ view }: { view: string }) {
  const table = view === 'sales' || view === 'inventory'
  return <div role="status" className="page-frame page-frame--wide">
    <span className="sr-only">Loading {view === 'sales' ? 'orders' : view}…</span>
    <div className="sk-page" aria-hidden="true">
      {view !== 'overview' && <div className="sk-heading">
        <div><i /><i /></div>
        {view !== 'settings' && view !== 'inventory' && <i />}
      </div>}
      {table && <div className="sk-tabs"><i /><i />{view === 'sales' && <i />}</div>}
      {(table || view === 'events') && <div className="sk-search"><i /><i /></div>}
      {table && <div className="sk-sheet"><Lines count={view === 'inventory' ? 4 : 14} /></div>}
      {view === 'events' && [0, 1, 2].map(index => <div key={index} className="sk-card">
        <div className="sk-line"><i /><i /><i /></div>
        <div className="sk-metrics"><i /><i /><i /></div>
        <Lines count={index ? 1 : 4} />
      </div>)}
      {view === 'products' && <div className="sk-grid">{[0, 1].map(index =>
        <div key={index} className="sk-card">
          <div className="sk-product"><i /><div><i /><i /><i /></div></div>
          <Lines count={5} />
        </div>)}</div>}
      {view === 'settings' && <div className="sk-card"><Lines count={3} /></div>}
      {view === 'overview' && <>
        <div className="sk-card">
          <div className="sk-metrics"><i /><i /><i /></div>
          <div className="sk-chart" />
          <div className="sk-tabs"><i /><i /></div>
        </div>
        <div className="sk-grid"><Lines count={3} /></div>
      </>}
    </div>
  </div>
}

export function ShellSkeleton() {
  const path = usePathname()
  const view = path.split('/')[2] || 'overview'
  return <div className="app-shell" data-sidebar-collapsed="false">
    <div className="sidebar sk-nav" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
    <div className="main-content"><DashboardSkeleton view={view} /></div>
  </div>
}
