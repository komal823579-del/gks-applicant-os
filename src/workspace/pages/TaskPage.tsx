import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button, ButtonLink, Callout, Card, PageHeader } from '../../components/ui'
import { useNow } from '../../pwa/usePwa'
import type { StoredRoadmap, StoredTask } from '../data/taskRepository'
import { taskFields, useRoadmap, type RoadmapActions, type WriteResult } from '../data/useRoadmap'
import { PREVIEW_NOTICE } from '../domain/account'
import { getTemplate, itemHash, itemOf, localToday, stageLabel, taskFlags } from '../domain/roadmapTemplate'
import { PRIORITIES, PRIORITY_LABELS } from '../domain/saved'
import { TASK_LIMITS, TASK_REQUIREMENT_LABELS, TASK_STAGES, TASK_STATUS_LABELS, TASK_STATUSES, type TaskFields, type TaskProblem } from '../domain/tasks'
import { LeaveGuard } from '../ui/LeaveGuard'
import { WorkspaceCard } from '../ui/parts'
import { DateInput, SelectInput, TextInput } from './profile/fields'
import { PlainSelect, TextArea } from './roadmap/fields'
import { dayLabel, detailValue, stageText } from './roadmap/format'
import { FlagBox, NoticeLine, TaskChips, type Notice } from './roadmap/parts'
import { TaskAbout } from './roadmap/TaskAbout'
import { fromTaskForm, taskFormChanged, taskFormProblems, toTaskForm, type TaskFormField, type TaskFormValues } from './roadmap/taskForm'
import { WorkspaceGate } from './WorkspaceGate'
import { WorkspaceNav } from './WorkspaceNav'

/**
 * A task (PRD §9.4–§9.6; docs/phase-2/stage-3-plan.md §5): what it is, anything to look at (needs review, changed or
 * removed in the checklist, may not apply), and the person's own plan for it: status, priority, dates and a private
 * note. Saved from the version shown: a change made meanwhile on another device is never overwritten (D29).
 */
export function TaskPage() {
  const { taskId = '' } = useParams()
  return (
    <div className="space-y-5">
      <PageHeader title="Task" back={{ to: '/workspace/roadmap', label: 'My roadmap' }} />
      <WorkspaceNav />
      <Callout tone="warn" icon="alert">
        {PREVIEW_NOTICE}
      </Callout>
      <WorkspaceGate>{(user) => <TaskBody key={taskId} uid={user.uid} taskId={taskId} />}</WorkspaceGate>
    </div>
  )
}

function TaskBody({ uid, taskId }: { uid: string; taskId: string }) {
  const { load, reload, actions } = useRoadmap(uid)
  const navigate = useNavigate()
  // Set while this task is being deleted: once it is gone, the page leaves instead of saying it can't be found.
  const [deleting, setDeleting] = useState(false)
  const region = useRef<HTMLDivElement>(null)
  const retried = useRef(false)
  useEffect(() => {
    if (!retried.current || load.state === 'loading') return
    retried.current = false
    region.current?.focus()
  }, [load.state])

  const task = load.state === 'loaded' ? load.tasks.find((t) => t.id === taskId) : undefined
  return (
    <div ref={region} tabIndex={-1} className="space-y-5 outline-none">
      {load.state === 'loading' && (
        <Card>
          <p role="status" className="flex items-center gap-2 text-slate-700">
            <Icon name="clock" className="h-5 w-5 shrink-0 text-brand-700" />
            Opening your task…
          </p>
        </Card>
      )}
      {load.state === 'error' && (
        <Card className="space-y-3">
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
            {load.message}
          </p>
          <Button
            onClick={() => {
              retried.current = true
              reload()
            }}
            className="w-full sm:w-auto"
          >
            Try again
          </Button>
        </Card>
      )}
      {load.state === 'loaded' &&
        (task ? (
          <TaskView
            task={task}
            roadmap={load.roadmap}
            tasks={load.tasks}
            actions={actions}
            onDelete={async () => {
              setDeleting(true)
              const result = await actions.deleteOwnTask(task.id)
              if (result.ok) navigate('/workspace/roadmap', { state: { notice: `“${task.title}” deleted.` } })
              else setDeleting(false)
              return result
            }}
          />
        ) : deleting ? (
          <Card>
            <p role="status" className="text-slate-700">
              Deleting…
            </p>
          </Card>
        ) : (
          <Card className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">Task not found</h2>
            <p className="text-sm text-slate-700">This task isn’t in your roadmap. It may have been deleted.</p>
            <ButtonLink to="/workspace/roadmap" className="w-full sm:w-auto">
              Back to My roadmap
            </ButtonLink>
          </Card>
        ))}
    </div>
  )
}

function TaskView({
  task,
  roadmap,
  tasks,
  actions,
  onDelete,
}: {
  task: StoredTask
  roadmap: StoredRoadmap | null
  tasks: readonly StoredTask[]
  actions: RoadmapActions
  onDelete: () => Promise<WriteResult<void>>
}) {
  const now = useNow()
  const today = localToday(now)
  const template = task.roadmapId ? getTemplate(task.roadmapId) : undefined
  const item = itemOf(task, template)
  const flags = taskFlags(task, template, roadmap && roadmap.templateId === task.roadmapId ? roadmap : null)
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const running = useRef(false)
  const [dirty, setDirty] = useState(false)

  /** One action of the page at a time (flags, archive, restore), from the task as saved. */
  const act = async (key: string, next: TaskFields, done: string, archive: 'archive' | 'restore' | null = null) => {
    if (running.current) return
    running.current = true
    setBusy(key)
    setNotice(null)
    const result = await actions.saveTask(task, next, archive)
    running.current = false
    setBusy(null)
    setNotice(result.ok ? { tone: 'info', text: done } : { tone: 'error', text: result.message })
  }
  const saved = taskFields(task)
  const open = task.status !== 'completed' && task.status !== 'not-applicable'

  return (
    <>
      <WorkspaceCard icon={task.origin === 'custom' ? 'pen' : 'listChecks'} title={task.title} subtitle={stageText(task.stage)}>
        <TaskChips task={task} flags={flags} today={today} />
        {task.startDate && <p className="text-sm text-slate-700">{`Start: ${dayLabel(task.startDate)}`}</p>}
        <NoticeLine notice={notice} busy={busy !== null} />

        {task.archivedAt !== null && (
          <FlagBox tone="slate" icon="archive" title="Archived">
            <p>It isn’t counted or listed with your tasks.</p>
            <Button variant="secondary" onClick={() => void act('restore', saved, 'Task restored.', 'restore')} disabled={busy !== null}>
              <Icon name="undo" className="h-4 w-4" />
              Restore
            </Button>
          </FlagBox>
        )}
        {flags.removed && (
          <FlagBox tone="slate" icon="minusCircle" title="No longer in the checklist">
            <p>The Master Checklist doesn’t have this item any more. Your status, dates and note are kept.</p>
            {task.archivedAt === null && (
              <Button variant="secondary" onClick={() => void act('archive', saved, 'Task archived.', 'archive')} disabled={busy !== null}>
                <Icon name="archive" className="h-4 w-4" />
                Archive
              </Button>
            )}
          </FlagBox>
        )}
        {flags.changed && (
          <FlagBox tone="violet" icon="refresh" title="Changed in the checklist">
            <p>The checklist item changed since this task was made. “What it is” below shows the new text.</p>
            <ul className="list-disc space-y-0.5 pl-5">
              {flags.changed.title !== task.title && <li>{`Title now: ${flags.changed.title}`}</li>}
              {flags.changed.requirement !== task.requirement && (
                <li>{`${TASK_REQUIREMENT_LABELS[task.requirement]} → ${TASK_REQUIREMENT_LABELS[flags.changed.requirement]}`}</li>
              )}
              {flags.changed.stage !== task.stage && <li>{`Stage now: ${stageLabel(flags.changed.stage)}`}</li>}
            </ul>
            <p>Marking it as reviewed takes the new title, kind and stage. Your status, dates and note stay.</p>
            <Button
              variant="secondary"
              onClick={() =>
                void act(
                  'reviewed',
                  { ...saved, title: flags.changed!.title, requirement: flags.changed!.requirement, stage: flags.changed!.stage, templateHash: itemHash(flags.changed!) },
                  'Marked as reviewed.',
                )
              }
              disabled={busy !== null}
            >
              Mark as reviewed
            </Button>
          </FlagBox>
        )}
        {task.needsReview && (
          <FlagBox tone="amber" icon="alert" title="Needs review">
            <p>
              {flags.nowApplies
                ? 'It was added while a detail of yours was missing. Your roadmap’s details now show it applies to you.'
                : `It was added while a detail of yours was missing${flags.reviewReasons.length > 0 ? `: it’s for ${flags.reviewReasons.join(', ')}` : ''}. Check whether it applies to you.`}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void act('keep', { ...saved, needsReview: false }, 'Kept in your roadmap.')} disabled={busy !== null}>
                Keep this task
              </Button>
              <Button
                variant="secondary"
                onClick={() => void act('na', { ...saved, status: 'not-applicable', needsReview: false }, 'Marked Not applicable.')}
                disabled={busy !== null}
              >
                Mark Not applicable
              </Button>
            </div>
          </FlagBox>
        )}
        {flags.noLongerApplies && open && !task.needsReview && roadmap && (
          <FlagBox tone="amber" icon="alert" title="May not apply to you">
            <p>{`${flags.noLongerApplies.join(', ')}. Your roadmap is for: ${(['track', 'degreeLevel', 'countryCode'] as const).map((f) => detailValue(f, roadmap[f])).join(', ')}.`}</p>
            <Button variant="secondary" onClick={() => void act('na', { ...saved, status: 'not-applicable' }, 'Marked Not applicable.')} disabled={busy !== null}>
              Mark Not applicable
            </Button>
          </FlagBox>
        )}
      </WorkspaceCard>

      <TaskAbout task={task} item={item} template={template} tasks={tasks} now={now} />

      <TaskForm task={task} actions={actions} onDirty={setDirty} />

      <Manage task={task} removed={flags.removed} busy={busy} act={act} saved={saved} onDelete={onDelete} />

      <LeaveGuard active={dirty} />
    </>
  )
}

/** Archive, restore and delete, as each kind of task allows (template tasks are never deleted). */
function Manage({
  task,
  removed,
  busy,
  act,
  saved,
  onDelete,
}: {
  task: StoredTask
  removed: boolean
  busy: string | null
  act: (key: string, next: TaskFields, done: string, archive?: 'archive' | 'restore' | null) => Promise<void>
  saved: TaskFields
  onDelete: () => Promise<WriteResult<void>>
}) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const question = useRef<HTMLParagraphElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  // The question gets focus when it opens; "Delete task" gets it back when it closes.
  const asked = useRef(false)
  useEffect(() => {
    if (confirming) question.current?.focus()
    else if (asked.current) opener.current?.focus()
    asked.current = confirming
  }, [confirming])

  const own = task.origin === 'custom'
  if (!own && !removed)
    return (
      <p className="flex gap-2 px-1 text-sm text-slate-600">
        <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
        Checklist tasks stay in your roadmap. If one doesn’t apply to you, set its status to Not applicable.
      </p>
    )
  if (!own) return null

  const remove = async () => {
    setDeleting(true)
    setError(null)
    const result = await onDelete()
    if (!result.ok) {
      setDeleting(false)
      setError(result.message)
    }
  }

  return (
    <WorkspaceCard icon="settings" tone="slate" title="Archive or delete">
      <div className="flex flex-wrap gap-2">
        {task.archivedAt === null ? (
          <Button variant="secondary" onClick={() => void act('archive', saved, 'Task archived.', 'archive')} disabled={busy !== null}>
            <Icon name="archive" className="h-4 w-4" />
            Archive
          </Button>
        ) : null}
        {!confirming && (
          <button
            ref={opener}
            type="button"
            onClick={() => setConfirming(true)}
            disabled={busy !== null}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-rose-700 ring-1 ring-inset ring-rose-300 transition hover:bg-rose-50 disabled:opacity-50"
          >
            <Icon name="trash" className="h-4 w-4" />
            Delete task
          </button>
        )}
      </div>
      {confirming && (
        <div className="space-y-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-900 ring-1 ring-inset ring-rose-200">
          <p ref={question} tabIndex={-1} className="font-semibold outline-none">
            {`Delete “${task.title}”? This can’t be undone.`}
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={() => void remove()} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Yes, delete'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setConfirming(false)
                setError(null)
              }}
              disabled={deleting}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </WorkspaceCard>
  )
}

const STATUS_OPTIONS = TASK_STATUSES.map((s) => ({ value: s, label: TASK_STATUS_LABELS[s] }))
const PRIORITY_OPTIONS = PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))
const STAGE_OPTIONS = TASK_STAGES.map((s) => ({ value: s, label: stageLabel(s) }))

/**
 * The person's plan for the task. Only the controls changed here are held as edits, on top of the task as saved; so
 * when the task changes on another device, the latest shows and what was typed stays, ready to be saved again (D29).
 */
function TaskForm({ task, actions, onDirty }: { task: StoredTask; actions: RoadmapActions; onDirty: (dirty: boolean) => void }) {
  const base = useMemo(() => taskFields(task), [task])
  const saved = useMemo(() => toTaskForm(base), [base])
  const [edits, setEdits] = useState<Partial<TaskFormValues>>({})
  const [showAll, setShowAll] = useState(false)
  const [saveProblems, setSaveProblems] = useState<TaskProblem[]>([])
  const [notice, setNotice] = useState<Notice | null>(null)
  const [conflict, setConflict] = useState<StoredTask | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const values: TaskFormValues = { ...saved, ...edits }
  const fields = fromTaskForm(base, values)
  const changed = taskFormChanged(base, values)
  const problems = taskFormProblems(task.id, fields)
  useEffect(() => {
    onDirty(changed)
  }, [changed, onDirty])

  const problemFor = (field: TaskFormField) => (showAll && problems.find((p) => p.field === field)?.message) || saveProblems.find((p) => p.field === field)?.message || undefined

  const change = (field: TaskFormField) => (value: string) => {
    setEdits((current) => {
      const next = { ...current }
      if (value === saved[field]) delete next[field]
      else next[field] = value
      return next
    })
    setSaveProblems((current) => current.filter((p) => p.field !== field))
    setNotice(null)
  }

  const focusField = (field: string) => {
    const control = form.current?.elements.namedItem(field)
    if (control instanceof HTMLElement) control.focus()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (running.current) return
    if (problems.length > 0) {
      setShowAll(true)
      setNotice({ tone: 'error', text: 'Some details need a change before they can be saved.' })
      focusField(problems[0].field)
      return
    }
    if (!changed) {
      setNotice({ tone: 'info', text: 'No changes to save.' })
      return
    }
    running.current = true
    setBusy(true)
    setNotice(null)
    const sent = edits
    const result = await actions.saveTask(task, fields)
    running.current = false
    if (!mounted.current) return
    setBusy(false)
    if (result.ok) {
      // What was saved now shows as stored; anything changed while saving stays as typed.
      setEdits((current) => {
        const next = { ...current }
        for (const key of Object.keys(sent) as TaskFormField[]) if (next[key] === sent[key]) delete next[key]
        return next
      })
      setShowAll(false)
      setSaveProblems([])
      setConflict(null)
      setNotice({ tone: 'info', text: 'Saved.' })
    } else {
      if (result.reason === 'conflict' && result.latest) setConflict(result.latest)
      const mine = result.problems ?? []
      setSaveProblems(mine)
      setNotice({ tone: 'error', text: result.reason === 'conflict' ? `${result.message} The latest is shown below; your changes are kept.` : result.message })
      if (mine.length > 0) focusField(mine[0].field)
    }
  }

  const own = task.origin === 'custom'
  const field = <K extends TaskFormField>(name: K) => ({
    id: `task-${name}`,
    name,
    value: values[name],
    onChange: change(name),
    problem: problemFor(name),
  })

  return (
    <WorkspaceCard icon="target" title="Your plan for this task" subtitle="Private: only you can see it.">
      <form ref={form} noValidate onSubmit={(e) => void submit(e)} aria-label="Your plan for this task" aria-busy={busy || undefined} className="space-y-4">
        {own && (
          <>
            <TextInput {...field('title')} label="Title" maxLength={TASK_LIMITS.title} />
            <TextArea {...field('description')} label="Description (optional)" maxLength={TASK_LIMITS.description} rows={3} />
            <PlainSelect {...field('stage')} label="Stage" options={STAGE_OPTIONS} />
          </>
        )}
        <PlainSelect {...field('status')} label="Status" options={STATUS_OPTIONS} />
        {values.status === 'not-applicable' && (
          <TextInput {...field('notApplicableReason')} label="Why it doesn’t apply (optional)" maxLength={TASK_LIMITS.notApplicableReason} />
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectInput {...field('priority')} label="Priority" options={PRIORITY_OPTIONS} />
          <DateInput {...field('startDate')} label="Start date" />
          <DateInput {...field('dueDate')} label="Due date" />
        </div>
        <TextArea {...field('privateNote')} label="Private note" maxLength={TASK_LIMITS.privateNote} />

        {conflict && <Latest task={conflict} />}
        <NoticeLine notice={notice} busy={busy} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={busy} className="min-w-28">
            {busy ? 'Saving…' : 'Save'}
          </Button>
          {changed && !busy && (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-800">
              <Icon name="pen" className="h-4 w-4 shrink-0" />
              Not saved yet
            </span>
          )}
        </div>
      </form>
    </WorkspaceCard>
  )
}

/** The task as saved on the other device, so the person can compare it with what they typed. */
function Latest({ task }: { task: StoredTask }) {
  const rows: [string, string][] = [
    ['Status', TASK_STATUS_LABELS[task.status]],
    ['Priority', task.priority ? PRIORITY_LABELS[task.priority] : 'Not chosen'],
    ['Start date', task.startDate ? dayLabel(task.startDate) : 'None'],
    ['Due date', task.dueDate ? dayLabel(task.dueDate) : 'None'],
    ['Private note', task.privateNote ?? 'None'],
  ]
  if (task.status === 'not-applicable') rows.splice(1, 0, ['Why it doesn’t apply', task.notApplicableReason ?? 'None'])
  if (task.origin === 'custom') rows.unshift(['Title', task.title], ['Stage', stageLabel(task.stage)])
  return (
    <div className="space-y-1 rounded-xl bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-inset ring-amber-200">
      <p className="font-semibold">Saved on your other device</p>
      <dl className="space-y-0.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap gap-x-2">
            <dt className="text-amber-900">{label}:</dt>
            <dd className="min-w-0 whitespace-pre-line break-words font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <p>Your changes are still in the form: save again to keep them.</p>
    </div>
  )
}
