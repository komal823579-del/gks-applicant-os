import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from '../../../components/cx'
import { Fold } from '../../../components/fold'
import { plural } from '../../../components/foldCounts'
import { Icon } from '../../../components/Icon'
import { Button, Segmented, SelectField } from '../../../components/ui'
import type { StoredRoadmap, StoredTask } from '../../data/taskRepository'
import { taskFields, type RoadmapActions } from '../../data/useRoadmap'
import {
  filterTasks,
  groupByStage,
  NO_FILTERS,
  openingStage,
  sortTasks,
  STAGE_TITLES,
  stageLabel,
  taskFlags,
  wantsReview,
  type DueFilter,
  type RoadmapTemplate,
  type TaskFilters,
  type TaskSort,
} from '../../domain/roadmapTemplate'
import { PRIORITIES, PRIORITY_LABELS } from '../../domain/saved'
import { TASK_STAGES, TASK_STATUS_LABELS, TASK_STATUSES, type TaskStage, type TaskStatus } from '../../domain/tasks'
import { EmptyState } from '../../ui/parts'
import { TaskChips } from './parts'

/**
 * The task list of My roadmap (PRD §9.5): "By stage" (each stage folds, the person's own stage open) or "All tasks"
 * (filters and sorts). Each task has a quick Complete toggle that shows the change at once (PRD §19.4).
 */

type QuickFailure = { message: string; status: TaskStatus }

/**
 * Quick Complete / Reopen for the list: one save at a time per task. A failed save has already put the old status
 * back (useRoadmap); its message stays by the task with "Try again". Done saves are announced, since a filtered list
 * may no longer show the task.
 */
function useQuickStatus(actions: RoadmapActions) {
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())
  const [failures, setFailures] = useState<Readonly<Record<string, QuickFailure>>>({})
  const [announcement, setAnnouncement] = useState('')
  const running = useRef(new Set<string>())

  const toggle = useCallback(
    async (task: StoredTask, status: TaskStatus) => {
      if (running.current.has(task.id)) return
      running.current.add(task.id)
      setPending(new Set(running.current))
      setFailures((current) => {
        const next = { ...current }
        delete next[task.id]
        return next
      })
      setAnnouncement('')
      const result = await actions.setStatus(task, status)
      running.current.delete(task.id)
      setPending(new Set(running.current))
      if (result.ok) setAnnouncement(status === 'completed' ? `“${task.title}” marked complete.` : `“${task.title}” reopened.`)
      else setFailures((current) => ({ ...current, [task.id]: { message: result.message, status } }))
    },
    [actions],
  )
  return { pending, failures, announcement, toggle }
}

/** The status a task gets back when reopened. */
export const REOPEN_STATUS: TaskStatus = 'in-progress'

function TaskCard({
  task,
  template,
  roadmap,
  today,
  busy,
  failure,
  onToggle,
}: {
  task: StoredTask
  template: RoadmapTemplate | undefined
  roadmap: StoredRoadmap | null
  today: string
  busy: boolean
  failure: QuickFailure | undefined
  onToggle: (task: StoredTask, status: TaskStatus) => void
}) {
  const flags = taskFlags(task, template, roadmap)
  const done = task.status === 'completed'
  return (
    <li className={cx('rounded-xl border bg-white p-3', done ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200')}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <Link to={`/workspace/tasks/${task.id}`} className="block font-semibold leading-snug text-slate-900 underline-offset-2 hover:underline">
            {task.title}
          </Link>
          <TaskChips task={task} flags={flags} today={today} />
        </div>
        <button
          type="button"
          aria-pressed={done}
          aria-disabled={busy || undefined}
          onClick={() => {
            if (!busy) onToggle(task, done ? REOPEN_STATUS : 'completed')
          }}
          className={cx(
            'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ring-inset transition',
            done ? 'bg-emerald-600 text-white ring-emerald-600 hover:bg-emerald-700' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50',
            busy && 'opacity-60',
          )}
        >
          <Icon name={done ? 'checkCircle' : 'check'} className="h-4 w-4 shrink-0" />
          Complete{' '}<span className="sr-only">“{task.title}”</span>
        </button>
      </div>
      {failure && (
        <div role="alert" className="mt-2 flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
          <span className="min-w-0 flex-1">{failure.message}</span>
          <button
            type="button"
            aria-label={`Try again: “${task.title}”`}
            onClick={() => onToggle(task, failure.status)}
            className="min-h-11 rounded-lg px-2 font-semibold underline underline-offset-2"
          >
            Try again
          </button>
        </div>
      )}
    </li>
  )
}

type View = 'stage' | 'all'

const STAGE_OPTIONS = [{ value: 'all', label: 'All stages' }, ...TASK_STAGES.map((s) => ({ value: s, label: stageLabel(s) }))]
const STATUS_OPTIONS = [
  { value: 'all', label: 'Any status' },
  { value: 'open', label: 'Still to do' },
  ...TASK_STATUSES.map((s) => ({ value: s, label: TASK_STATUS_LABELS[s] })),
]
const PRIORITY_OPTIONS = [{ value: 'all', label: 'Any priority' }, ...PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] })), { value: 'none', label: 'No priority' }]
const DUE_OPTIONS: { value: DueFilter; label: string }[] = [
  { value: 'all', label: 'Any due date' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'next-30', label: 'Due in the next 30 days' },
  { value: 'no-date', label: 'No due date' },
]
const SORT_OPTIONS: { value: TaskSort; label: string }[] = [
  { value: 'roadmap', label: 'Roadmap order' },
  { value: 'due', label: 'Due date' },
  { value: 'priority', label: 'Priority' },
]

/** The tasks that are not archived, by stage or all together. */
export function TaskViews({
  tasks,
  template,
  roadmap,
  entry,
  today,
  actions,
}: {
  tasks: readonly StoredTask[]
  template: RoadmapTemplate | undefined
  roadmap: StoredRoadmap | null
  /** The roadmap stage of the person's profile stage (D28). */
  entry: TaskStage | null
  today: string
  actions: RoadmapActions
}) {
  const [view, setView] = useState<View>('stage')
  const quick = useQuickStatus(actions)
  const active = useMemo(() => tasks.filter((t) => t.archivedAt === null), [tasks])
  const card = (t: StoredTask) => (
    <TaskCard
      key={t.id}
      task={t}
      template={template}
      roadmap={roadmap}
      today={today}
      busy={quick.pending.has(t.id)}
      failure={quick.failures[t.id]}
      onToggle={(task, status) => void quick.toggle(task, status)}
    />
  )
  return (
    <section aria-labelledby="roadmap-tasks" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="roadmap-tasks" className="text-lg font-semibold text-slate-900">
          Your tasks
        </h2>
        <Segmented<View>
          label="Show tasks"
          value={view}
          onChange={setView}
          options={[
            { value: 'stage', label: 'By stage' },
            { value: 'all', label: 'All tasks' },
          ]}
        />
      </div>
      <p role="status" className="sr-only">
        {quick.announcement}
      </p>
      {active.length === 0 ? (
        <EmptyState icon="listChecks" title="No tasks yet">
          Add your own task below.
        </EmptyState>
      ) : view === 'stage' ? (
        <StageView tasks={active} template={template} entry={entry} card={card} />
      ) : (
        <AllView tasks={active} template={template} today={today} card={card} />
      )}
    </section>
  )
}

function StageView({
  tasks,
  template,
  entry,
  card,
}: {
  tasks: readonly StoredTask[]
  template: RoadmapTemplate | undefined
  entry: TaskStage | null
  card: (t: StoredTask) => ReactNode
}) {
  const groups = useMemo(() => groupByStage(sortTasks(tasks, 'roadmap', template)), [tasks, template])
  // Worked out once: a group the person opened or closed stays so while tasks change.
  const [opening] = useState(() => openingStage(groups, entry))
  return (
    <div className="space-y-3">
      {groups.map((g) => {
        const completed = g.tasks.filter((t) => t.status === 'completed').length
        const review = g.tasks.filter((t) => wantsReview(t, template)).length
        return (
          <Fold
            key={g.stage}
            id={`stage-${g.stage}`}
            level={3}
            number={TASK_STAGES.indexOf(g.stage) + 1}
            title={STAGE_TITLES[g.stage]}
            open={g.stage === opening}
            hint={`${completed} of ${plural(g.tasks.length, 'task')} completed${review > 0 ? ` · ${review} to review` : ''}${g.stage === entry ? ' · your stage' : ''}`}
          >
            <ul className="space-y-2.5">{g.tasks.map(card)}</ul>
          </Fold>
        )
      })}
    </div>
  )
}

function AllView({
  tasks,
  template,
  today,
  card,
}: {
  tasks: readonly StoredTask[]
  template: RoadmapTemplate | undefined
  today: string
  card: (t: StoredTask) => ReactNode
}) {
  const [filters, setFilters] = useState<TaskFilters>(NO_FILTERS)
  const [sort, setSort] = useState<TaskSort>('roadmap')
  const shown = useMemo(() => sortTasks(filterTasks(tasks, filters, today), sort, template), [tasks, filters, sort, template, today])
  const filtered = filters.stage !== 'all' || filters.status !== 'all' || filters.priority !== 'all' || filters.due !== 'all'
  const set = <K extends keyof TaskFilters>(key: K) => (value: string) => setFilters((f) => ({ ...f, [key]: value as TaskFilters[K] }))
  return (
    <div className="space-y-3">
      <div role="group" aria-label="Filters" className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-2">
        <SelectField id="filter-stage" label="Stage" value={filters.stage} options={STAGE_OPTIONS} onChange={set('stage')} />
        <SelectField id="filter-status" label="Status" value={filters.status} options={STATUS_OPTIONS} onChange={set('status')} />
        <SelectField id="filter-priority" label="Priority" value={filters.priority} options={PRIORITY_OPTIONS} onChange={set('priority')} />
        <SelectField id="filter-due" label="Due date" value={filters.due} options={DUE_OPTIONS} onChange={set('due')} />
        <SelectField id="task-sort" label="Sort by" value={sort} options={SORT_OPTIONS} onChange={(v) => setSort(v as TaskSort)} />
        {filtered && (
          <div className="flex items-end">
            <Button variant="secondary" onClick={() => setFilters(NO_FILTERS)} className="w-full sm:w-auto">
              <Icon name="x" className="h-4 w-4" />
              Clear filters
            </Button>
          </div>
        )}
      </div>
      <p role="status" className="text-sm text-slate-600">
        {`Showing ${shown.length} of ${plural(tasks.length, 'task')}`}
      </p>
      {shown.length > 0 ? (
        <ul className="space-y-2.5">{shown.map(card)}</ul>
      ) : (
        <EmptyState icon="filter" title="No tasks match">
          Change or clear the filters.
        </EmptyState>
      )}
    </div>
  )
}

/** Archived tasks, folded: each can be restored. */
export function ArchivedGroup({ tasks, actions }: { tasks: readonly StoredTask[]; actions: RoadmapActions }) {
  const archived = tasks.filter((t) => t.archivedAt !== null)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<{ tone: 'error' | 'info'; text: string } | null>(null)
  if (archived.length === 0 && !message) return null
  const restore = async (task: StoredTask) => {
    if (busy) return
    setBusy(task.id)
    setMessage(null)
    const result = await actions.saveTask(task, taskFields(task), 'restore')
    setBusy(null)
    setMessage(result.ok ? { tone: 'info', text: `“${task.title}” restored.` } : { tone: 'error', text: result.message })
  }
  return (
    <details className="group/arch rounded-2xl border border-dashed border-slate-300 bg-white/60">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
        <Icon name="archive" className="h-5 w-5 text-slate-500" />
        <span className="flex-1">Archived ({archived.length})</span>
        <Icon name="chevronDown" className="h-5 w-5 text-slate-400 transition group-open/arch:rotate-180" />
      </summary>
      <div className="space-y-2 border-t border-slate-200 px-4 pb-4 pt-3">
        {message?.tone === 'error' ? (
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
            {message.text}
          </p>
        ) : (
          <p role="status" className="text-sm text-emerald-800">
            {message?.text ?? ''}
          </p>
        )}
        <ul className="space-y-2">
          {archived.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
              <Link to={`/workspace/tasks/${t.id}`} className="min-w-0 flex-1 font-medium text-slate-900 underline-offset-2 hover:underline">
                {t.title}
              </Link>
              <Button variant="secondary" onClick={() => void restore(t)} disabled={busy !== null}>
                <Icon name="undo" className="h-4 w-4" />
                Restore{' '}<span className="sr-only">“{t.title}”</span>
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </details>
  )
}
