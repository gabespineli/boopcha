import '@fontsource-variable/inter/wght.css'
import './globals.css'
import type { ReactNode } from 'react'

export const metadata = {
  title: 'Boopcha Dashboard',
  applicationName: 'Boopcha',
  appleWebApp: { capable: true, title: 'Boopcha' },
  robots: { index: false },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en-PH"><body>{children}</body></html>
}
