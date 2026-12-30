'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { settingsSection, settingsSections } from '@/features/dashboard/navigation'
import { PageFrame } from '@/features/dashboard/page-frame'
import { WorkbookInfo, useWorkbook } from '@/features/dashboard/workbook'
import { stock } from '@/features/dashboard/sample'

const details = {
  general: [['Business name', 'Boopcha'], ['Currency', 'Philippine peso (PHP)'], ['Time zone', 'Asia/Manila']],
  account: [['Access', 'Local preview'], ['Sign-in', 'Unavailable in this preview']],
  inventory: stock.map(s => [s.name, s.threshold + ' cans']),
}

export default function Settings() {
  const email = useWorkbook()?.email
  const section = settingsSection(useSearchParams().get('section'))
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [section])
  return (
    <PageFrame className="settings-page">
      <h1 id="settings-heading" ref={heading} tabIndex={-1}>{settingsSections[section].name}</h1>
      <dl className="settings-summary">
        {(email && section === 'account' ? [['Administrator', email]] : details[section]).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {section === 'account' && <WorkbookInfo />}
      {email && section === 'account' && <form action="/auth/login" method="post">
        <button className="button" name="action" value="logout">Sign out</button>
      </form>}
    </PageFrame>
  )
}
