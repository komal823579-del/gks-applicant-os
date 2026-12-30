import { DATE_PATTERN, textProblem, YEAR_RANGE } from './profile'
import { PUBLIC_ID_PATTERN } from './saved'
import { newCustomTaskId, TEMPLATE_HASH_PATTERN, TEMPLATE_ID_PATTERN } from './tasks'

/**
 * The private document tracker (PRD §10, §17.2 `personal_documents`; docs/phase-2/stage-4-plan.md §4), under the
 * person's own record:
 *
 *   users/{uid}/documents/{documentId}   "<setId>--<guide entry id>" for a document from the Document Guide,
 *                                        e.g. "gksu-2027--hs-transcript"; "custom-<12>" for the person's own
 *
 * Metadata and status only (PRD §10.1): no file, scan, path, document number or identity detail is ever stored.
 * Guide documents' IDs come from the guide, so adding the starting list twice can never add a document twice.
 * firestore.rules checks the same keys and limits; the rules tests read this file.
 */

export const DOCUMENT_SCHEMA_VERSION = 1

/** PRD §10.3. "Ready" is the person's own check, never an official validation; "Not applicable" may have a reason. */
export const DOCUMENT_STATUSES = [
  'not-started',
  'requested',
  'received',
  'translation-pending',
  'authentication-pending',
  'ready',
  'needs-renewal',
  'not-applicable',
] as const

/** Translation, authentication (apostille or consular confirmation) and originals-and-copies each have one of these. */
export const STEP_STATUSES = ['not-needed', 'to-do', 'in-progress', 'done'] as const

/**
 * The Document Guide's own label for the document (Required, Conditional, Optional, Recommended), kept as the guide
 * gave it, never raised to Required (PRD §10.4); the person's own documents are Personal.
 */
export const DOCUMENT_REQUIREMENTS = ['required', 'conditional', 'optional', 'recommended', 'personal'] as const
export const DOCUMENT_ORIGINS = ['guide', 'custom'] as const

export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number]
export type StepStatus = (typeof STEP_STATUSES)[number]
export type DocumentRequirement = (typeof DOCUMENT_REQUIREMENTS)[number]
export type DocumentOrigin = (typeof DOCUMENT_ORIGINS)[number]

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  'not-started': 'Not started',
  requested: 'Requested',
  received: 'Received',
  'translation-pending': 'Translation pending',
  'authentication-pending': 'Authentication pending',
  ready: 'Ready',
  'needs-renewal': 'Needs renewal or update',
  'not-applicable': 'Not applicable',
}
/** Said wherever "Ready" can be chosen or is counted (PRD §10.3). */
export const READY_MEANING = 'Ready means ready by your own check. It is not a check by NIIED, an embassy or a university.'

export const STEP_STATUS_LABELS: Record<StepStatus, string> = {
  'not-needed': 'Not needed',
  'to-do': 'To do',
  'in-progress': 'In progress',
  done: 'Done',
}
export const DOCUMENT_REQUIREMENT_LABELS: Record<DocumentRequirement, string> = {
  required: 'Required',
  conditional: 'Conditional',
  optional: 'Optional',
  recommended: 'Recommended',
  personal: 'Personal',
}

export const DOCUMENT_LIMITS = { name: 200, customLabel: 100, issuingAuthority: 200, notApplicableReason: 300, privateNote: 2000 } as const
/** Most own (custom) documents one person can keep (checked in the app only). */
export const CUSTOM_DOCUMENT_MAX = 100

/** A document set's ID: the Document Guide of one programme and GKS year, e.g. "gksu-2027" (as roadmap templates). */
export const DOCUMENT_SET_ID_PATTERN = TEMPLATE_ID_PATTERN
/** Own documents: "custom-" and 12 lower-case letters or digits. */
export const CUSTOM_DOCUMENT_ID_PATTERN = /^custom-[a-z0-9]{12}$/
/** A fingerprint of the guide entry when the document was added: 8 hexadecimal digits. */
export const GUIDE_HASH_PATTERN = TEMPLATE_HASH_PATTERN

/** The ID of a document from the Document Guide. */
export function guideDocumentId(setId: string, guideId: string): string {
  return `${setId}--${guideId}`
}

/** A new ID for an own document. */
export function newCustomDocumentId(random: () => number = Math.random): string {
  return newCustomTaskId(random)
}

/** Keys of users/{uid}/documents/{documentId}, all always present (null when not given). */
export const DOCUMENT_KEYS = [
  'schemaVersion',
  'setId',
  'guideId',
  'guideHash',
  'origin',
  'applicationYear',
  'name',
  'customLabel',
  'requirement',
  'needsReview',
  'status',
  'issuingAuthority',
  'issueDate',
  'expiryDate',
  'translationStatus',
  'authenticationStatus',
  'copyStatus',
  'notApplicableReason',
  'privateNote',
  'archivedAt',
  'version',
  'createdAt',
  'updatedAt',
] as const

/** What a person can change on a document. */
export interface DocumentEdits {
  /** Own documents only: guide documents keep the guide's name. */
  name: string
  /** A label of the person's own, e.g. "Class 12, CBSE". */
  customLabel: string | null
  status: DocumentStatus
  issuingAuthority: string | null
  issueDate: string | null
  expiryDate: string | null
  translationStatus: StepStatus | null
  authenticationStatus: StepStatus | null
  copyStatus: StepStatus | null
  notApplicableReason: string | null
  privateNote: string | null
}

/** A document's fields (without the server times and the version). */
export interface DocumentFields extends DocumentEdits {
  /** The document set (Document Guide) for guide documents; null for own documents. */
  setId: string | null
  /** The Document Guide entry for guide documents; null for own documents. */
  guideId: string | null
  guideHash: string | null
  origin: DocumentOrigin
  /** The GKS year: the set's year for guide documents; optional for own documents. */
  applicationYear: number | null
  requirement: DocumentRequirement
  /** Added while a planning detail that decides whether it applies was missing: the person should check it. */
  needsReview: boolean
}

export type DocumentProblem = { field: keyof DocumentFields | 'id'; message: string }

function isRealDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

const optionalText = (value: string | null, max: number) => (value === null ? null : textProblem(value, max))

/** Checks what a person can change, the way firestore.rules does (plus a real calendar date). */
export function documentEditProblems(e: DocumentEdits): DocumentProblem[] {
  const problems: DocumentProblem[] = []
  const bad = (field: keyof DocumentEdits, message: string | null) => {
    if (message) problems.push({ field, message })
  }
  bad('name', textProblem(e.name, DOCUMENT_LIMITS.name))
  bad('customLabel', optionalText(e.customLabel, DOCUMENT_LIMITS.customLabel))
  if (!DOCUMENT_STATUSES.includes(e.status)) bad('status', 'Choose a status from the list.')
  bad('issuingAuthority', optionalText(e.issuingAuthority, DOCUMENT_LIMITS.issuingAuthority))
  if (e.issueDate !== null && !isRealDate(e.issueDate)) bad('issueDate', 'Enter a real date.')
  if (e.expiryDate !== null && !isRealDate(e.expiryDate)) bad('expiryDate', 'Enter a real date.')
  if (e.issueDate !== null && e.expiryDate !== null && isRealDate(e.issueDate) && isRealDate(e.expiryDate) && e.expiryDate < e.issueDate)
    bad('expiryDate', 'The expiry date can’t be before the issue date.')
  for (const key of ['translationStatus', 'authenticationStatus', 'copyStatus'] as const)
    if (e[key] !== null && !STEP_STATUSES.includes(e[key])) bad(key, 'Choose from the list.')
  if (e.notApplicableReason !== null) {
    if (e.status !== 'not-applicable') bad('notApplicableReason', 'A reason is kept only for “Not applicable”.')
    else bad('notApplicableReason', textProblem(e.notApplicableReason, DOCUMENT_LIMITS.notApplicableReason))
  }
  bad('privateNote', optionalText(e.privateNote, DOCUMENT_LIMITS.privateNote))
  return problems
}

/** Checks a whole document, the way firestore.rules does, including how its ID fits its origin. */
export function documentProblems(id: string, d: DocumentFields): DocumentProblem[] {
  const problems: DocumentProblem[] = documentEditProblems(d)
  const bad = (field: keyof DocumentFields | 'id', message: string) => problems.push({ field, message })
  if (!DOCUMENT_REQUIREMENTS.includes(d.requirement)) bad('requirement', 'Not a known kind of document.')
  if (d.applicationYear !== null && !(Number.isInteger(d.applicationYear) && d.applicationYear >= YEAR_RANGE.min && d.applicationYear <= YEAR_RANGE.max))
    bad('applicationYear', 'Not a valid GKS year.')
  if (d.origin === 'custom') {
    if (!CUSTOM_DOCUMENT_ID_PATTERN.test(id)) bad('id', 'Not a valid document.')
    if (d.setId !== null || d.guideId !== null || d.guideHash !== null) bad('origin', 'Not a valid document.')
    if (d.requirement !== 'personal') bad('requirement', 'Your own documents are personal.')
    if (d.needsReview) bad('needsReview', 'Not a valid document.')
  } else if (d.origin === 'guide') {
    const ok =
      d.setId !== null &&
      DOCUMENT_SET_ID_PATTERN.test(d.setId) &&
      d.setId.length <= 40 &&
      d.guideId !== null &&
      PUBLIC_ID_PATTERN.test(d.guideId) &&
      d.guideHash !== null &&
      GUIDE_HASH_PATTERN.test(d.guideHash) &&
      id === guideDocumentId(d.setId, d.guideId)
    if (!ok) bad('id', 'Not a valid document.')
    if (d.requirement === 'personal') bad('requirement', 'Guide documents keep the guide’s own label.')
    if (d.applicationYear === null) bad('applicationYear', 'Not a valid GKS year.')
  } else bad('origin', 'Not a valid document.')
  return problems
}
