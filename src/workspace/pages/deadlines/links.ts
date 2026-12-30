import { UNIVERSITIES, universityName } from '../../../content/universities'
import type { StoredDocument } from '../../data/documentRepository'
import type { StoredTask } from '../../data/taskRepository'
import type { DeadlineFields } from '../../domain/deadlines'
import type { Option } from '../profile/fields'

/**
 * What an own deadline can be linked to (PRD §11.2 "related task, document or university"): the person's own tasks
 * and documents, and the app's universities. Names come from the records as they are now, so a renamed task shows
 * its new title.
 */

const archived = (label: string, at: number | null) => (at === null ? label : `${label} (archived)`)

/** A document's name as the person sees it: their own label, else the guide's name. */
export function documentLabel(d: Pick<StoredDocument, 'name' | 'customLabel'>): string {
  return d.customLabel ?? d.name
}

const byLabel = (a: Option, b: Option) => a.label.localeCompare(b.label)

export function taskOptions(tasks: readonly StoredTask[] | null): Option[] {
  return (tasks ?? []).map((t) => ({ value: t.id, label: archived(t.title, t.archivedAt) })).sort(byLabel)
}

export function documentOptions(documents: readonly StoredDocument[] | null): Option[] {
  return (documents ?? []).map((d) => ({ value: d.id, label: archived(documentLabel(d), d.archivedAt) })).sort(byLabel)
}

export const UNIVERSITY_OPTIONS: readonly Option[] = UNIVERSITIES.map((u) => ({ value: u.id, label: u.nameEn })).sort(byLabel)

export interface LinkedItem {
  kind: 'Task' | 'Document' | 'University'
  label: string
  to: string
}

/**
 * The deadline's links that can be shown: a task or document only once read and still there (one deleted since is
 * left out rather than shown by its ID), a university by its name.
 */
export function linkedItems(
  d: Pick<DeadlineFields, 'relatedTaskId' | 'relatedDocumentId' | 'institutionId'>,
  tasks: readonly StoredTask[] | null,
  documents: readonly StoredDocument[] | null,
): LinkedItem[] {
  const items: LinkedItem[] = []
  const task = d.relatedTaskId === null ? undefined : tasks?.find((t) => t.id === d.relatedTaskId)
  if (task) items.push({ kind: 'Task', label: task.title, to: `/workspace/tasks/${task.id}` })
  const document = d.relatedDocumentId === null ? undefined : documents?.find((x) => x.id === d.relatedDocumentId)
  if (document) items.push({ kind: 'Document', label: documentLabel(document), to: `/workspace/documents/${document.id}` })
  if (d.institutionId !== null) items.push({ kind: 'University', label: universityName(d.institutionId), to: `/universities/${d.institutionId}` })
  return items
}
