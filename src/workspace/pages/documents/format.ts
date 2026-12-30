import { DOCUMENT_GROUPS } from '../../../content/gksu-2027/documents'
import type { DocumentGroup } from '../../../content/model'
import type { DocumentFields, DocumentRequirement, DocumentStatus, StepStatus } from '../../domain/documents'
import { entryOf } from '../../domain/documentSets'
import type { ChipTone } from '../../ui/tones'

/** How My documents and the document page colour, name and group documents (the chips themselves are in parts.tsx). */

export const DOCUMENT_STATUS_TONES: Record<DocumentStatus, ChipTone> = {
  'not-started': 'slate',
  requested: 'sky',
  received: 'brand',
  'translation-pending': 'amber',
  'authentication-pending': 'amber',
  ready: 'emerald',
  'needs-renewal': 'rose',
  'not-applicable': 'slate',
}

export const DOCUMENT_REQUIREMENT_TONES: Record<DocumentRequirement, ChipTone> = {
  required: 'rose',
  conditional: 'amber',
  optional: 'sky',
  recommended: 'violet',
  personal: 'brand',
}

export const STEP_TONES: Record<StepStatus, ChipTone> = { 'not-needed': 'slate', 'to-do': 'slate', 'in-progress': 'amber', done: 'emerald' }

/** The three steps of a document (D49), with their labels on the form and on chips. */
export const STEPS = [
  { key: 'translationStatus', label: 'Translation', short: 'Translation' },
  { key: 'authenticationStatus', label: 'Authentication (apostille or consular confirmation)', short: 'Authentication' },
  { key: 'copyStatus', label: 'Originals and copies', short: 'Copies' },
] as const satisfies readonly { key: keyof DocumentFields; label: string; short: string }[]

/** Where a document sits in My documents: a Document Guide group, own documents, or entries the guide no longer has. */
export type ListGroup = DocumentGroup | 'own' | 'removed'

export const LIST_GROUP_TITLES: Record<ListGroup, string> = {
  ...(Object.fromEntries(DOCUMENT_GROUPS.map((g) => [g.id, g.title])) as Record<DocumentGroup, string>),
  own: 'Your own documents',
  removed: 'No longer in the Document Guide',
}

export const LIST_GROUP_ORDER: readonly ListGroup[] = [...DOCUMENT_GROUPS.map((g) => g.id), 'own', 'removed']

export function listGroup(doc: DocumentFields): ListGroup {
  if (doc.origin === 'custom') return 'own'
  return entryOf(doc)?.group ?? 'removed'
}
