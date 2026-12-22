import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from '../../../components/cx'
import { Icon } from '../../../components/Icon'
import { Card } from '../../../components/ui'

/** Building blocks shared by the dashboard's sections (docs/phase-2/stage-2-plan.md §6). */

/** One dashboard section: a card with its heading (`headingProps` makes the heading a focus target). */
export function SectionCard({ title, headingProps, children }: { title: string; headingProps?: Record<string, string | number>; children: ReactNode }) {
  return (
    <Card className="space-y-3">
      <h2 className="text-lg font-semibold text-slate-900 outline-none" {...headingProps}>
        {title}
      </h2>
      {children}
    </Card>
  )
}

/** A link inside a section, tall enough to tap on a phone. */
export function TextLink({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  return (
    <Link to={to} className={cx('inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 underline-offset-2 hover:underline', className)}>
      {children}
      <Icon name="chevronRight" className="h-4 w-4 shrink-0" />
    </Link>
  )
}
