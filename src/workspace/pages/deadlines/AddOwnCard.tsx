import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import { Button, ChoiceGroup } from '../../../components/ui'
import type { StoredDocument } from '../../data/documentRepository'
import type { StoredTask } from '../../data/taskRepository'
import type { DeadlineActions } from '../../data/useDeadlines'
import type { DeadlineProblem } from '../../domain/deadlines'
import { WorkspaceCard } from '../../ui/parts'
import { NoticeLine, type Notice } from '../roadmap/parts'
import { CHECK_ID, deadlineFormDirty, MORE_FIELDS, deadlineFormProblems, emptyDeadlineForm, ownDeadlineFields, type DeadlineFormField, type DeadlineFormValues, type OwnKind } from './deadlineForm'
import { CheckboxField } from './fields'
import { MoreFields, WhenFields } from './OwnFields'

const KIND_CHOICES: { value: OwnKind; label: string; hint: string }[] = [
  { value: 'personal', label: 'Personal deadline', hint: 'A date you set yourself.' },
  { value: 'milestone', label: 'Milestone', hint: 'A checkpoint on your way, such as “All documents ready”.' },
]

/**
 * "Add your own" (PRD §11.1): a personal deadline or a milestone, in the person's zone unless they pick another
 * (D56). Never an official date: those come only from the timeline (D45). Problems show at the field before anything
 * is sent; the deadline shows in the list once Firestore has confirmed it.
 */
export function AddOwnCard({
  personZone,
  tasks,
  documents,
  actions,
  onDirty,
}: {
  personZone: string
  tasks: readonly StoredTask[] | null
  documents: readonly StoredDocument[] | null
  actions: DeadlineActions
  onDirty: (dirty: boolean) => void
}) {
  const [kind, setKind] = useState<OwnKind>('personal')
  const [values, setValues] = useState<DeadlineFormValues>(() => emptyDeadlineForm(personZone))
  const [reminder, setReminder] = useState(true)
  const [more, setMore] = useState(false)
  const [problems, setProblems] = useState<DeadlineProblem[]>([])
  const [notice, setNotice] = useState<Notice | null>(null)
  const [added, setAdded] = useState<{ id: string; title: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const dirty = deadlineFormDirty(values)
  useEffect(() => {
    onDirty(dirty)
  }, [dirty, onDirty])

  const change = (field: DeadlineFormField) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }))
    setProblems((p) => p.filter((x) => x.field !== field))
    setNotice(null)
    setAdded(null)
  }
  const problem = (field: DeadlineFormField) => problems.find((p) => p.field === field)?.message

  const focusField = (field: string) => {
    if ((MORE_FIELDS as readonly string[]).includes(field)) setMore(true)
    // After the fold has opened.
    window.setTimeout(() => {
      const control = form.current?.elements.namedItem(field)
      if (control instanceof HTMLElement) control.focus()
    })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (running.current) return
    const fields = ownDeadlineFields(kind, values, reminder)
    const found = deadlineFormProblems(CHECK_ID, fields)
    if (found.length > 0) {
      setProblems(found)
      setNotice({ tone: 'error', text: 'Some details need a change before the deadline can be added.' })
      focusField(found[0].field)
      return
    }
    running.current = true
    setBusy(true)
    setNotice(null)
    const result = await actions.createOwn(fields)
    running.current = false
    setBusy(false)
    if (result.ok) {
      setValues(emptyDeadlineForm(values.timezone))
      setProblems([])
      setMore(false)
      setAdded({ id: result.value.id, title: result.value.title })
      setNotice({ tone: 'info', text: `“${result.value.title}” added.` })
    } else {
      setProblems(result.problems ?? [])
      setNotice({ tone: 'error', text: result.message })
      if (result.problems?.[0]) focusField(result.problems[0].field)
    }
  }

  const fieldProps = { idPrefix: 'new-deadline', values, change, problem }
  return (
    <WorkspaceCard icon="plus" title="Add your own" subtitle="A deadline or milestone of your own. Only you can see it.">
      <form ref={form} noValidate onSubmit={(e) => void submit(e)} aria-label="Add your own deadline" aria-busy={busy || undefined} className="space-y-4">
        <ChoiceGroup<OwnKind> legend="Kind" value={kind} options={KIND_CHOICES} onChange={setKind} columns={2} />
        <WhenFields {...fieldProps} />
        <details open={more} onToggle={(e) => setMore(e.currentTarget.open)} className="group/more rounded-xl ring-1 ring-inset ring-slate-200">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-sm font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
            <Icon name="link" className="h-4 w-4 text-slate-500" />
            <span className="flex-1">More details (optional)</span>
            <Icon name="chevronDown" className="h-4 w-4 text-slate-400 transition group-open/more:rotate-180" />
          </summary>
          <div className="space-y-4 border-t border-slate-200 p-3">
            <MoreFields {...fieldProps} tasks={tasks} documents={documents} />
          </div>
        </details>
        <CheckboxField id="new-deadline-reminder" label="Remind me" hint="Reminders show in the app only." checked={reminder} onChange={setReminder} />
        <NoticeLine notice={notice} busy={busy} />
        {added && (
          <Link to={`/workspace/deadlines/${added.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 underline underline-offset-2">
            Open “{added.title}”
          </Link>
        )}
        <Button type="submit" disabled={busy} className="w-full sm:w-auto">
          <Icon name="plus" className="h-4 w-4" />
          {busy ? 'Adding…' : kind === 'milestone' ? 'Add milestone' : 'Add deadline'}
        </Button>
      </form>
    </WorkspaceCard>
  )
}
