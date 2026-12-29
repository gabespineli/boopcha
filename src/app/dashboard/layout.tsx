import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { ShellSkeleton } from './skeleton'
import './skeleton.css'
import { Suspense, type ReactNode } from 'react'
import { OrderPreviewProvider } from '@/features/dashboard/order-preview'
import { EventPreviewProvider } from '@/features/dashboard/event-preview'
import { PriceProvider } from '@/features/dashboard/prices'
import { LiveDashboard, WorkbookPreview } from '@/features/dashboard/workbook'
import { DashboardShell } from '@/features/dashboard/shell'

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const dashboard = (
    <DashboardShell email="Local preview">
      <EventPreviewProvider>
        <PriceProvider><OrderPreviewProvider>{children}</OrderPreviewProvider></PriceProvider>
      </EventPreviewProvider>
    </DashboardShell>
  )
  if (process.env.NODE_ENV === 'production') {
    const jar = await cookies()
    if (!jar.getAll().some(cookie => /^sb-[a-z]+-auth-token(\.\d+)?$/.test(cookie.name))) redirect('/login')
    return <Suspense fallback={<ShellSkeleton />}><LiveDashboard>{dashboard}</LiveDashboard></Suspense>
  }
  const local = process.env.NODE_ENV === 'development' && process.env.BOOPCHA_LOCAL_WORKBOOK === '1'
  return (
    <Suspense fallback={<ShellSkeleton />}>
      {local ? <WorkbookPreview>{dashboard}</WorkbookPreview> : dashboard}
    </Suspense>
  )
}
