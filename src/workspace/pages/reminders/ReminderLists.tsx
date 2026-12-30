import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { cx } from '../../../components/cx'
import { Fold } from '../../../components/fold'
import { plural } from '../../../components/foldCounts'
import { Icon } from '../../../components/Icon'
import { Button } from '../../../components/ui'
import type { ReminderActions, RemindersView } from '../../data/useReminders'
import type { HistoryEntry, Reminder } from '../../domain/reminderPlan'
import { longDate } from '../../domain/zonedTime'
import { Chip, EmptyState, IconBadge, WorkspaceCard } from '../../ui/parts'
import { REMINDER_ICONS } from './format'
import { ReminderKindChip, ReminderSummary } from './parts'

/**
 * The reminders due now, with Dismiss and Undo, and the earlier ones (PRD §12.1, §12.3; docs/phase-2/stage-4-plan.md
 * D52, D53). Dismiss takes a reminder away at once; Undo stays until the next action, and a dismissed reminder that is
 * still due can also be restored from "Earlier".
 */

interface Notice {
  tone: 'error' | 'info'
  text: string
}

/** What a reminder's record is, when the record is no longer there (deleted on another device). */
const GONE: Record<HistoryEntry['entityType'], string> = {
  task: 'A task no longer in your roadmap',
  deadline: 'A deadline no longer in your list',
  document: 'A document no longer in your list',
}

export function ReminderLists({ view, actions }: { view: RemindersView; actions: ReminderActions }) {
  const [notice, setNotice] = useState<Notice | null>(null)
  const [undo, setUndo] = useState<Reminder | null>(null)
  const [busy, setBusy] = useState(false)
  const running = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  /** One change at a time; its message replaces the last one. */
  const change = async (reminder: Reminder, dismiss: boolean) => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setNotice(null)
    setUndo(null)
    const result = dismiss ? await actions.dismiss(reminder) : await actions.restore(reminder)
    running.current = false
    if (!mounted.current) return
    setBusy(false)
    if (!result.ok) setNotice({ tone: 'error', text: result.message })
    else if (dismiss) {
      setUndo(reminder)
      setNotice({ tone: 'info', text: `Dismissed: “${reminder.title}”.` })
    } else setNotice({ tone: 'info', text: `Back in your reminders: “${reminder.title}”.` })
  }

  const { settings, current, history } = view
  const paused = settings.inAppEnabled && settings.pausedUntil !== null && settings.pausedUntil >= view.today
  return (
    <>
      <WorkspaceCard
        icon="bell"
        tone="amber"
        title="Now"
        subtitle={settings.inAppEnabled && !paused ? (current.length === 0 ? 'Nothing due' : `${plural(current.length, 'reminder')} due`) : undefined}
      >
        <ActionNotice notice={notice} busy={busy} undo={undo} onUndo={(r) => void change(r, false)} />
        {!settings.inAppEnabled ? (
          <EmptyState icon="bell" title="Reminders are off">
            Turn them on in Reminder settings below.
          </EmptyState>
        ) : paused ? (
          <EmptyState icon="clock" title="Reminders are paused">
            {`Until the end of ${longDate(settings.pausedUntil!)}. Change it in Reminder settings below.`}
          </EmptyState>
        ) : current.length === 0 ? (
          <EmptyState icon="checkCircle" title="Nothing due right now">
            Tasks, deadlines and expiry dates show here when they’re near.
          </EmptyState>
        ) : (
          <ul aria-label="Reminders due now" className="space-y-2">
            {current.map((r) => (
              <li key={r.id} className={cx('flex flex-wrap items-center gap-3 rounded-xl border bg-white p-3', r.severity === 'overdue' ? 'border-rose-200' : 'border-slate-200')}>
                <ReminderSummary reminder={r} />
                <Button variant="secondary" onClick={() => void change(r, true)} disabled={busy} label={`Dismiss: “${r.title}”`} className="ml-auto">
                  <Icon name="x" className="h-4 w-4" />
                  Dismiss
                </Button>
              </li>
            ))}
          </ul>
        )}
      </WorkspaceCard>

      <Fold
        id="earlier"
        icon="clock"
        title="Earlier"
        hint="Dismissed, or no longer due."
        counts={[{ label: history.length > 0 ? plural(history.length, 'reminder') : '', tone: 'neutral' }]}
      >
        {history.length === 0 ? (
          <p className="text-sm text-slate-600">Nothing here yet.</p>
        ) : (
          <ul className="space-y-2">
            {history.map((entry) => (
              <HistoryRow key={entry.id} entry={entry} busy={busy} onRestore={(r) => void change(r, false)} />
            ))}
          </ul>
        )}
      </Fold>
    </>
  )
}

function HistoryRow({ entry, busy, onRestore }: { entry: HistoryEntry; busy: boolean; onRestore: (reminder: Reminder) => void }) {
  const title = entry.title ?? GONE[entry.entityType]
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <span className="flex min-w-0 flex-1 items-start gap-3">
        <IconBadge icon={REMINDER_ICONS[entry.type]} tone="slate" />
        <span className="min-w-0 flex-1">
          {entry.href ? (
            <Link to={entry.href} className="block font-semibold leading-snug break-words text-slate-900 underline-offset-2 hover:underline">
              {title}
            </Link>
          ) : (
            <span className="block font-semibold leading-snug text-slate-700">{title}</span>
          )}
          <span className="mt-0.5 block text-sm text-slate-600">{entry.text}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            <ReminderKindChip entityType={entry.entityType} entityId={entry.entityId} />
            {entry.dismissed && (
              <Chip tone="slate" icon="x">
                Dismissed
              </Chip>
            )}
            {entry.reminder === null && (
              <Chip tone="slate" icon="minusCircle">
                No longer due
              </Chip>
            )}
          </span>
        </span>
      </span>
      {entry.dismissed && entry.reminder && (
        <Button variant="secondary" onClick={() => onRestore(entry.reminder!)} disabled={busy} label={`Restore: “${title}”`} className="ml-auto">
          <Icon name="undo" className="h-4 w-4" />
          Restore
        </Button>
      )}
    </li>
  )
}

/**
 * The message after Dismiss, Undo or Restore: errors as an alert, news as a status message, and Undo after a
 * dismissal. The dismissed reminder's button is gone by then: focus comes here, so keyboard users can undo at once.
 */
function ActionNotice({ notice, busy, undo, onUndo }: { notice: Notice | null; busy: boolean; undo: Reminder | null; onUndo: (reminder: Reminder) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (busy || !notice) return
    const active = document.activeElement
    if (!active || active === document.body) ref.current?.focus()
  }, [busy, notice])
  return (
    <div ref={ref} tabIndex={-1} className="space-y-2 outline-none">
      {notice?.tone === 'error' && (
        <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
          {notice.text}
        </p>
      )}
      <div
        className={cx(
          notice?.tone === 'info' && 'flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-200',
        )}
      >
        <p role="status" className="flex min-w-0 flex-1 items-center gap-2">
          {notice?.tone === 'info' && <Icon name="checkCircle" className="h-4 w-4 shrink-0" />}
          {notice?.tone === 'info' ? notice.text : ''}
        </p>
        {notice?.tone === 'info' && undo && (
          <Button variant="ghost" onClick={() => onUndo(undo)} disabled={busy} className="px-3">
            <Icon name="undo" className="h-4 w-4" />
            Undo
          </Button>
        )}
      </div>
    </div>
  )
}
