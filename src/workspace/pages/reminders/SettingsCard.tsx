import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import { Button } from '../../../components/ui'
import type { ReminderActions } from '../../data/useReminders'
import type { ReminderSettings } from '../../domain/reminders'
import { LeaveGuard } from '../../ui/LeaveGuard'
import { Chip, WorkspaceCard } from '../../ui/parts'
import { DateInput } from '../profile/fields'
import { PlainSelect } from '../roadmap/fields'
import { LINK_CLASS } from '../roadmap/format'
import { NoticeLine, type Notice } from '../roadmap/parts'
import { DAYS_BEFORE_OPTIONS, EXPIRY_DAYS_BEFORE_OPTIONS, fromValues, settingsChanged, settingsProblems, toValues, type SettingsField, type SettingsProblem, type SettingsValues } from './settingsForm'

/**
 * Reminder settings (PRD §12.1, §12.3; docs/phase-2/stage-4-plan.md D42, D54): reminders on or off, each kind on or
 * off, how many days before, expiry reminders from, and a pause. The time zone is the profile's. Email and phone
 * notifications are shown as not available, never as on (D42), and the browser is never asked for notification
 * permission. "Saved." shows only once Firestore has confirmed the save; a failed save keeps what was chosen.
 */
export function SettingsCard({
  settings,
  actions,
  zone,
  zoneFromProfile,
  today,
}: {
  /** The settings in use (the person's, or the defaults). */
  settings: ReminderSettings
  actions: ReminderActions
  zone: string
  /** True when the zone is the profile's; false when it is this device's. */
  zoneFromProfile: boolean
  today: string
}) {
  const [edits, setEdits] = useState<Partial<SettingsValues>>({})
  const [notice, setNotice] = useState<Notice | null>(null)
  const [showProblems, setShowProblems] = useState(false)
  const [saveProblems, setSaveProblems] = useState<SettingsProblem[]>([])
  const [saving, setSaving] = useState(false)
  const running = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const values: SettingsValues = { ...toValues(settings), ...edits }
  const changed = settingsChanged(settings, values)
  const problems = settingsProblems(values, settings, today)
  const problemFor = (field: SettingsField) => (showProblems ? problems.find((p) => p.field === field)?.message : undefined) ?? saveProblems.find((p) => p.field === field)?.message

  const change = <K extends SettingsField>(field: K, value: SettingsValues[K]) => {
    setEdits((current) => ({ ...current, [field]: value }))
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
      setShowProblems(true)
      setNotice({ tone: 'error', text: 'Some settings need a change before they can be saved.' })
      focusField(problems[0].field)
      return
    }
    running.current = true
    setSaving(true)
    setNotice(null)
    const sent = values
    const result = await actions.saveSettings(fromValues(values))
    running.current = false
    if (!mounted.current) return
    setSaving(false)
    if (result.ok) {
      // What was saved now shows as stored. Anything changed while saving stays as chosen.
      setEdits((current) => Object.fromEntries(Object.entries(current).filter(([key, value]) => sent[key as SettingsField] !== value)))
      setShowProblems(false)
      setSaveProblems([])
      setNotice({ tone: 'info', text: result.value.length > 0 ? 'Saved.' : 'No changes to save.' })
    } else {
      const mine: SettingsProblem[] = (result.problems ?? []).flatMap((field) => (field in values ? [{ field: field as SettingsField, message: 'Choose from the list.' }] : []))
      setSaveProblems(mine)
      setNotice({ tone: 'error', text: result.message })
      if (mine.length > 0) focusField(mine[0].field)
    }
  }

  return (
    <WorkspaceCard icon="settings" tone="slate" title="Reminder settings" headingProps={{ id: 'reminder-settings' }}>
      <form ref={form} noValidate onSubmit={(e) => void submit(e)} aria-labelledby="reminder-settings" aria-busy={saving || undefined} className="space-y-5">
        <Check
          id="reminders-in-app"
          name="inAppEnabled"
          label="Reminders in the app"
          hint="Off: nothing shows here, on the Overview or by the bell."
          checked={values.inAppEnabled}
          onChange={(v) => change('inAppEnabled', v)}
        />

        <fieldset className="min-w-0 space-y-2">
          <legend className="text-sm font-semibold text-slate-900">Remind me about</legend>
          <Check id="reminders-tasks" name="taskReminders" label="Tasks with a due date" checked={values.taskReminders} onChange={(v) => change('taskReminders', v)} />
          <Check id="reminders-deadlines" name="deadlineReminders" label="Deadlines" checked={values.deadlineReminders} onChange={(v) => change('deadlineReminders', v)} />
          <Check
            id="reminders-expiry"
            name="documentExpiryReminders"
            label="Document expiry dates"
            checked={values.documentExpiryReminders}
            onChange={(v) => change('documentExpiryReminders', v)}
          />
        </fieldset>

        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <PlainSelect
            id="reminders-days-before"
            name="daysBefore"
            label="Remind me before tasks and deadlines"
            value={values.daysBefore}
            onChange={(v) => change('daysBefore', v)}
            options={DAYS_BEFORE_OPTIONS}
            problem={problemFor('daysBefore')}
          />
          <PlainSelect
            id="reminders-expiry-before"
            name="expiryDaysBefore"
            label="Expiry reminders from"
            value={values.expiryDaysBefore}
            onChange={(v) => change('expiryDaysBefore', v)}
            options={EXPIRY_DAYS_BEFORE_OPTIONS}
            hint="Renewing a document can take weeks."
            problem={problemFor('expiryDaysBefore')}
          />
          <DateInput
            id="reminders-pause"
            name="pausedUntil"
            label="Pause until"
            value={values.pausedUntil}
            onChange={(v) => change('pausedUntil', v)}
            hint="No reminders until the end of this day. Leave it empty for no pause."
            problem={problemFor('pausedUntil')}
            after={
              values.pausedUntil !== '' ? (
                <Button variant="ghost" onClick={() => change('pausedUntil', '')} className="mt-1 px-2">
                  No pause
                </Button>
              ) : undefined
            }
          />
        </div>

        <p className="flex items-start gap-2 text-sm text-slate-700">
          <Icon name="globe" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <span>
            {zoneFromProfile ? `Times use your time zone: ${zone}. ` : `Times use this device’s time zone: ${zone}. `}
            {zoneFromProfile ? 'Change it in ' : 'Set yours in '}
            <Link to="/workspace/profile" className={LINK_CLASS}>
              My profile
            </Link>
            .
          </span>
        </p>

        <div>
          <h3 className="text-sm font-semibold text-slate-900">Where reminders show</h3>
          <ul className="mt-2 divide-y divide-slate-100 rounded-xl ring-1 ring-inset ring-slate-200">
            <Channel icon="bell" label="In the app">
              {values.inAppEnabled ? (
                <Chip tone="emerald" icon="check">
                  On
                </Chip>
              ) : (
                <Chip tone="slate">Off</Chip>
              )}
            </Channel>
            <Channel icon="mail" label="Email">
              <Chip tone="slate">Not available yet</Chip>
            </Channel>
            <Channel icon="phone" label="Phone notifications">
              <Chip tone="slate">Not available yet</Chip>
            </Channel>
          </ul>
          <p className="mt-2 text-sm text-slate-600">Reminders show when you open the app. Nothing is sent to your email or phone.</p>
        </div>

        <NoticeLine notice={notice} busy={saving} />
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
          <Button type="submit" disabled={saving} className="min-w-28">
            {saving ? 'Saving…' : 'Save settings'}
          </Button>
          {changed && !saving && (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-800">
              <Icon name="pen" className="h-4 w-4 shrink-0" />
              Not saved yet
            </span>
          )}
        </div>
      </form>
      <LeaveGuard active={changed} />
    </WorkspaceCard>
  )
}

/** A labelled checkbox, tall enough to tap, with an optional hint joined to it. */
function Check({ id, name, label, hint, checked, onChange }: { id: string; name: string; label: string; hint?: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 ring-1 ring-inset ring-slate-200">
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-3 py-2 text-sm font-medium text-slate-900">
        <input
          id={id}
          name={name}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="h-5 w-5 shrink-0 accent-brand-700"
        />
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="-mt-1 pb-2 pl-8 text-sm text-slate-600">
          {hint}
        </p>
      )}
    </div>
  )
}

function Channel({ icon, label, children }: { icon: 'bell' | 'mail' | 'phone'; label: string; children: ReactNode }) {
  return (
    <li className="flex min-h-11 items-center gap-3 px-3 py-2">
      <Icon name={icon} className="h-5 w-5 shrink-0 text-slate-500" />
      <span className="min-w-0 flex-1 text-sm font-medium text-slate-900">{label}</span>
      {children}
    </li>
  )
}
