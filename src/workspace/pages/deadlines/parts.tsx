import { Link } from 'react-router'
import { cx } from '../../../components/cx'
import type { DeadlineFields, DeadlineKind, DeadlineStatus } from '../../domain/deadlines'
import { closenessText, deadlineState, dueText, yourTimeText, type DueParts, type OfficialView } from '../../domain/deadlineView'
import { Chip } from '../../ui/parts'
import { KIND_CHIPS } from './kinds'
import type { LinkedItem } from './links'

/** Small pieces shared by My deadlines and a deadline's page (docs/phase-2/stage-4-plan.md §3). */

export function KindChip({ kind }: { kind: DeadlineKind }) {
  const chip = KIND_CHIPS[kind]
  return (
    <Chip tone={chip.tone} icon={chip.icon}>
      {chip.label}
    </Chip>
  )
}

export function StatusChip({ status }: { status: DeadlineStatus }) {
  if (status === 'completed')
    return (
      <Chip tone="emerald" icon="check">
        Done
      </Chip>
    )
  if (status === 'dismissed')
    return (
      <Chip tone="slate" className="line-through decoration-slate-400">
        Dismissed
      </Chip>
    )
  return null
}

/** The chips of a deadline: its kind, where it stands, and anything to look at. Each chip carries its text. */
export function DeadlineChips({ deadline, official, now }: { deadline: DeadlineFields; official: OfficialView; now: number }) {
  const close = closenessText(deadline, now)
  const state = deadlineState(deadline, now)
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <KindChip kind={deadline.kind} />
      <StatusChip status={deadline.status} />
      {close && (
        <Chip tone={state === 'passed' ? 'rose' : state === 'today' ? 'amber' : 'sky'} icon={state === 'passed' ? 'alert' : 'clock'}>
          {close}
        </Chip>
      )}
      {official.kind === 'changed' && (
        <Chip tone="violet" icon="refresh">
          Official date changed
        </Chip>
      )}
      {official.kind === 'removed' && (
        <Chip tone="slate" icon="minusCircle">
          No longer in the app’s timeline
        </Chip>
      )}
      {!deadline.reminderEnabled && deadline.status === 'active' && (
        <Chip tone="slate" icon="bell" className="line-through decoration-slate-400">
          No reminder
        </Chip>
      )}
    </span>
  )
}

/** When it is due, in its own zone, and on the person's clock when that reads differently. */
export function DueLines({ deadline, personZone, className }: { deadline: DueParts; personZone: string; className?: string }) {
  const yours = yourTimeText(deadline, personZone)
  return (
    <div className={className}>
      <p className="text-sm font-medium text-slate-900">{dueText(deadline)}</p>
      {yours && <p className="text-xs text-slate-600">{yours}</p>}
    </div>
  )
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** A tear-off calendar leaf with the deadline's month and day (in its own zone). Hidden from screen readers, which read the date as written. */
export function CalendarLeaf({ date, tone = 'brand', className }: { date: string; tone?: 'brand' | 'rose' | 'slate'; className?: string }) {
  const band = { brand: 'bg-brand-700', rose: 'bg-rose-600', slate: 'bg-slate-400' }[tone]
  return (
    <div aria-hidden="true" className={cx('w-12 shrink-0 self-start overflow-hidden rounded-xl bg-white text-center shadow-sm ring-1 ring-slate-200', className)}>
      <div className={`${band} py-0.5 text-[0.6875rem] font-semibold text-white`}>{MONTHS[Number(date.slice(5, 7)) - 1]}</div>
      <div className="py-1.5 text-lg leading-none font-bold text-slate-900 tabular-nums">{Number(date.slice(8, 10))}</div>
    </div>
  )
}

/** The task, document and university a deadline is linked to, each a link. */
export function LinkedList({ items, className }: { items: LinkedItem[]; className?: string }) {
  if (items.length === 0) return null
  return (
    <ul aria-label="Linked to" className={className ?? 'space-y-0.5 text-sm'}>
      {items.map((item) => (
        <li key={item.kind} className="min-w-0 break-words">
          <span className="text-slate-600">{item.kind}: </span>
          <Link to={item.to} className="font-medium text-brand-700 underline underline-offset-2">
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}
