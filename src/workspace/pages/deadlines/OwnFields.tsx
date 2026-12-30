import { useMemo } from 'react'
import type { StoredDocument } from '../../data/documentRepository'
import type { StoredTask } from '../../data/taskRepository'
import { DEADLINE_LIMITS } from '../../domain/deadlines'
import { deviceTimeZone, timeZoneLabel, timeZoneOptions } from '../../domain/profileForm'
import { DateInput, SelectInput, TextInput } from '../profile/fields'
import { PlainSelect, TextArea } from '../roadmap/fields'
import type { DeadlineFormField, DeadlineFormValues } from './deadlineForm'
import { TimeInput } from './fields'
import { documentOptions, taskOptions, UNIVERSITY_OPTIONS } from './links'

/**
 * The fields of an own deadline or milestone, shared by "Add your own" and the edit form: what, when (a date, a time
 * if there is one, and the zone they are in, D56), and optionally a description and links. Each control's name is
 * its field, so a form can move focus to the first problem.
 */

export interface OwnFieldsProps {
  /** Prefix of the controls' IDs, unique on the page. */
  idPrefix: string
  values: DeadlineFormValues
  change: (field: DeadlineFormField) => (value: string) => void
  problem: (field: DeadlineFormField) => string | undefined
  tasks: readonly StoredTask[] | null
  documents: readonly StoredDocument[] | null
}

/** Title, date, time and zone. */
export function WhenFields({ idPrefix, values, change, problem }: Omit<OwnFieldsProps, 'tasks' | 'documents'>) {
  const zones = useMemo(() => timeZoneOptions(values.timezone, deviceTimeZone()).map((zone) => ({ value: zone, label: timeZoneLabel(zone) })), [values.timezone])
  const field = (name: DeadlineFormField) => ({ id: `${idPrefix}-${name}`, name, value: values[name], onChange: change(name), problem: problem(name) })
  return (
    <>
      <TextInput {...field('title')} label="Title" maxLength={DEADLINE_LIMITS.title} />
      <div className="grid gap-4 sm:grid-cols-2">
        <DateInput {...field('dueDate')} label="Date" />
        <TimeInput {...field('dueTime')} label="Time (optional)" hint="Leave it empty for the whole day." />
      </div>
      <PlainSelect {...field('timezone')} label="Time zone" options={zones} hint="The date and time are in this zone." />
    </>
  )
}

/** Description and links: to one of the person's tasks or documents, or to a university. */
export function MoreFields({ idPrefix, values, change, problem, tasks, documents }: OwnFieldsProps) {
  const field = (name: DeadlineFormField) => ({ id: `${idPrefix}-${name}`, name, value: values[name], onChange: change(name), problem: problem(name) })
  const taskList = useMemo(() => taskOptions(tasks), [tasks])
  const documentList = useMemo(() => documentOptions(documents), [documents])
  return (
    <>
      <TextArea {...field('description')} label="Description (optional)" maxLength={DEADLINE_LIMITS.description} rows={3} />
      <SelectInput {...field('relatedTaskId')} label="Linked task (optional)" options={taskList} />
      <SelectInput {...field('relatedDocumentId')} label="Linked document (optional)" options={documentList} />
      <SelectInput {...field('institutionId')} label="University (optional)" options={UNIVERSITY_OPTIONS} />
    </>
  )
}
