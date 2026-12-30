import { deadlineProblems, type DeadlineFields, type DeadlineKind, type DeadlineProblem } from '../../domain/deadlines'

/**
 * What the own-deadline forms hold (always text, '' for "nothing") and how that becomes a deadline's fields. Typed
 * text is trimmed; an empty box means "not given"; an empty time means the whole day (D56). Status and reminder are
 * not in the edit form: they are quick controls of their own on the deadline's page.
 */

export const DEADLINE_FORM_FIELDS = ['title', 'dueDate', 'dueTime', 'timezone', 'description', 'relatedTaskId', 'relatedDocumentId', 'institutionId'] as const
export type DeadlineFormField = (typeof DEADLINE_FORM_FIELDS)[number]
export type DeadlineFormValues = Record<DeadlineFormField, string>

/** The fields kept behind "More details" in a new-deadline form. */
export const MORE_FIELDS: readonly DeadlineFormField[] = ['description', 'relatedTaskId', 'relatedDocumentId', 'institutionId']

/** The kinds a person can add: official dates come only from the timeline (D45). */
export type OwnKind = Exclude<DeadlineKind, 'official'>
export const OWN_KINDS: readonly OwnKind[] = ['personal', 'milestone']

/** Checks an own deadline before it has an ID: any valid own-deadline ID will do. */
export const CHECK_ID = 'custom-000000000000'

export function emptyDeadlineForm(timezone: string): DeadlineFormValues {
  return { title: '', dueDate: '', dueTime: '', timezone, description: '', relatedTaskId: '', relatedDocumentId: '', institutionId: '' }
}

export function toDeadlineForm(f: DeadlineFields): DeadlineFormValues {
  return {
    title: f.title,
    dueDate: f.dueDate,
    dueTime: f.dueTime ?? '',
    timezone: f.timezone,
    description: f.description ?? '',
    relatedTaskId: f.relatedTaskId ?? '',
    relatedDocumentId: f.relatedDocumentId ?? '',
    institutionId: f.institutionId ?? '',
  }
}

const text = (value: string): string | null => (value.trim() === '' ? null : value.trim())
const choice = (value: string): string | null => (value === '' ? null : value)

/** The deadline's fields with the form's values; what the form doesn't hold (kind, status, reminder) stays as `base`. */
export function fromDeadlineForm(base: DeadlineFields, v: DeadlineFormValues): DeadlineFields {
  return {
    ...base,
    title: v.title.trim(),
    dueDate: v.dueDate,
    dueTime: choice(v.dueTime),
    timezone: v.timezone,
    description: text(v.description),
    relatedTaskId: choice(v.relatedTaskId),
    relatedDocumentId: choice(v.relatedDocumentId),
    institutionId: choice(v.institutionId),
  }
}

/** Whether the form holds something other than the deadline as saved (after trimming). */
export function deadlineFormChanged(base: DeadlineFields, v: DeadlineFormValues): boolean {
  const next = fromDeadlineForm(base, v)
  return DEADLINE_FORM_FIELDS.some((key) => next[key] !== base[key])
}

/** The problems in the form, in the order it shows its fields, asked for in plain words where a box is empty. */
export function deadlineFormProblems(id: string, fields: DeadlineFields): DeadlineProblem[] {
  return deadlineProblems(id, fields)
    .filter((p) => (DEADLINE_FORM_FIELDS as readonly string[]).includes(p.field))
    .map((p) => {
      if (p.field === 'title' && fields.title === '') return { field: 'title' as const, message: 'Give your deadline a title.' }
      if (p.field === 'dueDate' && fields.dueDate === '') return { field: 'dueDate' as const, message: 'Choose a date.' }
      return p
    })
    .sort((a, b) => DEADLINE_FORM_FIELDS.indexOf(a.field as DeadlineFormField) - DEADLINE_FORM_FIELDS.indexOf(b.field as DeadlineFormField))
}

/** A new own deadline or milestone: active, from the form. */
export function ownDeadlineFields(kind: OwnKind, v: DeadlineFormValues, reminderEnabled: boolean): DeadlineFields {
  return fromDeadlineForm(
    {
      kind,
      title: '',
      description: null,
      dueDate: '',
      dueTime: null,
      timezone: v.timezone,
      eventId: null,
      sourceId: null,
      programme: null,
      applicationYear: null,
      track: null,
      countryCode: null,
      institutionId: null,
      relatedTaskId: null,
      relatedDocumentId: null,
      status: 'active',
      reminderEnabled,
    },
    v,
  )
}

/** Whether a new-deadline form has anything typed in it (the zone alone doesn't count). */
export function deadlineFormDirty(v: DeadlineFormValues): boolean {
  return DEADLINE_FORM_FIELDS.some((key) => key !== 'timezone' && v[key].trim() !== '')
}
