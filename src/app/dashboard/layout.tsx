import { Suspense, type ReactNode } from 'react'
import { OrderPreviewProvider } from '@/features/dashboard/order-preview'
import { EventPreviewProvider } from '@/features/dashboard/event-preview'
import { PriceProvider } from '@/features/dashboard/prices'
import { DashboardShell } from '@/features/dashboard/shell'

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p role="status">Loading dashboard…</p>}>
      <DashboardShell email="Local preview">
        <OrderPreviewProvider>
          <PriceProvider><EventPreviewProvider>{children}</EventPreviewProvider></PriceProvider>
        </OrderPreviewProvider>
      </DashboardShell>
    </Suspense>
  )
}
