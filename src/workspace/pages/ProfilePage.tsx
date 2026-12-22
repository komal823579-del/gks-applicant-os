import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useBlocker } from 'react-router'
import { cx } from '../../components/cx'
import { Icon } from '../../components/Icon'
import { Button, ButtonLink, Callout, Card, PageHeader } from '../../components/ui'
import type { StoredProfile } from '../data/profileRepository'
import { PROFILE_MESSAGES, profileFields, useProfileRecord, type SaveResult } from '../data/useProfileRecord'
import { PREVIEW_NOTICE } from '../domain/account'
import { countryOptions } from '../domain/countries'
import {
  CURRENT_EDUCATION,
  GRADUATION_STATUSES,
  PROGRAMMES,
  STAGES,
  STUDY_LANGUAGES,
  TEXT_LIMITS,
  TRACKS,
  YEAR_RANGE,
  type ProfileFields,
  type ProfileProblem,
} from '../domain/profile'
import {
  deviceTimeZone,
  levelChoices,
  partChanged,
  partProblems,
  PROFILE_PARTS,
  timeZoneLabel,
  timeZoneOptions,
  toFormValues,
  withPartValues,
  type FormValues,
  type PartId,
  type ProfilePart,
} from '../domain/profileForm'
import {
  CURRENT_EDUCATION_LABELS,
  EDITABLE_FIELDS,
  FIELD_LABELS,
  filledDetails,
  GRADUATION_LABELS,
  LEVEL_LABELS,
  PROGRAMME_LABELS,
  STAGE_LABELS,
  STUDY_LANGUAGE_LABELS,
  TRACK_LABELS,
  type EditableField,
} from '../domain/profileView'
import { DateInput, SelectInput, TextInput, type Option } from './profile/fields'
import { WorkspaceGate } from './WorkspaceGate'

/**
 * My profile (docs/phase-2/stage-2-plan.md §5): the planning details, all optional, in three short parts that are each
 * saved on their own (PRD §6, §20.3, §20.4). Problems show at the field before anything is sent; "Saved." shows only
 * once Firestore has confirmed the save; a failed, offline or slow save keeps what was typed (PRD §23).
 */
export function ProfilePage() {
  return (
    <div className="space-y-5">
      <PageHeader title="My profile" back={{ to: '/workspace', label: 'Dashboard' }} intro="All optional. Fill in what you know and change it any time." />
      <Callout tone="warn" icon="alert">
        {PREVIEW_NOTICE}
      </Callout>
      <WorkspaceGate>{(user) => <ProfileEditor uid={user.uid} />}</WorkspaceGate>
    </div>
  )
}

const LINK_CLASS = 'font-medium text-brand-700 underline underline-offset-2'

const SAVED = 'Saved.'
const NO_CHANGES = 'No changes to save.'

/** Reads the profile, then shows the parts; or says why it can't. */
function ProfileEditor({ uid }: { uid: string }) {
  const { load, reload, save } = useProfileRecord(uid)
  const region = useRef<HTMLDivElement>(null)
  // "Try again" disappears while the profile is read again: focus then goes to what is shown next.
  const retried = useRef(false)
  useEffect(() => {
    if (!retried.current || load.state === 'loading') return
    retried.current = false
    region.current?.focus()
  }, [load.state])

  const profile: StoredProfile | null = load.state === 'loaded' ? load.profile : null
  const saved = useMemo(() => (profile ? profileFields(profile) : null), [profile])

  return (
    <div ref={region} tabIndex={-1} className="outline-none">
      {load.state === 'loading' && (
        <Card>
          <p role="status" className="flex items-center gap-2 text-slate-700">
            <Icon name="clock" className="h-5 w-5 shrink-0 text-brand-700" />
            Opening your profile…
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
      {load.state === 'missing' && (
        <Card className="space-y-3">
          <p role="status" className="text-slate-700">
            {PROFILE_MESSAGES.noProfile}
          </p>
          <ButtonLink to="/account" className="w-full sm:w-auto">
            Go to the account page
          </ButtonLink>
        </Card>
      )}
      {saved && <ProfileParts saved={saved} save={save} />}
    </div>
  )
}

/** The filled count (never a score, PRD §6.4) and the three parts. One part saves at a time. */
function ProfileParts({ saved, save }: { saved: ProfileFields; save: (fields: ProfileFields) => Promise<SaveResult> }) {
  const [saving, setSaving] = useState<PartId | null>(null)
  const running = useRef(false)
  const filled = filledDetails(saved).filled.length
  // Parts with changes not saved yet: leaving the page then asks first (PRD §23: never discard silently).
  const [unsaved, setUnsaved] = useState<Partial<Record<PartId, boolean>>>({})
  const onDirty = useCallback((part: PartId, dirty: boolean) => {
    setUnsaved((current) => (Boolean(current[part]) === dirty ? current : { ...current, [part]: dirty }))
  }, [])

  const begin = (part: PartId) => {
    if (running.current) return false
    running.current = true
    setSaving(part)
    return true
  }
  const end = () => {
    running.current = false
    setSaving(null)
  }

  return (
    <div className="space-y-5">
      <Card as="div" className="space-y-1">
        <p className="flex items-center gap-2 font-semibold text-slate-900">
          <Icon name="user" className="h-5 w-5 shrink-0 text-brand-700" />
          {`${filled} of ${EDITABLE_FIELDS.length} details filled in`}
        </p>
        <p className="text-sm leading-relaxed text-slate-600">
          Your profile isn’t an eligibility check. For the official rules, see the{' '}
          <Link to="/eligibility" className={LINK_CLASS}>
            Eligibility Guide
          </Link>
          .
        </p>
      </Card>
      {PROFILE_PARTS.map((part) => (
        <PartForm key={part.id} part={part} saved={saved} save={save} saving={saving} begin={begin} end={end} onDirty={onDirty} />
      ))}
      <LeaveGuard active={Object.values(unsaved).some(Boolean)} />
    </div>
  )
}

/**
 * While a part has changes not saved yet: moving to another page in the app asks first, in a small panel at the
 * bottom of the screen; closing or reloading the tab gets the browser's own question.
 */
function LeaveGuard({ active }: { active: boolean }) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => active && currentLocation.pathname !== nextLocation.pathname)
  const stay = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!active) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [active])

  // Nothing left to save (saved, or the edits undone): let a waiting move go ahead.
  useEffect(() => {
    if (!active && blocker.state === 'blocked') blocker.proceed()
  }, [active, blocker])

  const blocked = blocker.state === 'blocked'
  useEffect(() => {
    if (blocked) stay.current?.focus()
  }, [blocked])

  if (!blocked) return null
  return (
    <div className="fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 md:bottom-6">
      <div
        role="alertdialog"
        aria-labelledby="profile-leave-title"
        aria-describedby="profile-leave-text"
        onKeyDown={(e) => {
          if (e.key === 'Escape') blocker.reset()
        }}
        className="w-full max-w-md rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-lg"
      >
        <p id="profile-leave-title" className="font-semibold">
          Leave without saving?
        </p>
        <p id="profile-leave-text" className="mt-1 text-sm text-slate-200">
          Some changes on this page aren’t saved yet.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button ref={stay} type="button" onClick={() => blocker.reset()} className="min-h-11 rounded-xl bg-white px-4 text-sm font-semibold text-slate-900">
            Stay on this page
          </button>
          <button type="button" onClick={() => blocker.proceed()} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-white ring-1 ring-inset ring-white/40 hover:bg-white/10">
            Leave without saving
          </button>
        </div>
      </div>
    </div>
  )
}

interface Notice {
  tone: 'error' | 'info'
  text: string
}

/**
 * A part's message: errors as an alert, news ("Saved.") as a status message. If focus was lost while saving (the
 * button is disabled meanwhile), it comes here, so keyboard users carry on from the part they saved.
 */
function PartNotice({ notice, busy }: { notice: Notice | null; busy: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (busy || !notice) return
    const active = document.activeElement
    if (!active || active === document.body) ref.current?.focus()
  }, [busy, notice])
  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
      {notice?.tone === 'error' && (
        <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
          {notice.text}
        </p>
      )}
      <p
        role="status"
        className={cx(notice?.tone === 'info' && 'flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-200')}
      >
        {notice?.tone === 'info' && <Icon name="checkCircle" className="h-4 w-4 shrink-0" />}
        {notice?.tone === 'info' ? notice.text : ''}
      </p>
    </div>
  )
}

const options = <T extends string>(values: readonly T[], labels: Record<T, string>): Option[] => values.map((value) => ({ value, label: labels[value] }))

const PROGRAMME_OPTIONS = options(PROGRAMMES, PROGRAMME_LABELS)
const TRACK_OPTIONS = options(TRACKS, TRACK_LABELS)
const STAGE_OPTIONS = options(STAGES, STAGE_LABELS)
const STUDY_LANGUAGE_OPTIONS = options(STUDY_LANGUAGES, STUDY_LANGUAGE_LABELS)
const CURRENT_EDUCATION_OPTIONS = options(CURRENT_EDUCATION, CURRENT_EDUCATION_LABELS)
const GRADUATION_OPTIONS = options(GRADUATION_STATUSES, GRADUATION_LABELS)
const YEAR_OPTIONS: Option[] = Array.from({ length: YEAR_RANGE.max - YEAR_RANGE.min + 1 }, (_, i) => {
  const year = String(YEAR_RANGE.min + i)
  return { value: year, label: year }
})

let countryList: Option[] | null = null
/** Every country by English name, worked out once (it sorts 249 names). */
function countryChoices(): Option[] {
  countryList ??= countryOptions()
  return countryList
}

/**
 * One part: its own form and Save button. Only the controls changed here are held as edits; every other control shows
 * the profile as last read, so after another part is saved this part shows the new values, while edits not yet saved
 * stay as typed.
 */
function PartForm({
  part,
  saved,
  save,
  saving,
  begin,
  end,
  onDirty,
}: {
  part: ProfilePart
  saved: ProfileFields
  save: (fields: ProfileFields) => Promise<SaveResult>
  saving: PartId | null
  begin: (part: PartId) => boolean
  end: () => void
  onDirty: (part: PartId, dirty: boolean) => void
}) {
  const [edits, setEdits] = useState<Partial<FormValues>>({})
  // After a save is tried, every problem in the part shows as the person fixes it; before that, only a degree level
  // that no longer fits the programme (so it is never cleared without a word).
  const [showAll, setShowAll] = useState(false)
  // Problems reported by the save itself, until the field is changed.
  const [saveProblems, setSaveProblems] = useState<ProfileProblem[]>([])
  const [notice, setNotice] = useState<Notice | null>(null)
  const form = useRef<HTMLFormElement>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const savedValues = useMemo(() => toFormValues(saved), [saved])
  const values: FormValues = { ...savedValues, ...edits }
  const changed = partChanged(saved, part, values)
  const problems = partProblems(part, withPartValues(saved, part, values))
  const savingHere = saving === part.id
  useEffect(() => {
    onDirty(part.id, changed)
  }, [onDirty, part.id, changed])

  const device = useMemo(() => (part.id === 'about' ? deviceTimeZone() : null), [part.id])
  const zones = useMemo(
    () => (part.id === 'about' ? timeZoneOptions(saved.timezone, device).map((zone) => ({ value: zone, label: timeZoneLabel(zone) })) : []),
    [part.id, saved.timezone, device],
  )

  const problemFor = (field: EditableField): string | undefined =>
    ((showAll || field === 'intendedLevel') && problems.find((p) => p.field === field)?.message) || saveProblems.find((p) => p.field === field)?.message || undefined

  const change = (field: EditableField, value: string) => {
    setEdits((current) => {
      const next = { ...current }
      if (value === savedValues[field]) delete next[field]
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
    const fields = withPartValues(saved, part, values)
    const found = partProblems(part, fields)
    if (found.length > 0) {
      setShowAll(true)
      setNotice({ tone: 'error', text: PROFILE_MESSAGES.fixFields })
      focusField(found[0].field)
      return
    }
    if (!begin(part.id)) return
    setNotice(null)
    const sent = edits
    let result: SaveResult
    try {
      result = await save(fields)
    } catch {
      result = { ok: false, message: PROFILE_MESSAGES.saveFailed }
    }
    end()
    if (!mounted.current) return
    if (result.ok) {
      // What was saved now shows as the profile has it (trimmed). Anything changed while saving stays as typed.
      setEdits((current) => {
        const next = { ...current }
        for (const field of part.fields) if (field in sent && next[field] === sent[field]) delete next[field]
        return next
      })
      setShowAll(false)
      setSaveProblems([])
      setNotice({ tone: 'info', text: result.changed.length > 0 ? SAVED : NO_CHANGES })
    } else {
      const mine = (result.problems ?? []).filter((p) => (part.fields as readonly string[]).includes(p.field))
      setSaveProblems(mine)
      setNotice({ tone: 'error', text: result.message })
      if (mine.length > 0) focusField(mine[0].field)
    }
  }

  const field = (name: EditableField) => {
    const common = {
      id: `profile-${name}`,
      name,
      label: FIELD_LABELS[name],
      value: values[name],
      onChange: (value: string) => change(name, value),
      problem: problemFor(name),
    }
    switch (name) {
      case 'programme':
        return <SelectInput {...common} options={PROGRAMME_OPTIONS} />
      case 'intendedYear':
        return <SelectInput {...common} options={YEAR_OPTIONS} hint="The year in the guideline’s name, as in “2027 GKS-U”." />
      case 'intendedLevel':
        return <SelectInput {...common} options={levelChoices(values.programme, values.intendedLevel).map((l) => ({ value: l, label: LEVEL_LABELS[l] }))} />
      case 'track':
        return (
          <SelectInput
            {...common}
            options={TRACK_OPTIONS}
            after={
              <Link to="/tracks" className={cx('inline-flex min-h-11 items-center text-sm', LINK_CLASS)}>
                Compare the tracks
              </Link>
            }
          />
        )
      case 'stage':
        return <SelectInput {...common} options={STAGE_OPTIONS} />
      case 'intendedMajor':
        return <TextInput {...common} maxLength={TEXT_LIMITS.intendedMajor} hint="For example: Mechanical Engineering." />
      case 'preferredStudyLanguage':
        return <SelectInput {...common} options={STUDY_LANGUAGE_OPTIONS} hint="The language of your degree courses, if you have a preference." />
      case 'preparationStartDate':
        return <DateInput {...common} hint="When you started, or plan to start, preparing." />
      case 'currentEducation':
        return <SelectInput {...common} options={CURRENT_EDUCATION_OPTIONS} />
      case 'graduationStatus':
        return <SelectInput {...common} options={GRADUATION_OPTIONS} />
      case 'displayName':
        return <TextInput {...common} maxLength={TEXT_LIMITS.displayName} autoComplete="nickname" hint="Shown on your dashboard. Any name you like." />
      case 'citizenshipCountry':
        return <SelectInput {...common} options={countryChoices()} />
      case 'residenceCountry':
        return <SelectInput {...common} options={countryChoices()} hint="Can be different from your citizenship." />
      case 'timezone':
        return (
          <SelectInput
            {...common}
            options={zones}
            hint={device ? `This device uses ${timeZoneLabel(device)}.` : undefined}
            after={
              device && values.timezone !== device ? (
                <Button variant="ghost" onClick={() => change('timezone', device)} className="mt-1 px-2">
                  Use this device’s zone
                </Button>
              ) : undefined
            }
          />
        )
    }
  }

  const headingId = `profile-part-${part.id}`
  return (
    <Card as="div">
      <form ref={form} noValidate onSubmit={(e) => void submit(e)} aria-labelledby={headingId} aria-busy={savingHere || undefined} className="space-y-4">
        <h2 id={headingId} className="text-lg font-semibold text-slate-900">
          {part.title}
        </h2>
        {part.fields.map((name) => (
          <div key={name}>{field(name)}</div>
        ))}
        <PartNotice notice={notice} busy={savingHere} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={saving !== null} className="min-w-28">
            {savingHere ? 'Saving…' : 'Save'}
          </Button>
          {changed && !savingHere && (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-800">
              <Icon name="pen" className="h-4 w-4 shrink-0" />
              Not saved yet
            </span>
          )}
        </div>
      </form>
    </Card>
  )
}
