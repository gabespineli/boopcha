import { ShellSkeleton } from './skeleton'
import './skeleton.css'
import { Suspense, type ReactNode } from 'react'
import { OrderPreviewProvider } from '@/features/dashboard/order-preview'
import { EventPreviewProvider } from '@/features/dashboard/event-preview'
import { PriceProvider } from '@/features/dashboard/prices'
import { DashboardShell } from '@/features/dashboard/shell'

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <DashboardShell email="Local preview">
        <EventPreviewProvider>
          <PriceProvider><OrderPreviewProvider>{children}</OrderPreviewProvider></PriceProvider>
        </EventPreviewProvider>
      </DashboardShell>
    </Suspense>
  )
}
