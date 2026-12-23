import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import { Button } from '../../../components/ui'
import type { RoadmapActions } from '../../data/useRoadmap'
import { stageLabel } from '../../domain/roadmapTemplate'
import { PRIORITIES, PRIORITY_LABELS } from '../../domain/saved'
import { TASK_LIMITS, TASK_STAGES, type TaskProblem, type TaskStage } from '../../domain/tasks'
import { WorkspaceCard } from '../../ui/parts'
import { DateInput, SelectInput, TextInput } from '../profile/fields'
import { PlainSelect, TextArea } from './fields'
import { NoticeLine, type Notice } from './parts'
import { CHECK_ID, ownTaskFields, taskFormProblems } from './taskForm'

type Values = { title: string; description: string; stage: string; priority: string; dueDate: string }

const STAGE_OPTIONS = TASK_STAGES.map((s) => ({ value: s, label: stageLabel(s) }))
const PRIORITY_OPTIONS = PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))

/**
 * "Add your own task" (PRD §9.4): a title, and if wanted a description, stage, priority and due date. Problems show
 * at the field before anything is sent; the task shows in the list once Firestore has confirmed it.
 */
export function AddTaskCard({ stage, actions, onDirty }: { stage: TaskStage; actions: RoadmapActions; onDirty: (dirty: boolean) => void }) {
  const empty: Values = { title: '', description: '', stage, priority: '', dueDate: '' }
  const [values, setValues] = useState<Values>(empty)
  const [problems, setProblems] = useState<TaskProblem[]>([])
  const [notice, setNotice] = useState<Notice | null>(null)
  const [added, setAdded] = useState<{ id: string; title: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const dirty = values.title.trim() !== '' || values.description.trim() !== '' || values.priority !== '' || values.dueDate !== ''
  useEffect(() => {
    onDirty(dirty)
  }, [dirty, onDirty])

  const change = (field: keyof Values) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }))
    setProblems((p) => p.filter((x) => x.field !== field))
    setNotice(null)
    setAdded(null)
  }
  const problem = (field: keyof Values) => problems.find((p) => p.field === field)?.message

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (running.current) return
    const fields = ownTaskFields(values)
    const found = taskFormProblems(CHECK_ID, fields)
    if (found.length > 0) {
      setProblems(found)
      setNotice({ tone: 'error', text: 'Some details need a change before the task can be added.' })
      const control = form.current?.elements.namedItem(found[0].field)
      if (control instanceof HTMLElement) control.focus()
      return
    }
    running.current = true
    setBusy(true)
    setNotice(null)
    const result = await actions.createOwnTask(fields)
    running.current = false
    setBusy(false)
    if (result.ok) {
      setValues({ ...empty, stage: values.stage })
      setProblems([])
      setAdded({ id: result.value.id, title: result.value.title })
      setNotice({ tone: 'info', text: `“${result.value.title}” added.` })
    } else {
      setProblems(result.problems ?? [])
      setNotice({ tone: 'error', text: result.message })
    }
  }

  return (
    <WorkspaceCard icon="plus" title="Add your own task" subtitle="Anything else you need to do. Only you can see it.">
      <form ref={form} noValidate onSubmit={(e) => void submit(e)} aria-label="Add your own task" aria-busy={busy || undefined} className="space-y-4">
        <TextInput id="new-task-title" name="title" label="Title" value={values.title} onChange={change('title')} maxLength={TASK_LIMITS.title} problem={problem('title')} />
        <TextArea
          id="new-task-description"
          name="description"
          label="Description (optional)"
          value={values.description}
          onChange={change('description')}
          maxLength={TASK_LIMITS.description}
          rows={3}
          problem={problem('description')}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <PlainSelect id="new-task-stage" name="stage" label="Stage" value={values.stage} onChange={change('stage')} options={STAGE_OPTIONS} problem={problem('stage')} />
          <SelectInput id="new-task-priority" name="priority" label="Priority" value={values.priority} onChange={change('priority')} options={PRIORITY_OPTIONS} problem={problem('priority')} />
          <DateInput id="new-task-due" name="dueDate" label="Due date" value={values.dueDate} onChange={change('dueDate')} problem={problem('dueDate')} />
        </div>
        <NoticeLine notice={notice} busy={busy} />
        {added && (
          <Link to={`/workspace/tasks/${added.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 underline underline-offset-2">
            Open “{added.title}”
          </Link>
        )}
        <Button type="submit" disabled={busy} className="w-full sm:w-auto">
          <Icon name="plus" className="h-4 w-4" />
          {busy ? 'Adding…' : 'Add task'}
        </Button>
      </form>
    </WorkspaceCard>
  )
}
