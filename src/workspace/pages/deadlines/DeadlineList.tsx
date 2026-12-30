import { useCallback, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { cx } from '../../../components/cx'
import { Icon } from '../../../components/Icon'
import type { StoredDeadline } from '../../data/deadlineRepository'
import type { StoredDocument } from '../../data/documentRepository'
import type { StoredTask } from '../../data/taskRepository'
import type { DeadlineActions } from '../../data/useDeadlines'
import type { DeadlineStatus } from '../../domain/deadlines'
import { deadlineState, groupDeadlines, officialView } from '../../domain/deadlineView'
import { EmptyState } from '../../ui/parts'
import { linkedItems } from './links'
import { CalendarLeaf, DeadlineChips, DueLines, LinkedList } from './parts'

/**
 * The list of My deadlines (PRD §11): Overdue, This week and Later, soonest first, then Done and dismissed in a fold.
 * Each card opens the deadline; its quick Done toggle shows the change at once (as for tasks, PRD §19.4).
 */

type QuickFailure = { message: string; status: DeadlineStatus }

/**
 * Quick Done / Active for the list: one save at a time per deadline. A failed save has already put the old status
 * back (useDeadlines); its message stays by the deadline with "Try again". Saves are announced, since the deadline
 * moves to another group.
 */
function useQuickStatus(actions: DeadlineActions) {
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())
  const [failures, setFailures] = useState<Readonly<Record<string, QuickFailure>>>({})
  const [announcement, setAnnouncement] = useState('')
  const running = useRef(new Set<string>())

  const toggle = useCallback(
    async (deadline: StoredDeadline, status: DeadlineStatus) => {
      if (running.current.has(deadline.id)) return
      running.current.add(deadline.id)
      setPending(new Set(running.current))
      setFailures((current) => {
        const next = { ...current }
        delete next[deadline.id]
        return next
      })
      setAnnouncement('')
      const result = await actions.setStatus(deadline, status)
      running.current.delete(deadline.id)
      setPending(new Set(running.current))
      if (result.ok) {
        setAnnouncement(status === 'completed' ? `“${deadline.title}” marked done.` : `“${deadline.title}” is active again.`)
        // The deadline moved to another group, and its button with it: keyboard users carry on from the list's heading.
        if (document.activeElement === null || document.activeElement === document.body) document.getElementById('deadlines-list')?.focus()
      } else setFailures((current) => ({ ...current, [deadline.id]: { message: result.message, status } }))
    },
    [actions],
  )
  return { pending, failures, announcement, toggle }
}

interface CardContext {
  now: number
  personZone: string
  tasks: readonly StoredTask[] | null
  documents: readonly StoredDocument[] | null
}

function DeadlineCard({
  deadline: d,
  context,
  busy,
  failure,
  onToggle,
}: {
  deadline: StoredDeadline
  context: CardContext
  busy: boolean
  failure: QuickFailure | undefined
  onToggle: (deadline: StoredDeadline, status: DeadlineStatus) => void
}) {
  const official = officialView(d)
  const state = deadlineState(d, context.now)
  const done = d.status === 'completed'
  return (
    <li className={cx('rounded-xl border bg-white p-3', done ? 'border-emerald-200 bg-emerald-50/40' : state === 'passed' ? 'border-rose-200' : 'border-slate-200')}>
      <div className="flex items-start gap-3">
        <CalendarLeaf
          date={d.dueDate}
          tone={state === 'passed' ? 'rose' : state === 'done' || state === 'dismissed' ? 'slate' : 'brand'}
          className="max-[359px]:hidden"
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          <Link to={`/workspace/deadlines/${d.id}`} className="block font-semibold leading-snug text-slate-900 underline-offset-2 hover:underline">
            {d.title}
          </Link>
          <DeadlineChips deadline={d} official={official} now={context.now} />
          <DueLines deadline={d} personZone={context.personZone} />
          <LinkedList items={linkedItems(d, context.tasks, context.documents)} />
        </div>
        <button
          type="button"
          aria-pressed={done}
          aria-label={`Done: “${d.title}”`}
          aria-disabled={busy || undefined}
          onClick={() => {
            if (!busy) onToggle(d, done ? 'active' : 'completed')
          }}
          className={cx(
            'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ring-inset transition',
            done ? 'bg-emerald-600 text-white ring-emerald-600 hover:bg-emerald-700' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50',
            busy && 'opacity-60',
          )}
        >
          <Icon name={done ? 'checkCircle' : 'check'} className="h-4 w-4 shrink-0" />
          Done
        </button>
      </div>
      {failure && (
        <div role="alert" className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
          <span className="min-w-0 flex-1">{failure.message}</span>
          <button
            type="button"
            aria-label={`Try again: “${d.title}”`}
            onClick={() => onToggle(d, failure.status)}
            className="min-h-11 rounded-lg px-2 font-semibold underline underline-offset-2"
          >
            Try again
          </button>
        </div>
      )}
    </li>
  )
}

const GROUPS = [
  { key: 'overdue', title: 'Overdue', icon: 'alert', tone: 'text-rose-700' },
  { key: 'thisWeek', title: 'This week', icon: 'clock', tone: 'text-amber-700' },
  { key: 'later', title: 'Later', icon: 'calendar', tone: 'text-brand-700' },
] as const

/** The active deadlines in their groups, and the done and dismissed ones folded below. */
export function DeadlineList({ deadlines, actions, ...context }: CardContext & { deadlines: readonly StoredDeadline[]; actions: DeadlineActions }) {
  const quick = useQuickStatus(actions)
  const groups = useMemo(() => groupDeadlines(deadlines, context.now), [deadlines, context.now])
  const card = (d: StoredDeadline) => (
    <DeadlineCard
      key={d.id}
      deadline={d}
      context={context}
      busy={quick.pending.has(d.id)}
      failure={quick.failures[d.id]}
      onToggle={(deadline, status) => void quick.toggle(deadline, status)}
    />
  )
  const active = groups.overdue.length + groups.thisWeek.length + groups.later.length
  return (
    <section aria-labelledby="deadlines-list" className="space-y-4">
      <h2 id="deadlines-list" tabIndex={-1} className="text-lg font-semibold text-slate-900 outline-none">
        Your deadlines
      </h2>
      <p role="status" className="sr-only">
        {quick.announcement}
      </p>
      {active === 0 ? (
        <EmptyState icon="calendar" title="No active deadlines">
          Add an official date from the timeline, or one of your own, below.
        </EmptyState>
      ) : (
        GROUPS.map((g) =>
          groups[g.key].length === 0 ? null : (
            <section key={g.key} aria-labelledby={`deadlines-${g.key}`} className="space-y-2.5">
              <h3 id={`deadlines-${g.key}`} className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-700">
                <Icon name={g.icon} className={cx('h-4 w-4 shrink-0', g.tone)} />
                {`${g.title} (${groups[g.key].length})`}
              </h3>
              <ul className="space-y-2.5">{groups[g.key].map(card)}</ul>
            </section>
          ),
        )
      )}
      {groups.closed.length > 0 && (
        <details className="group/closed rounded-2xl border border-dashed border-slate-300 bg-white/60">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
            <Icon name="archive" className="h-5 w-5 text-slate-500" />
            <span className="flex-1">{`Done and dismissed (${groups.closed.length})`}</span>
            <Icon name="chevronDown" className="h-5 w-5 text-slate-400 transition group-open/closed:rotate-180" />
          </summary>
          <ul className="space-y-2.5 border-t border-slate-200 px-4 pb-4 pt-3">{groups.closed.map(card)}</ul>
        </details>
      )}
    </section>
  )
}
