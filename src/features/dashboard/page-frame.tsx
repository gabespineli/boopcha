import type { ReactNode } from 'react'

export function PageFrame({
  children,
  width = 'standard',
  className,
}: {
  children: ReactNode
  width?: 'standard' | 'wide' | 'preview'
  className?: string
}) {
  return (
    <div
      className={['page-frame', `page-frame--${width}`, className]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  )
}

export function PageHeader({
  heading,
  actions,
  variant = 'list',
}: {
  heading: ReactNode
  actions?: ReactNode
  variant?: 'list' | 'record'
}) {
  return (
    <header className={variant === 'record' ? 'record-header' : 'page-heading'}>
      <div className={variant === 'record' ? 'record-heading' : undefined}>
        {heading}
      </div>
      {actions && (
        <div
          className={
            variant === 'record' ? 'record-actions' : 'heading-actions'
          }
        >
          {actions}
        </div>
      )}
    </header>
  )
}
