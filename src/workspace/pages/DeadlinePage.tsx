import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { cx } from '../../components/cx'
import { Icon } from '../../components/Icon'
import { Sources } from '../../components/trust'
import { Button, ButtonLink, Callout, Card, ExternalLink, PageHeader } from '../../components/ui'
import type { SourceId } from '../../content/model'
import { useNow } from '../../pwa/usePwa'
import { deadlineFields, type StoredDeadline } from '../data/deadlineRepository'
import type { StoredDocument } from '../data/documentRepository'
import type { StoredTask } from '../data/taskRepository'
import { useDeadlines, type DeadlineActions, type DeadlineWriteResult } from '../data/useDeadlines'
import { profileFields, useProfileRecord } from '../data/useProfileRecord'
import { PREVIEW_NOTICE } from '../domain/account'
import { calendarText, deadlineFileName } from '../domain/calendarFile'
import { DEADLINE_KIND_LABELS, DEADLINE_STATUS_LABELS, DEADLINE_STATUSES, type DeadlineFields, type DeadlineProblem, type DeadlineStatus } from '../domain/deadlines'
import { dueText, officialView, personTimeZone, yourTimeText, zoneName, type OfficialView } from '../domain/deadlineView'
import { PROGRAMME_SHORT } from '../domain/officialDates'
import { TRACK_LABELS } from '../domain/profileView'
import { LeaveGuard } from '../ui/LeaveGuard'
import { WorkspaceCard } from '../ui/parts'
import { deadlineFormChanged, deadlineFormProblems, fromDeadlineForm, toDeadlineForm, type DeadlineFormField, type DeadlineFormValues } from './deadlines/deadlineForm'
import { downloadCalendar } from './deadlines/download'
import { linkedItems } from './deadlines/links'
import { MoreFields, WhenFields } from './deadlines/OwnFields'
import { KIND_ICONS } from './deadlines/kinds'
import { DeadlineChips, DueLines, LinkedList } from './deadlines/parts'
import { useLinkRecords } from './deadlines/useLinkRecords'
import { LINK_CLASS } from './roadmap/format'
import { FlagBox, NoticeLine, type Notice } from './roadmap/parts'
import { WorkspaceGate } from './WorkspaceGate'
import { WorkspaceNav } from './WorkspaceNav'

/**
 * A deadline (PRD §11; docs/phase-2/stage-4-plan.md §3, D45, D56, D57, D60): when it is due, in its own zone and the
 * person's; for an official one, what the app's timeline says and whether its date has changed; for the person's
 * own, the edit form. Status, reminder, calendar file and delete for both. Saved from the version shown: a change
 * made meanwhile on another device is never overwritten.
 */
export function DeadlinePage() {
  const { deadlineId = '' } = useParams()
  return (
    <div className="space-y-5">
      <PageHeader title="Deadline" back={{ to: '/workspace/deadlines', label: 'My deadlines' }} />
      <WorkspaceNav />
      <Callout tone="warn" icon="alert">
        {PREVIEW_NOTICE}
      </Callout>
      <WorkspaceGate>{(user) => <DeadlineBody key={deadlineId} uid={user.uid} deadlineId={deadlineId} />}</WorkspaceGate>
    </div>
  )
}

function DeadlineBody({ uid, deadlineId }: { uid: string; deadlineId: string }) {
  const { load, reload, actions } = useDeadlines(uid)
  const profileRecord = useProfileRecord(uid)
  const links = useLinkRecords(uid)
  const navigate = useNavigate()
  // Set while this deadline is being deleted: once it is gone, the page leaves instead of saying it can't be found.
  const [deleting, setDeleting] = useState(false)
  const region = useRef<HTMLDivElement>(null)
  const retried = useRef(false)
  useEffect(() => {
    if (!retried.current || load.state === 'loading') return
    retried.current = false
    region.current?.focus()
  }, [load.state])

  // The profile gives the person's zone; when it can't be read, the device's is used (the deadline still shows).
  const profileZone = profileRecord.load.state === 'loaded' ? profileFields(profileRecord.load.profile).timezone : null
  const personZone = personTimeZone(profileZone)
  const loading = load.state === 'loading' || profileRecord.load.state === 'loading'
  const deadline = load.state === 'loaded' ? load.records.find((d) => d.id === deadlineId) : undefined

  return (
    <div ref={region} tabIndex={-1} className="space-y-5 outline-none">
      {load.state === 'error' ? (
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
      ) : loading ? (
        <Card>
          <p role="status" className="flex items-center gap-2 text-slate-700">
            <Icon name="clock" className="h-5 w-5 shrink-0 text-brand-700" />
            Opening your deadline…
          </p>
        </Card>
      ) : deadline ? (
        <DeadlineView
          deadline={deadline}
          personZone={personZone}
          tasks={links.tasks}
          documents={links.documents}
          actions={actions}
          onDelete={async () => {
            setDeleting(true)
            const result = await actions.remove(deadline.id)
            if (result.ok)
              navigate('/workspace/deadlines', { state: { notice: deadline.kind === 'official' ? `Stopped following “${deadline.title}”.` : `“${deadline.title}” deleted.` } })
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
          <h2 className="text-lg font-semibold text-slate-900">Not in your deadlines</h2>
          <p className="text-sm text-slate-700">This deadline isn’t in your deadlines. It may have been deleted.</p>
          <ButtonLink to="/workspace/deadlines" className="w-full sm:w-auto">
            Back to My deadlines
          </ButtonLink>
        </Card>
      )}
    </div>
  )
}

/** One action of the page at a time (status, reminder, the new date), from the deadline as saved. */
function useQuickSave() {
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const running = useRef(false)
  const act = async (key: string, write: () => Promise<DeadlineWriteResult<StoredDeadline>>, done: string) => {
    if (running.current) return
    running.current = true
    setBusy(key)
    setNotice(null)
    const result = await write()
    running.current = false
    setBusy(null)
    if (result.ok) setNotice({ tone: 'info', text: done })
    else setNotice({ tone: 'error', text: result.reason === 'conflict' ? `${result.message} The latest is shown.` : result.message })
  }
  return { busy, notice, act }
}

function DeadlineView({
  deadline,
  personZone,
  tasks,
  documents,
  actions,
  onDelete,
}: {
  deadline: StoredDeadline
  personZone: string
  tasks: readonly StoredTask[] | null
  documents: readonly StoredDocument[] | null
  actions: DeadlineActions
  onDelete: () => Promise<DeadlineWriteResult<void>>
}) {
  const now = useNow().getTime()
  const official = officialView(deadline)
  const quick = useQuickSave()
  const [dirty, setDirty] = useState(false)
  const saved = deadlineFields(deadline)
  const isOfficial = deadline.kind === 'official'

  return (
    <>
      <WorkspaceCard icon={KIND_ICONS[deadline.kind]} tone={isOfficial ? 'brand' : deadline.kind === 'milestone' ? 'emerald' : 'violet'} title={deadline.title} subtitle={DEADLINE_KIND_LABELS[deadline.kind]}>
        <DeadlineChips deadline={deadline} official={official} now={now} />
        <DueLines deadline={deadline} personZone={personZone} />
        <p className="text-sm text-slate-600">{`Time zone: ${zoneName(deadline.timezone)}${deadline.dueTime === null ? ' · the whole day' : ''}`}</p>
        {deadline.description && <p className="whitespace-pre-line break-words text-sm text-slate-800">{deadline.description}</p>}
        <LinkedList items={linkedItems(deadline, tasks, documents)} />
        <NoticeLine notice={quick.notice} busy={quick.busy !== null} />
        <OfficialFlags deadline={deadline} official={official} personZone={personZone} busy={quick.busy} onUseNewDate={() => void quick.act('date', () => actions.useNewDate(deadline), 'The new date is saved.')} />
      </WorkspaceCard>

      <StatusCard deadline={deadline} saved={saved} quick={quick} actions={actions} />

      {isOfficial ? <FromTimeline deadline={deadline} official={official} /> : <EditForm deadline={deadline} tasks={tasks} documents={documents} actions={actions} onDirty={setDirty} />}

      <Manage deadline={deadline} now={now} busy={quick.busy} onDelete={onDelete} />

      <LeaveGuard active={dirty} />
    </>
  )
}

/** "Official date changed" with "Use the new date", or "No longer in the app’s timeline" (D45, PRD §11.3). */
function OfficialFlags({
  deadline,
  official,
  personZone,
  busy,
  onUseNewDate,
}: {
  deadline: StoredDeadline
  official: OfficialView
  personZone: string
  busy: string | null
  onUseNewDate: () => void
}) {
  if (official.kind === 'changed') {
    const yours = yourTimeText({ dueDate: official.dueDate, dueTime: official.dueTime, timezone: deadline.timezone }, personZone)
    return (
      <FlagBox tone="violet" icon="refresh" title="Official date changed">
        <p>{`The app’s timeline now gives: ${official.to}.`}</p>
        {yours && <p className="text-xs">{yours}</p>}
        <p>{`You added it with: ${official.from}.`}</p>
        <Button variant="secondary" onClick={onUseNewDate} disabled={busy !== null}>
          <Icon name="refresh" className="h-4 w-4" />
          {busy === 'date' ? 'Saving…' : 'Use the new date'}
        </Button>
      </FlagBox>
    )
  }
  if (official.kind === 'removed')
    return (
      <FlagBox tone="slate" icon="minusCircle" title="No longer in the app’s timeline">
        <p>The app’s verified timeline doesn’t give this date any more. Check the official notice. You can stop following it below.</p>
      </FlagBox>
    )
  return null
}

const STATUS_HINTS: Record<DeadlineStatus, string> = { active: 'Still ahead of you.', completed: 'You’ve done it.', dismissed: 'Not for you, or no longer needed.' }

/** Status (Active / Done / Dismissed) and the reminder: each saved as soon as it is chosen. */
function StatusCard({ deadline, saved, quick, actions }: { deadline: StoredDeadline; saved: DeadlineFields; quick: ReturnType<typeof useQuickSave>; actions: DeadlineActions }) {
  const set = (next: Partial<DeadlineFields>, key: string, done: string) => void quick.act(key, () => actions.save(deadline, { ...saved, ...next }), done)
  const done: Record<DeadlineStatus, string> = { active: 'Marked active.', completed: 'Marked done.', dismissed: 'Dismissed.' }
  return (
    <WorkspaceCard icon="target" title="Status and reminder" subtitle="Private: only you can see them.">
      <div role="group" aria-label="Status" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
        {DEADLINE_STATUSES.map((s) => {
          const selected = deadline.status === s
          return (
            <button
              key={s}
              type="button"
              aria-pressed={selected}
              title={STATUS_HINTS[s]}
              disabled={quick.busy !== null}
              onClick={() => {
                if (!selected) set({ status: s }, `status-${s}`, done[s])
              }}
              className={cx(
                'min-h-11 rounded-lg px-2 text-sm font-semibold transition disabled:opacity-60',
                selected ? 'bg-white text-brand-800 shadow-sm ring-1 ring-brand-200' : 'text-slate-600 hover:text-slate-900',
              )}
            >
              {DEADLINE_STATUS_LABELS[s]}
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-pressed={deadline.reminderEnabled}
          disabled={quick.busy !== null}
          onClick={() => set({ reminderEnabled: !deadline.reminderEnabled }, 'reminder', deadline.reminderEnabled ? 'Reminder off.' : 'Reminder on.')}
          className={cx(
            'inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold ring-1 ring-inset transition disabled:opacity-60',
            deadline.reminderEnabled ? 'bg-brand-700 text-white ring-brand-700 hover:bg-brand-800' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50',
          )}
        >
          <Icon name="bell" className="h-4 w-4 shrink-0" />
          Remind me
        </button>
        <p className="text-sm text-slate-600">{deadline.reminderEnabled ? 'On: reminders show in the app only.' : 'Off: no reminders for this deadline.'}</p>
      </div>
    </WorkspaceCard>
  )
}

/** Whom an official deadline applies to: "2027 GKS-U, Embassy Track". */
function forWhom(d: StoredDeadline): string {
  const edition = [d.applicationYear, d.programme ? PROGRAMME_SHORT[d.programme] : null].filter((x) => x !== null).join(' ')
  return `${edition}, ${d.track ? TRACK_LABELS[d.track] : 'both tracks'}`
}

/** What the app's timeline says about an official deadline: its text, whom it is for, its sources (D45). */
function FromTimeline({ deadline, official }: { deadline: StoredDeadline; official: OfficialView }) {
  const event = official.kind === 'same' || official.kind === 'changed' ? official.event : null
  const sources = (event ? event.sourceIds : deadline.sourceId ? [deadline.sourceId as SourceId] : []) as SourceId[]
  return (
    <WorkspaceCard icon="shield" title="From the app’s timeline" subtitle={forWhom(deadline)}>
      {event ? (
        <div className="space-y-2 text-sm text-slate-800">
          <p className="font-medium text-slate-900">{event.date.display}</p>
          {event.who && <p>{`For: ${event.who}`}</p>}
          {event.detail && <p className="leading-relaxed">{event.detail}</p>}
          {event.updatedByNotice && (
            <p className="leading-relaxed">
              <span className="font-semibold">Date changed: </span>
              {event.updatedByNotice}
            </p>
          )}
          {event.tentative && <p className="text-amber-900">NIIED gives this date as tentative.</p>}
        </div>
      ) : (
        <p className="text-sm text-slate-700">This date is no longer in the app’s verified timeline.</p>
      )}
      <Sources ids={sources} />
      <p className="flex flex-wrap items-center gap-x-4 text-sm">
        {event?.noticeUrl && (
          <ExternalLink href={event.noticeUrl} className="min-h-11">
            Official notice
          </ExternalLink>
        )}
        <Link to="/timeline" className={cx(LINK_CLASS, 'inline-flex min-h-11 items-center')}>
          See it in the timeline
        </Link>
      </p>
    </WorkspaceCard>
  )
}

/**
 * The person's own deadline. Only the controls changed here are held as edits, on top of the deadline as saved; so
 * when it changes on another device, the latest shows and what was typed stays, ready to be saved again (D60).
 */
function EditForm({
  deadline,
  tasks,
  documents,
  actions,
  onDirty,
}: {
  deadline: StoredDeadline
  tasks: readonly StoredTask[] | null
  documents: readonly StoredDocument[] | null
  actions: DeadlineActions
  onDirty: (dirty: boolean) => void
}) {
  const base = useMemo(() => deadlineFields(deadline), [deadline])
  const saved = useMemo(() => toDeadlineForm(base), [base])
  const [edits, setEdits] = useState<Partial<DeadlineFormValues>>({})
  const [showAll, setShowAll] = useState(false)
  const [saveProblems, setSaveProblems] = useState<DeadlineProblem[]>([])
  const [notice, setNotice] = useState<Notice | null>(null)
  const [conflict, setConflict] = useState<StoredDeadline | null>(null)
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

  const values: DeadlineFormValues = { ...saved, ...edits }
  const fields = fromDeadlineForm(base, values)
  const changed = deadlineFormChanged(base, values)
  const problems = deadlineFormProblems(deadline.id, fields)
  useEffect(() => {
    onDirty(changed)
  }, [changed, onDirty])

  const problem = (field: DeadlineFormField) => (showAll && problems.find((p) => p.field === field)?.message) || saveProblems.find((p) => p.field === field)?.message || undefined

  const change = (field: DeadlineFormField) => (value: string) => {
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

  const cancel = () => {
    setEdits({})
    setShowAll(false)
    setSaveProblems([])
    setConflict(null)
    setNotice({ tone: 'info', text: 'Changes undone.' })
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
    const result = await actions.save(deadline, fields)
    running.current = false
    if (!mounted.current) return
    setBusy(false)
    if (result.ok) {
      // What was saved now shows as stored; anything changed while saving stays as typed.
      setEdits((current) => {
        const next = { ...current }
        for (const key of Object.keys(sent) as DeadlineFormField[]) if (next[key] === sent[key]) delete next[key]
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

  const fieldProps = { idPrefix: 'deadline', values, change, problem }
  return (
    <WorkspaceCard icon="pen" title="Edit this deadline" subtitle="Private: only you can see it.">
      <form ref={form} noValidate onSubmit={(e) => void submit(e)} aria-label="Edit this deadline" aria-busy={busy || undefined} className="space-y-4">
        <WhenFields {...fieldProps} />
        <MoreFields {...fieldProps} tasks={tasks} documents={documents} />
        {conflict && <Latest deadline={conflict} />}
        <NoticeLine notice={notice} busy={busy} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={busy} className="min-w-28">
            {busy ? 'Saving…' : 'Save'}
          </Button>
          {changed && !busy && (
            <>
              <Button variant="secondary" onClick={cancel}>
                Cancel
              </Button>
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-800">
                <Icon name="pen" className="h-4 w-4 shrink-0" />
                Not saved yet
              </span>
            </>
          )}
        </div>
      </form>
    </WorkspaceCard>
  )
}

/** The deadline as saved on the other device, so the person can compare it with what they typed. */
function Latest({ deadline }: { deadline: StoredDeadline }) {
  const rows: [string, string][] = [
    ['Title', deadline.title],
    ['Due', dueText(deadline)],
    ['Time zone', zoneName(deadline.timezone)],
    ['Description', deadline.description ?? 'None'],
    ['Status', DEADLINE_STATUS_LABELS[deadline.status]],
  ]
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

/** The calendar file of this deadline, and delete ("Stop following" for an official one), asked first. */
function Manage({ deadline, now, busy, onDelete }: { deadline: StoredDeadline; now: number; busy: string | null; onDelete: () => Promise<DeadlineWriteResult<void>> }) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const question = useRef<HTMLParagraphElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  // The question gets focus when it opens; the button that opened it gets it back when it closes.
  const asked = useRef(false)
  useEffect(() => {
    if (confirming) question.current?.focus()
    else if (asked.current) opener.current?.focus()
    asked.current = confirming
  }, [confirming])

  const official = deadline.kind === 'official'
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
    <WorkspaceCard icon="settings" tone="slate" title={official ? 'Calendar and following' : 'Calendar and delete'}>
      <div className="space-y-1">
        <Button variant="secondary" onClick={() => downloadCalendar(deadlineFileName(deadline.id), calendarText([deadline], now))} className="w-full sm:w-auto">
          <Icon name="download" className="h-4 w-4" />
          Download (.ics)
        </Button>
        <p className="text-sm text-slate-600">For your calendar app. It won’t update there: download it again after a change.</p>
      </div>
      {!confirming && (
        <button
          ref={opener}
          type="button"
          onClick={() => setConfirming(true)}
          disabled={busy !== null}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-rose-700 ring-1 ring-inset ring-rose-300 transition hover:bg-rose-50 disabled:opacity-50 sm:w-auto"
        >
          <Icon name={official ? 'minusCircle' : 'trash'} className="h-4 w-4" />
          {official ? 'Stop following' : 'Delete'}
        </button>
      )}
      {confirming && (
        <div className="space-y-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-900 ring-1 ring-inset ring-rose-200">
          <p ref={question} tabIndex={-1} className="font-semibold outline-none">
            {official ? `Stop following “${deadline.title}”? You can add it again from the timeline while it’s ahead.` : `Delete “${deadline.title}”? This can’t be undone.`}
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={() => void remove()} disabled={deleting}>
              {deleting ? (official ? 'Stopping…' : 'Deleting…') : official ? 'Yes, stop following' : 'Yes, delete'}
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
