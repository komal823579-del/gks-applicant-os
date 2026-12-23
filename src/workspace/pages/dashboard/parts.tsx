import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from '../../../components/cx'
import { Icon } from '../../../components/Icon'
import { Button } from '../../../components/ui'

/** Building blocks shared by the dashboard's sections (docs/phase-2/stage-2-plan.md §6, stage-3-plan.md §7). */

/** A link inside a section, tall enough to tap on a phone. */
export function TextLink({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  return (
    <Link to={to} className={cx('inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 underline-offset-2 hover:underline', className)}>
      {children}
      <Icon name="chevronRight" className="h-4 w-4 shrink-0" />
    </Link>
  )
}

/** "Opening …" while one part of the dashboard is read. */
export function LoadingLine({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
      <Icon name="clock" className="h-4 w-4 shrink-0 text-brand-700" />
      {children}
    </p>
  )
}

/** A part of the dashboard that could not be read: why, and "Try again". The rest of the dashboard stays usable. */
export function RetryPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="space-y-3">
      <p role="alert" className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
        <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{message}</span>
      </p>
      <Button variant="secondary" onClick={onRetry} className="w-full sm:w-auto">
        <Icon name="refresh" className="h-4 w-4" />
        Try again
      </Button>
    </div>
  )
}
