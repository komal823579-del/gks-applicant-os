import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from '../../../components/cx'
import { Icon, type IconName } from '../../../components/Icon'
import { Button } from '../../../components/ui'
import type { RemoveEntryResult, SavedEntry, UpdateEntryResult } from '../../data/savedStore'
import { PRIORITIES, PRIORITY_LABELS, SAVED_NOTE_MAX, SAVED_STATUS_LABELS, SAVED_STATUSES, type Priority, type SavedProblem, type SavedStatus } from '../../domain/saved'
import { draftChanged, type SavedDraft } from '../../domain/savedView'
import { Chip, IconBadge, PriorityChip, SavedStatusChip } from '../../ui/parts'

/**
 * One saved university or department on My universities (PRD §8.1, §8.2): the current public facts, the person's
 * status, priority and private note, and the actions. Editing happens in place; the draft is kept by the page, so
 * changing views or filters never loses what was typed.
 */

export interface CompareChoice {
  checked: boolean
  /** Three are chosen already. */
  full: boolean
  onToggle: () => void
}

export interface SavedCardProps {
  entry: SavedEntry
  icon: IconName
  /** The current public name, or the "no longer in the app’s information" label. */
  title: string
  /** The public page of the entry; none when it is no longer in the app’s files. */
  to?: string
  /** Under the title: Korean name, university, region. */
  subtitle?: ReactNode
  /** Facts from the app's files. */
  children?: ReactNode
  /** Where the entry doesn't fit the profile (PRD §8.3). */
  fit: string[]
  draft: SavedDraft | undefined
  compare?: CompareChoice
  onEdit: () => void
  onDraft: (patch: Partial<SavedDraft>) => void
  /** Drops the draft: the form closes. */
  onClose: () => void
  /** Saves the draft as it is now. */
  onSave: () => Promise<UpdateEntryResult>
  onRemove: () => Promise<RemoveEntryResult>
}

const FIELD_CLASS =
  'mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200'

export function SavedCard(props: SavedCardProps) {
  const { entry, icon, title, to, subtitle, children, fit, draft, compare } = props
  const headingId = useId()
  const [notice, setNotice] = useState<{ tone: 'info' | 'error'; text: string } | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [removing, setRemoving] = useState(false)
  const editButton = useRef<HTMLButtonElement>(null)
  const removeButton = useRef<HTMLButtonElement>(null)
  const keepButton = useRef<HTMLButtonElement>(null)
  // Where focus goes after the form closes or the question is answered.
  const [focusTarget, setFocusTarget] = useState<{ to: 'edit' | 'remove' | 'keep'; n: number } | null>(null)
  useEffect(() => {
    if (!focusTarget) return
    const target = { edit: editButton, remove: removeButton, keep: keepButton }[focusTarget.to]
    target.current?.focus()
  }, [focusTarget])
  const focusOn = (to: 'edit' | 'remove' | 'keep') => setFocusTarget((f) => ({ to, n: (f?.n ?? 0) + 1 }))

  const remove = async () => {
    if (removing) return
    setRemoving(true)
    setNotice(null)
    const result = await props.onRemove()
    // On success the page takes the card away and says so.
    if (!result.ok) {
      setRemoving(false)
      setNotice({ tone: 'error', text: result.message })
    }
  }

  const askRemove = () => {
    if (entry.privateNote) {
      setConfirming(true)
      focusOn('keep')
    } else void remove()
  }

  return (
    <article aria-labelledby={headingId} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <IconBadge icon={icon} tone={to ? 'brand' : 'slate'} />
        <div className="min-w-0 flex-1">
          <h3 id={headingId} className="font-semibold text-slate-900">
            {to ? (
              <Link to={to} className="text-brand-800 underline-offset-2 hover:underline">
                {title}
              </Link>
            ) : (
              title
            )}
          </h3>
          {subtitle && <div className="mt-0.5 space-y-0.5 text-sm text-slate-600">{subtitle}</div>}
        </div>
      </div>

      {children}

      <div className="flex flex-wrap gap-1.5">
        <SavedStatusChip status={entry.status} />
        {entry.priority && <PriorityChip priority={entry.priority} />}
        {fit.map((label) => (
          <Chip key={label} tone="amber" icon="alert">
            {label}
          </Chip>
        ))}
      </div>

      {draft ? (
        <EditForm
          {...props}
          draft={draft}
          headingId={headingId}
          onSaved={() => {
            setNotice({ tone: 'info', text: 'Saved.' })
            focusOn('edit')
          }}
          onCancelled={() => {
            setNotice(null)
            focusOn('edit')
          }}
        />
      ) : (
        <>
          {entry.privateNote && (
            <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-inset ring-slate-200">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Icon name="pen" className="h-3.5 w-3.5" />
                Private note
              </p>
              <p className="mt-0.5 line-clamp-2 whitespace-pre-line break-words text-sm text-slate-800">{entry.privateNote}</p>
            </div>
          )}
          <p role="status" className={cx(notice?.tone === 'info' ? 'flex items-center gap-1.5 text-sm font-medium text-emerald-800' : 'sr-only')}>
            {notice?.tone === 'info' && <Icon name="checkCircle" className="h-4 w-4 shrink-0" />}
            {notice?.tone === 'info' ? notice.text : ''}
          </p>
          {notice?.tone === 'error' && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
              {notice.text}
            </p>
          )}
          {confirming ? (
            <div role="group" aria-labelledby={`${headingId}-confirm`} className="rounded-xl bg-rose-50 p-3 ring-1 ring-inset ring-rose-200">
              <p id={`${headingId}-confirm`} className="text-sm font-medium text-rose-900">
                Remove this entry? Your private note will be deleted too.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void remove()}
                  aria-busy={removing || undefined}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800"
                >
                  <Icon name="trash" className="h-4 w-4" />
                  {removing ? 'Removing…' : 'Remove'}
                </button>
                <button
                  ref={keepButton}
                  type="button"
                  onClick={() => {
                    setConfirming(false)
                    focusOn('remove')
                  }}
                  className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
                >
                  Keep it
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                aria-label={`Edit: ${title}`}
                ref={editButton}
                type="button"
                onClick={() => {
                  setNotice(null)
                  props.onEdit()
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
              >
                <Icon name="pen" className="h-4 w-4" />
                Edit
              </button>
              <button
                ref={removeButton}
                type="button"
                onClick={askRemove}
                aria-busy={removing || undefined}
                aria-label={`${removing ? 'Removing…' : 'Remove'}: ${title}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50"
              >
                <Icon name="trash" className="h-4 w-4" />
                {removing ? 'Removing…' : 'Remove'}
              </button>
              {compare && (
                <label className="ml-auto inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-2 text-sm font-medium text-slate-700 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60">
                  <input type="checkbox" aria-label={`Compare: ${title}`} checked={compare.checked} disabled={!compare.checked && compare.full} onChange={compare.onToggle} className="h-4 w-4 accent-brand-700" />
                  Compare
                </label>
              )}
            </div>
          )}
        </>
      )}
    </article>
  )
}

const STATUS_OPTIONS = SAVED_STATUSES.map((s) => ({ value: s, label: SAVED_STATUS_LABELS[s] }))
const PRIORITY_OPTIONS: { value: Priority | ''; label: string }[] = [{ value: '', label: 'No priority' }, ...PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))]

/** Status, priority and the private note, with Save and Cancel (PRD §8.1). Problems show at the note before sending. */
function EditForm({
  entry,
  title,
  draft,
  headingId,
  onDraft,
  onClose,
  onSave,
  onSaved,
  onCancelled,
}: SavedCardProps & { draft: SavedDraft; headingId: string; onSaved: () => void; onCancelled: () => void }) {
  const id = useId()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [problems, setProblems] = useState<SavedProblem[]>([])
  const status = useRef<HTMLSelectElement>(null)
  const note = useRef<HTMLTextAreaElement>(null)
  // The draft as shown now, to see after a save whether it was changed meanwhile.
  const latest = useRef(draft)
  useEffect(() => {
    latest.current = draft
  }, [draft])
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    status.current?.focus()
    return () => {
      mounted.current = false
    }
  }, [])

  const changed = draftChanged(draft, entry)
  const noteProblem = problems.find((p) => p.field === 'privateNote')?.message

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setError(null)
    const sent = draft
    const result = await onSave()
    if (!mounted.current) return
    setSaving(false)
    if (result.ok) {
      // Changed again while saving: the form stays open with those changes, marked as not saved yet.
      const now = latest.current
      if (now.status === sent.status && now.priority === sent.priority && now.note === sent.note) {
        onClose()
        onSaved()
      }
      return
    }
    setError(result.message)
    setProblems(result.problems ?? [])
    if (result.problems?.some((p) => p.field === 'privateNote')) note.current?.focus()
  }

  const describedBy = [`${id}-count`, noteProblem ? `${id}-problem` : null].filter(Boolean).join(' ')
  return (
    <form noValidate onSubmit={(e) => void submit(e)} aria-labelledby={headingId} aria-busy={saving || undefined} className="space-y-3 border-t border-slate-100 pt-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-status`} className="block text-sm font-medium text-slate-800">
            Status
          </label>
          <select ref={status} id={`${id}-status`} value={draft.status} onChange={(e) => onDraft({ status: e.target.value as SavedStatus })} className={FIELD_CLASS}>
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-priority`} className="block text-sm font-medium text-slate-800">
            Priority
          </label>
          <select id={`${id}-priority`} value={draft.priority} onChange={(e) => onDraft({ priority: e.target.value as Priority | '' })} className={FIELD_CLASS}>
            {PRIORITY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-note`} className="block text-sm font-medium text-slate-800">
          Private note
        </label>
        <textarea
          ref={note}
          id={`${id}-note`}
          value={draft.note}
          rows={4}
          maxLength={SAVED_NOTE_MAX}
          onChange={(e) => {
            onDraft({ note: e.target.value })
            setProblems([])
          }}
          aria-invalid={noteProblem ? true : undefined}
          aria-describedby={describedBy}
          className={cx(FIELD_CLASS, 'py-2', noteProblem && 'border-rose-400 ring-2 ring-rose-300')}
        />
        <p id={`${id}-count`} className="mt-1 text-xs text-slate-600">
          Only you can see it. {draft.note.length} of {SAVED_NOTE_MAX} characters.
        </p>
        {noteProblem && (
          <p id={`${id}-problem`} className="mt-1 flex items-start gap-1.5 text-sm font-medium text-rose-700">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{noteProblem}</span>
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" className="min-w-24" label={`${saving ? 'Saving…' : 'Save'}: ${title}`}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            onClose()
            onCancelled()
          }}
        >
          Cancel
        </Button>
        {changed && !saving && (
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-800">
            <Icon name="pen" className="h-4 w-4 shrink-0" />
            Not saved yet
          </span>
        )}
      </div>
    </form>
  )
}
