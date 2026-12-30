import { documentProblems, type DocumentFields, type DocumentProblem, type DocumentStatus, type StepStatus } from '../../domain/documents'

/**
 * What the document forms hold (always text, '' for "nothing") and how that becomes a document's fields. Typed text
 * is trimmed; an empty box means "not given". A reason is kept only with "Not applicable". Guide documents keep the
 * Document Guide's name (D48); only own documents have a name of the person's own.
 */

export const DOCUMENT_FORM_FIELDS = [
  'name',
  'customLabel',
  'status',
  'notApplicableReason',
  'issuingAuthority',
  'issueDate',
  'expiryDate',
  'translationStatus',
  'authenticationStatus',
  'copyStatus',
  'privateNote',
] as const
export type DocumentFormField = (typeof DOCUMENT_FORM_FIELDS)[number]
export type DocumentFormValues = Record<DocumentFormField, string>

/** Checks an own document before it has an ID: any valid own-document ID will do. */
export const CHECK_ID = 'custom-000000000000'

export function toDocumentForm(f: DocumentFields): DocumentFormValues {
  return {
    name: f.name,
    customLabel: f.customLabel ?? '',
    status: f.status,
    notApplicableReason: f.notApplicableReason ?? '',
    issuingAuthority: f.issuingAuthority ?? '',
    issueDate: f.issueDate ?? '',
    expiryDate: f.expiryDate ?? '',
    translationStatus: f.translationStatus ?? '',
    authenticationStatus: f.authenticationStatus ?? '',
    copyStatus: f.copyStatus ?? '',
    privateNote: f.privateNote ?? '',
  }
}

const text = (value: string): string | null => (value.trim() === '' ? null : value.trim())
const step = (value: string): StepStatus | null => (value === '' ? null : (value as StepStatus))

/** The document's fields with the form's values; what the form doesn't hold stays as `base`. */
export function fromDocumentForm(base: DocumentFields, v: DocumentFormValues): DocumentFields {
  const status = v.status as DocumentStatus
  return {
    ...base,
    name: base.origin === 'custom' ? v.name.trim() : base.name,
    customLabel: text(v.customLabel),
    status,
    notApplicableReason: status === 'not-applicable' ? text(v.notApplicableReason) : null,
    issuingAuthority: text(v.issuingAuthority),
    issueDate: v.issueDate === '' ? null : v.issueDate,
    expiryDate: v.expiryDate === '' ? null : v.expiryDate,
    translationStatus: step(v.translationStatus),
    authenticationStatus: step(v.authenticationStatus),
    copyStatus: step(v.copyStatus),
    privateNote: text(v.privateNote),
  }
}

/** Whether the form holds something other than the document as saved (after trimming). */
export function documentFormChanged(base: DocumentFields, v: DocumentFormValues): boolean {
  const next = fromDocumentForm(base, v)
  return DOCUMENT_FORM_FIELDS.some((key) => next[key] !== base[key])
}

/** The problems in the form, in the order it shows its fields; an empty name is asked for in plain words. */
export function documentFormProblems(id: string, fields: DocumentFields): DocumentProblem[] {
  return documentProblems(id, fields)
    .filter((p) => (DOCUMENT_FORM_FIELDS as readonly string[]).includes(p.field))
    .map((p) => (p.field === 'name' && fields.name === '' ? { field: 'name' as const, message: 'Give the document a name.' } : p))
    .sort((a, b) => DOCUMENT_FORM_FIELDS.indexOf(a.field as DocumentFormField) - DOCUMENT_FORM_FIELDS.indexOf(b.field as DocumentFormField))
}

/** A new own document: Personal, with the name, label and status given; everything else empty. */
export function ownDocumentFields(v: Pick<DocumentFormValues, 'name' | 'customLabel' | 'status'>): DocumentFields {
  return fromDocumentForm(
    {
      setId: null,
      guideId: null,
      guideHash: null,
      origin: 'custom',
      applicationYear: null,
      name: '',
      customLabel: null,
      requirement: 'personal',
      needsReview: false,
      status: 'not-started',
      issuingAuthority: null,
      issueDate: null,
      expiryDate: null,
      translationStatus: null,
      authenticationStatus: null,
      copyStatus: null,
      notApplicableReason: null,
      privateNote: null,
    },
    {
      name: v.name,
      customLabel: v.customLabel,
      status: v.status,
      notApplicableReason: '',
      issuingAuthority: '',
      issueDate: '',
      expiryDate: '',
      translationStatus: '',
      authenticationStatus: '',
      copyStatus: '',
      privateNote: '',
    },
  )
}
