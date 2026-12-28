'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowLeft,
  ChevronDown,
  CircleUserRound,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { dashboardReturn, dashboardSections, settingsHref, settingsPath, settingsSection, settingsSections } from './navigation'

export function DashboardShell({ children, email }: { children: ReactNode; email: string }) {
  const pathname = usePathname()
  const router = useRouter()
  const search = useSearchParams()
  const inSettings = pathname === settingsPath
  const section = settingsSection(search.get('section'))
  const returnTo = dashboardReturn(search.get('returnTo'))
  const origin = inSettings ? returnTo : pathname + (search.size ? '?' + search.toString() : '')
  const main = useRef<HTMLElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const sidebarToggle = useRef<HTMLButtonElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const compactSidebar = sidebarCollapsed || inSettings
  const previousSettings = useRef(inSettings)
  const sidebarToggleLabel = sidebarCollapsed
    ? 'Expand sidebar'
    : 'Collapse sidebar'

  useEffect(() => {
    if (main.current) main.current.scrollTop = 0
    if (previousSettings.current && !inSettings) main.current?.focus({ preventScroll: true })
    previousSettings.current = inSettings
  }, [pathname, inSettings, section])

  useEffect(() => {
    if (inSettings && !search.has('section') && location.hash === '#account') {
      router.replace(settingsHref('account', search.get('returnTo'), search.get('sessions') ?? undefined))
    }
  }, [inSettings, router, search])

  useEffect(() => {
    function handleSidebarShortcut(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.altKey ||
        event.shiftKey ||
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== 'b' ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable ||
            event.target.closest('input, textarea, select, [role="textbox"]'))) ||
        !sidebarToggle.current?.getClientRects().length
      ) {
        return
      }

      event.preventDefault()
      setSidebarCollapsed((collapsed) => !collapsed)
    }

    window.addEventListener('keydown', handleSidebarShortcut)
    return () => window.removeEventListener('keydown', handleSidebarShortcut)
  }, [])

  function closeMenu() {
    if (menuOpen) menuButton.current?.focus()
    setMenuOpen(false)
  }

  return (
    <div className="app-shell" data-sidebar-collapsed={compactSidebar} data-settings={inSettings}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <aside
        className="sidebar"
        data-expanded={menuOpen}
        onKeyDown={(event) => {
          if (
            event.key === 'Escape' &&
            menuOpen &&
            !event.currentTarget.querySelector(':popover-open')
          ) closeMenu()
        }}
      >
        <div className="sidebar-heading">
          <Link
            className="brand"
            href="/dashboard"
            aria-label="Boopcha dashboard"
            onClick={closeMenu}
          >
            <Image className="brand-mark" src="/boopcha.png" width={64} height={64} alt="" loading="eager" />
          </Link>
          <button
            type="button"
            ref={sidebarToggle}
            hidden={inSettings}
            className="sidebar-toggle"
            aria-label={sidebarToggleLabel}
            aria-expanded={!sidebarCollapsed}
            aria-controls="dashboard-navigation"
            aria-keyshortcuts="Control+B Meta+B"
            title={sidebarToggleLabel + ' (Ctrl/⌘+B)'}
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            {sidebarCollapsed ? (
              <>
                <Image className="sidebar-toggle-brand brand-mark" src="/boopcha.png" width={64} height={64} alt="" loading="eager" />
                <PanelLeftOpen className="sidebar-expand-icon" size={18} aria-hidden="true" />
              </>
            ) : (
              <PanelLeftClose size={18} aria-hidden="true" />
            )}
          </button>
          {!inSettings && <span className="mobile-demo">Sample data</span>}
          <button
            type="button"
            ref={menuButton}
            className="mobile-menu"
            aria-expanded={menuOpen}
            aria-controls="dashboard-navigation"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Menu size={16} aria-hidden="true" /> Menu{' '}
            <ChevronDown size={13} aria-hidden="true" />
          </button>
        </div>
        <nav
          className="navigation-links"
          id="dashboard-navigation"
          aria-label="Dashboard"
        >
          {Object.values(dashboardSections).map(
            ({ path, name, icon: Icon }) => {
              const active = pathname === path || (path !== '/dashboard' && pathname.startsWith(path + '/'))
              return (
                <Link key={path}
                    href={path}
                    aria-label={name}
                    title={compactSidebar ? name : undefined}
                    className="nav-link"
                    aria-current={active ? 'page' : undefined}
                    onClick={closeMenu}
                  >
                    <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                    <span>{name}</span>
                  </Link>
              )
            },
          )}
          <button
            type="button"
            className="nav-link sidebar-account"
            aria-label="Account"
            title={compactSidebar ? 'Account' : undefined}
            popoverTarget="dashboard-account"
          >
            <CircleUserRound size={17} strokeWidth={1.8} aria-hidden="true" />
            <span>Account</span>
          </button>
          <div
            id="dashboard-account"
            className="account-popover"
            popover="auto"
            role="group"
            aria-label="Account"
          >
            <p className="account-email">{email}</p>
            <Link className="account-logout" href={settingsHref('account', origin)} replace={inSettings}
              onClick={(event) => {
                event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()
                closeMenu()
                if (inSettings && section === 'account') document.getElementById('settings-heading')?.focus()
              }}>
              <CircleUserRound size={16} /> Manage account
            </Link>
          </div>
        </nav>
      </aside>
      <aside className="settings-sidebar" inert={!inSettings} aria-hidden={!inSettings}>
        <div className="settings-sidebar-inner">
          <Link className="settings-back" href={returnTo} replace>
            <ArrowLeft size={17} aria-hidden="true" /> Back to dashboard
          </Link>
          <p className="settings-sidebar-title">Settings</p>
          <nav className="settings-navigation" aria-label="Settings">
            {Object.entries(settingsSections).map(([key, { name, icon: Icon }]) => (
              <Link key={key} className="nav-link" href={settingsHref(settingsSection(key), search.get('returnTo'))}
                replace aria-current={key === section ? 'page' : undefined}>
                <Icon size={16} aria-hidden="true" /> {name}
              </Link>
            ))}
          </nav>
        </div>
      </aside>
      <main ref={main} id="main-content" className="main-content" tabIndex={-1}>
        {children}
      </main>
      {!inSettings && !menuOpen && (
        <nav className="mobile-sections" aria-label="Quick navigation">
          {Object.entries(dashboardSections).map(([key, { path, name, icon: Icon }]) => (
            <Link key={path} href={path} aria-label={name} aria-current={pathname === path ? 'page' : undefined}>
              <Icon size={19} aria-hidden="true" />
              {key === 'inventory' ? 'Inventory' : key === 'sales' ? 'Sales' : name}
            </Link>
          ))}
        </nav>
      )}
    </div>
  )
}
