import { useEffect, useRef, type ReactNode } from 'react'
import { cx } from '../../../components/cx'
import { Icon } from '../../../components/Icon'
import { isOverdue, type TaskFlags } from '../../domain/roadmapTemplate'
import type { TaskFields } from '../../domain/tasks'
import { Chip, PriorityChip, TaskRequirementChip, TaskStatusChip } from '../../ui/parts'
import { dayLabel } from './format'

/** Small pieces shared by My roadmap and the task page (docs/phase-2/stage-3-plan.md §5). */

/** The chips of a task: what kind it is, where it stands, and anything to look at. Each chip carries its text. */
export function TaskChips({ task, flags, today, showDue = true }: { task: TaskFields & { archivedAt: number | null }; flags: TaskFlags; today: string; showDue?: boolean }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <TaskRequirementChip requirement={task.requirement} />
      <TaskStatusChip status={task.status} />
      {task.priority && <PriorityChip priority={task.priority} />}
      {task.needsReview && (
        <Chip tone="amber" icon="alert">
          Needs review
        </Chip>
      )}
      {flags.changed && (
        <Chip tone="violet" icon="refresh">
          Changed in the checklist
        </Chip>
      )}
      {flags.removed && (
        <Chip tone="slate" icon="minusCircle">
          No longer in the checklist
        </Chip>
      )}
      {task.archivedAt !== null && (
        <Chip tone="slate" icon="archive">
          Archived
        </Chip>
      )}
      {showDue && task.dueDate && (
        <Chip tone={isOverdue(task, today) ? 'rose' : 'sky'} icon="calendar">
          {isOverdue(task, today) ? `Overdue: due ${dayLabel(task.dueDate)}` : `Due ${dayLabel(task.dueDate)}`}
        </Chip>
      )}
    </span>
  )
}

export interface Notice {
  tone: 'error' | 'info'
  text: string
}

/**
 * A message after an action: errors as an alert, news as a status message. If focus was lost while the action ran
 * (its button went away or was disabled), it comes here, so keyboard users carry on from where they were.
 */
export function NoticeLine({ notice, busy, className }: { notice: Notice | null; busy?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (busy || !notice) return
    const active = document.activeElement
    if (!active || active === document.body) ref.current?.focus()
  }, [busy, notice])
  return (
    <div ref={ref} tabIndex={-1} className={cx('outline-none', className)}>
      {notice?.tone === 'error' && (
        <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
          {notice.text}
        </p>
      )}
      <p
        role="status"
        className={cx(notice?.tone === 'info' && 'flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-200')}
      >
        {notice?.tone === 'info' && <Icon name="checkCircle" className="h-4 w-4 shrink-0" />}
        {notice?.tone === 'info' ? notice.text : ''}
      </p>
    </div>
  )
}

/** A box for a flag on a task, with what to do about it. */
export function FlagBox({ tone, icon, title, children }: { tone: 'amber' | 'violet' | 'slate'; icon: 'alert' | 'refresh' | 'minusCircle' | 'archive'; title: string; children: ReactNode }) {
  const tones = {
    amber: 'bg-amber-50 text-amber-950 ring-amber-200',
    violet: 'bg-violet-50 text-violet-950 ring-violet-200',
    slate: 'bg-slate-50 text-slate-900 ring-slate-200',
  }
  return (
    <div className={cx('space-y-2 rounded-xl p-3 text-sm ring-1 ring-inset', tones[tone])}>
      <p className="flex items-center gap-2 font-semibold">
        <Icon name={icon} className="h-4 w-4 shrink-0" />
        {title}
      </p>
      {children}
    </div>
  )
}
