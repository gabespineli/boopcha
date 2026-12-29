import { House, ReceiptText, Tags, Package, CalendarDays, Settings, UserRound, Bell } from 'lucide-react'

export const settingsPath = '/dashboard/settings'
export const dashboardSections = {
  overview: { name: 'Overview', path: '/dashboard', icon: House },
  sales: { name: 'Orders', path: '/dashboard/sales', icon: ReceiptText },
  events: { name: 'Events', path: '/dashboard/events', icon: CalendarDays },
  products: { name: 'Products', path: '/dashboard/products', icon: Tags },
  inventory: { name: 'Inventory', path: '/dashboard/inventory', icon: Package },
}

export const settingsSections = {
  general: { name: 'General', icon: Settings },
  account: { name: 'Account', icon: UserRound },
  inventory: { name: 'Stock alerts', icon: Bell },
}

type SettingsSection = keyof typeof settingsSections

export function settingsSection(value: string | null): SettingsSection {
  return value && Object.hasOwn(settingsSections, value) ? value as SettingsSection : 'general'
}

export function dashboardReturn(value: unknown) {
  if (typeof value !== 'string' || !/^\/dashboard(?:[/?#]|$)/.test(value)) return '/dashboard'
  try {
    const base = 'https://dashboard.invalid'
    const url = new URL(value, base)
    if (url.origin === base && (url.pathname === '/dashboard' || url.pathname.startsWith('/dashboard/')) &&
      url.pathname !== settingsPath && !url.pathname.startsWith(settingsPath + '/')) {
      return url.pathname + url.search + url.hash
    }
  } catch { /* Fall back to the dashboard for malformed destinations. */ }
  return '/dashboard'
}

export function settingsHref(section: SettingsSection, returnTo?: string | null, sessions?: string) {
  const params = new URLSearchParams()
  if (section !== 'general') params.set('section', section)
  if (returnTo) params.set('returnTo', dashboardReturn(returnTo))
  if (sessions) params.set('sessions', sessions)
  return settingsPath + (params.size ? '?' + params.toString() : '')
}
