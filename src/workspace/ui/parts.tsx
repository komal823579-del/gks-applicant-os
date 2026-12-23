import type { ReactNode } from 'react'
import { cx } from '../../components/cx'
import { Icon, type IconName } from '../../components/Icon'
import type { Priority, SavedStatus } from '../domain/saved'
import { PRIORITY_LABELS, SAVED_STATUS_LABELS } from '../domain/saved'
import type { TaskRequirement, TaskStatus } from '../domain/tasks'
import { TASK_REQUIREMENT_LABELS, TASK_STATUS_LABELS } from '../domain/tasks'
import { CHIP_CLASSES, DOT_CLASSES, PRIORITY_TONES, SAVED_STATUS_TONES, TASK_REQUIREMENT_TONES, TASK_STATUS_TONES, type ChipTone } from './tones'

/**
 * The workspace's shared look (docs/phase-2/stage-3-plan.md §7, owner decision D21): cards with an icon heading,
 * stat tiles, chips that always carry their text (colour is never the only signal) and sideways-scrolling rows.
 * Every workspace page uses these, so the look stays the same across pages.
 */

/** A small rounded label with a coloured dot; the text says what it means. */
export function Chip({ tone = 'slate', icon, children, className }: { tone?: ChipTone; icon?: IconName; children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', CHIP_CLASSES[tone], className)}>
      {icon ? <Icon name={icon} className="h-3.5 w-3.5" aria-hidden="true" /> : <span aria-hidden="true" className={cx('h-1.5 w-1.5 rounded-full', DOT_CLASSES[tone])} />}
      {children}
    </span>
  )
}

export function TaskStatusChip({ status }: { status: TaskStatus }) {
  return (
    <Chip tone={TASK_STATUS_TONES[status]} icon={status === 'completed' ? 'check' : undefined} className={status === 'not-applicable' ? 'line-through decoration-slate-400' : undefined}>
      {TASK_STATUS_LABELS[status]}
    </Chip>
  )
}

export function TaskRequirementChip({ requirement }: { requirement: TaskRequirement }) {
  return <Chip tone={TASK_REQUIREMENT_TONES[requirement]}>{TASK_REQUIREMENT_LABELS[requirement]}</Chip>
}

export function SavedStatusChip({ status }: { status: SavedStatus }) {
  return <Chip tone={SAVED_STATUS_TONES[status]}>{SAVED_STATUS_LABELS[status]}</Chip>
}

export function PriorityChip({ priority }: { priority: Priority }) {
  return <Chip tone={PRIORITY_TONES[priority]}>{PRIORITY_LABELS[priority]} priority</Chip>
}

/** An icon in a tinted rounded square, for card headings and tiles. */
export function IconBadge({ icon, tone = 'brand', className }: { icon: IconName; tone?: ChipTone; className?: string }) {
  return (
    <span aria-hidden="true" className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset', CHIP_CLASSES[tone], className)}>
      <Icon name={icon} className="h-5 w-5" />
    </span>
  )
}

interface HeadingParts {
  icon: IconName
  tone?: ChipTone
  title: string
  subtitle?: ReactNode
  action?: ReactNode
  /** Extra attributes for the heading, e.g. to make it a focus target. */
  headingProps?: Record<string, string | number>
}

/** The icon heading shared by WorkspaceCard and WorkspaceSection: badge, h2, an optional line and an action. */
function SectionHeading({ icon, tone = 'brand', title, subtitle, action, headingProps }: HeadingParts) {
  return (
    <div className="flex items-start gap-3">
      <IconBadge icon={icon} tone={tone} />
      <div className="min-w-0 flex-1 self-center">
        <h2 className="text-base font-semibold tracking-tight text-slate-900 outline-none sm:text-lg" {...headingProps}>
          {title}
        </h2>
        {subtitle && <div className="mt-0.5 text-sm text-slate-600">{subtitle}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  )
}

/** A workspace card: a section with an icon heading (h2), an optional line under it and an action on the right. */
export function WorkspaceCard({ children, className, ...heading }: HeadingParts & { children?: ReactNode; className?: string }) {
  return (
    <section className={cx('space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200/60 sm:p-5', className)}>
      <SectionHeading {...heading} />
      {children}
    </section>
  )
}

/**
 * A section of tiles (e.g. a row of next steps): the same icon heading as WorkspaceCard, without a card around it, so
 * the tiles themselves are the cards.
 */
export function WorkspaceSection({ children, className, ...heading }: HeadingParts & { children?: ReactNode; className?: string }) {
  return (
    <section className={cx('space-y-3', className)}>
      <SectionHeading {...heading} />
      {children}
    </section>
  )
}

/** A number with what it counts, e.g. "8 of 14" / "profile details". Counts only: never a score (PRD §20.3). */
export function StatTile({ value, label, icon, tone = 'brand', className }: { value: ReactNode; label: ReactNode; icon?: IconName; tone?: ChipTone; className?: string }) {
  return (
    <div className={cx('flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm shadow-slate-200/60', className)}>
      {icon && <IconBadge icon={icon} tone={tone} />}
      <div className="min-w-0">
        <p className="text-lg font-bold leading-tight tracking-tight text-slate-900 tabular-nums">{value}</p>
        <p className="text-xs font-medium text-slate-600">{label}</p>
      </div>
    </div>
  )
}

/**
 * Counts side by side inside a card, e.g. "12 of 40" / "tasks completed". A definition list, so each number is read
 * with what it counts (the label first for screen readers, the number first on screen). Counts only, never a score.
 */
export function CountGrid({ items, className }: { items: { value: ReactNode; label: string }[]; className?: string }) {
  return (
    <dl className={cx('grid grid-cols-[repeat(auto-fit,minmax(6rem,1fr))] gap-2', className)}>
      {items.map((item) => (
        <div key={item.label} className="flex flex-col-reverse justify-end rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-inset ring-slate-200/70">
          <dt className="text-xs font-medium leading-snug text-slate-600">{item.label}</dt>
          <dd className="text-lg font-bold leading-tight tracking-tight text-slate-900 tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * A row that scrolls sideways on phones (snapping to each tile, the next one peeking in) and wraps into a grid on
 * wider screens. Children should be <li>; give them a width on phones, e.g. "w-[80%] shrink-0 snap-start sm:w-auto".
 */
export function HScroll({ label, children, className }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <ul
      aria-label={label}
      className={cx(
        '-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3',
        className,
      )}
    >
      {children}
    </ul>
  )
}

/** Shown where a list is empty: what it is for and what to do first (PRD §20.3 "make empty states useful"). */
export function EmptyState({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/60 px-4 py-6 text-center">
      <IconBadge icon={icon} tone="slate" />
      <p className="font-semibold text-slate-900">{title}</p>
      {children && <div className="max-w-sm text-sm text-slate-600">{children}</div>}
    </div>
  )
}
