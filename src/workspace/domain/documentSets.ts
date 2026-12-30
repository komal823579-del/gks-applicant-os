import { LAST_VERIFIED } from '../../content/config'
import { DOCUMENT_GROUPS, GKSU_2027_DOCUMENTS } from '../../content/gksu-2027/documents'
import type { DocumentGroup, DocumentGuideEntry } from '../../content/model'
import { CUSTOM_DOCUMENT_ID_PATTERN, guideDocumentId, type DocumentFields, type DocumentStatus } from './documents'
import { fingerprint, sortedOrNull } from './fingerprint'
import type { ProfileFields, Programme } from './profile'
import { addDays, audienceOf, itemFit, itemOf, roadmapDetails, type RoadmapTemplate, type TaskRecord } from './roadmapTemplate'

/**
 * The private document tracker's sets and planning (PRD §10; docs/phase-2/stage-4-plan.md D43, D47–D50). Pure: no
 * Firebase, no clock unless a date is passed in. Documents only ever come from a Document Guide the app has (the 2027
 * GKS-U Document Guide) or from the person: no document, label or date is made up, and the guide's own label is kept
 * (never raised to Required, PRD §10.4).
 */

/** A document set: the Document Guide of one programme and GKS year. */
export interface DocumentSet {
  id: string
  title: string
  programme: Programme
  applicationYear: number
  /** The content date of the guide (YYYY-MM-DD). */
  version: string
  entries: readonly DocumentGuideEntry[]
}

export const GKSU_2027_DOCUMENT_SET: DocumentSet = {
  id: 'gksu-2027',
  title: '2027 GKS-U Document Guide',
  programme: 'gks-u',
  applicationYear: 2027,
  version: LAST_VERIFIED,
  entries: GKSU_2027_DOCUMENTS,
}

/** Every Document Guide the app has. A new year's guide is one more line here; none may be invented (D47). */
export const DOCUMENT_SETS: readonly DocumentSet[] = [GKSU_2027_DOCUMENT_SET]

export function getDocumentSet(id: string | null): DocumentSet | undefined {
  return id === null ? undefined : DOCUMENT_SETS.find((s) => s.id === id)
}

export type SetChoice =
  | { kind: 'set'; set: DocumentSet }
  /** The profile has no programme or no GKS year yet. */
  | { kind: 'needs-profile'; missing: ('programme' | 'intendedYear')[] }
  /** The app has no Document Guide for this programme and year: said honestly, never invented. */
  | { kind: 'no-set'; programme: Programme; year: number }

/** Which Document Guide fits the profile (as `chooseTemplate` does for the roadmap). */
export function chooseSet(profile: Pick<ProfileFields, 'programme' | 'intendedYear'>, sets: readonly DocumentSet[] = DOCUMENT_SETS): SetChoice {
  const missing: ('programme' | 'intendedYear')[] = []
  if (profile.programme === null) missing.push('programme')
  if (profile.intendedYear === null) missing.push('intendedYear')
  if (profile.programme === null || profile.intendedYear === null) return { kind: 'needs-profile', missing }
  const set = sets.find((s) => s.programme === profile.programme && s.applicationYear === profile.intendedYear)
  return set ? { kind: 'set', set } : { kind: 'no-set', programme: profile.programme, year: profile.intendedYear }
}

/**
 * A fingerprint of what a guide entry says about the document and whom it is for (D48): any change to its meaningful
 * fields gives new digits. Lists whose order means nothing are sorted first, and an empty list counts as none.
 */
export function guideHash(entry: DocumentGuideEntry): string {
  const to = entry.appliesTo
  const appliesTo = to ? { programs: sortedOrNull(to.programs), levels: sortedOrNull(to.levels), tracks: sortedOrNull(to.tracks), countries: sortedOrNull(to.countries) } : null
  const hasAudience = appliesTo !== null && Object.values(appliesTo).some((v) => v !== null)
  return fingerprint({
    name: entry.name,
    group: entry.group,
    requirement: entry.requirement,
    condition: entry.condition ?? null,
    appliesTo: hasAudience ? appliesTo : null,
    byTrack: entry.byTrack ?? null,
    originalOrCopy: entry.originalOrCopy,
    language: entry.language,
    authentication: entry.authentication,
    issuer: entry.issuer,
    requirementIds: sortedOrNull(entry.requirementIds),
    sourceIds: sortedOrNull(entry.sourceIds),
  })
}

/** The profile details planning reads. */
export type DocumentPlanningProfile = Pick<ProfileFields, 'programme' | 'intendedYear' | 'intendedLevel' | 'track' | 'citizenshipCountry'>

/** The document a guide entry becomes (D47): the guide's name and label, nothing personal; it starts Not started. */
export function documentFromEntry(set: DocumentSet, entry: DocumentGuideEntry, needsReview: boolean): DocumentFields {
  return {
    setId: set.id,
    guideId: entry.id,
    guideHash: guideHash(entry),
    origin: 'guide',
    applicationYear: set.applicationYear,
    name: entry.name,
    customLabel: null,
    requirement: entry.requirement,
    needsReview,
    status: 'not-started',
    issuingAuthority: null,
    issueDate: null,
    expiryDate: null,
    translationStatus: null,
    authenticationStatus: null,
    copyStatus: null,
    notApplicableReason: null,
    privateNote: null,
  }
}

export interface PlannedDocument {
  id: string
  entry: DocumentGuideEntry
  fields: DocumentFields
  /** Whom the entry is for, when a detail that decides it is missing (or, for an entry left out, why). */
  reasons: string[]
  /** Ticked in the starting list: Required and not Needs review. Conditional, Optional and Recommended are not. */
  ticked: boolean
}

export interface LeftOutEntry {
  entry: DocumentGuideEntry
  reasons: string[]
}

export interface DocumentPlan {
  set: DocumentSet
  /** In guide order. */
  documents: PlannedDocument[]
  leftOut: LeftOutEntry[]
}

/** How an entry fits the profile: becomes a document (maybe Needs review) or is left out, with the reasons. */
export function entryFit(entry: DocumentGuideEntry, profile: Pick<ProfileFields, 'intendedLevel' | 'track' | 'citizenshipCountry'>) {
  return itemFit(entry, audienceOf(roadmapDetails(profile)))
}

/** One entry as a planned document, with the profile deciding Needs review (an entry left out is not Needs review). */
export function planEntry(set: DocumentSet, entry: DocumentGuideEntry, profile: Pick<ProfileFields, 'intendedLevel' | 'track' | 'citizenshipCountry'>): PlannedDocument {
  const fit = entryFit(entry, profile)
  const needsReview = fit.kind === 'task' && fit.needsReview
  return {
    id: guideDocumentId(set.id, entry.id),
    entry,
    fields: documentFromEntry(set, entry, needsReview),
    reasons: fit.reasons,
    ticked: entry.requirement === 'required' && !needsReview,
  }
}

/**
 * The starting list a profile gives with this Document Guide (D47): entries the profile shows don't apply are left
 * out with the reason; entries whose deciding detail is missing are Needs review. The same input always gives the
 * same plan.
 */
export function planStartingList(set: DocumentSet, profile: Pick<ProfileFields, 'intendedLevel' | 'track' | 'citizenshipCountry'>): DocumentPlan {
  const documents: PlannedDocument[] = []
  const leftOut: LeftOutEntry[] = []
  for (const entry of set.entries) {
    const fit = entryFit(entry, profile)
    if (fit.kind === 'left-out') leftOut.push({ entry, reasons: fit.reasons })
    else documents.push(planEntry(set, entry, profile))
  }
  return { set, documents, leftOut }
}

export interface GuideGroup<T> {
  id: DocumentGroup
  title: string
  items: T[]
}

/** Items grouped by the Document Guide's groups, in the guide's order and with its titles; empty groups left out. */
export function groupByGuideGroup<T>(items: readonly T[], groupOf: (item: T) => DocumentGroup): GuideGroup<T>[] {
  return DOCUMENT_GROUPS.map((g) => ({ id: g.id, title: g.title, items: items.filter((i) => groupOf(i) === g.id) })).filter((g) => g.items.length > 0)
}

// --- Stored documents ------------------------------------------------------------------------------------------------

/** A document as the app holds it: its fields, its ID, when it was archived (milliseconds) or null. */
export type DocumentRecord = DocumentFields & { id: string; archivedAt: number | null; createdAt?: number | null }

/** The guide entry a guide document was made from, if it is still in that guide. */
export function entryOf(doc: Pick<DocumentFields, 'origin' | 'setId' | 'guideId'>, set: DocumentSet | undefined = getDocumentSet(doc.setId)): DocumentGuideEntry | undefined {
  if (doc.origin !== 'guide' || !set || doc.setId !== set.id) return undefined
  return set.entries.find((e) => e.id === doc.guideId)
}

export interface DocumentFlags {
  /** The entry is no longer in the Document Guide (guide documents only). */
  removed: boolean
  /** The entry changed since the document was added or last reviewed: the entry as it is now. */
  changed: DocumentGuideEntry | null
  /** The profile now shows the entry doesn't apply: Phase 1's labels for why. */
  noLongerApplies: string[] | null
  /** For a document marked Needs review: whom the entry is for, as far as the profile leaves it open. */
  reviewReasons: string[]
  /** Marked Needs review, but the deciding details are now known and it applies. */
  nowApplies: boolean
}

/**
 * What to tell the person about one document (D48), against the Document Guide and the profile's planning details
 * (null when not known). Never changes anything: each flag is offered for the person to act on.
 */
export function documentFlags(doc: DocumentFields, profile: Pick<ProfileFields, 'intendedLevel' | 'track' | 'citizenshipCountry'> | null, set: DocumentSet | undefined = getDocumentSet(doc.setId)): DocumentFlags {
  const flags: DocumentFlags = { removed: false, changed: null, noLongerApplies: null, reviewReasons: [], nowApplies: false }
  if (doc.origin !== 'guide' || !set || doc.setId !== set.id) return flags
  const entry = entryOf(doc, set)
  if (!entry) return { ...flags, removed: true }
  if (doc.guideHash !== guideHash(entry)) flags.changed = entry
  if (profile) {
    const fit = entryFit(entry, profile)
    if (fit.kind === 'left-out') flags.noLongerApplies = fit.reasons
    else if (doc.needsReview) {
      flags.reviewReasons = fit.reasons
      flags.nowApplies = !fit.needsReview
    }
  }
  return flags
}

/** Guide order: by the guide's entries, then own documents (and those whose entry was removed) by when made, then ID. */
export function inGuideOrder<T extends DocumentRecord>(docs: readonly T[], set: DocumentSet | undefined): T[] {
  const index = new Map(set ? set.entries.map((e, i) => [e.id, i]) : [])
  const position = (d: T) => (d.origin === 'guide' && set && d.setId === set.id && d.guideId !== null ? (index.get(d.guideId) ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER)
  return [...docs].sort(
    (a, b) =>
      position(a) - position(b) ||
      (a.createdAt ?? Number.MAX_SAFE_INTEGER) - (b.createdAt ?? Number.MAX_SAFE_INTEGER) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )
}

// --- Status groups, expiry, attention ---------------------------------------------------------------------------------

/** The page's status groups (PRD §10.3): "In progress" gathers requested, received and the two pending steps. */
export const STATUS_GROUPS = ['not-started', 'in-progress', 'ready', 'needs-renewal', 'not-applicable'] as const
export type StatusGroup = (typeof STATUS_GROUPS)[number]

export const STATUS_GROUP_LABELS: Record<StatusGroup, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  ready: 'Ready',
  'needs-renewal': 'Needs renewal',
  'not-applicable': 'Not applicable',
}

export function statusGroup(status: DocumentStatus): StatusGroup {
  switch (status) {
    case 'requested':
    case 'received':
    case 'translation-pending':
    case 'authentication-pending':
      return 'in-progress'
    default:
      return status
  }
}

/** How many days before an expiry date it counts as soon (and needs attention). */
export const EXPIRY_SOON_DAYS = 90

export type ExpiryState = 'none' | 'ok' | 'soon' | 'expired'

/** An expiry date the person entered: none, later, within 90 days (today included), or passed (the day after it). */
export function expiryState(doc: Pick<DocumentFields, 'expiryDate'>, today: string): ExpiryState {
  if (doc.expiryDate === null) return 'none'
  if (doc.expiryDate < today) return 'expired'
  return doc.expiryDate <= addDays(today, EXPIRY_SOON_DAYS) ? 'soon' : 'ok'
}

/**
 * Something to look at (not archived): Needs review, changed or removed in the Document Guide, no longer applying
 * (unless already Not applicable), Needs renewal, or an expiry date within 90 days or passed (unless Not applicable).
 */
export function needsAttention(doc: DocumentRecord, profile: Pick<ProfileFields, 'intendedLevel' | 'track' | 'citizenshipCountry'> | null, today: string): boolean {
  if (doc.archivedAt !== null) return false
  if (doc.needsReview || doc.status === 'needs-renewal') return true
  const flags = documentFlags(doc, profile)
  if (flags.changed || flags.removed) return true
  if (doc.status === 'not-applicable') return false
  if (flags.noLongerApplies) return true
  const expiry = expiryState(doc, today)
  return expiry === 'soon' || expiry === 'expired'
}

export interface DocumentFilters {
  status: StatusGroup | 'all'
  requiredOnly: boolean
  attention: boolean
}

export const NO_DOCUMENT_FILTERS: DocumentFilters = { status: 'all', requiredOnly: false, attention: false }

/** The documents that pass the filters. "Required only" means the guide's Required label. */
export function filterDocuments<T extends DocumentRecord>(
  docs: readonly T[],
  f: DocumentFilters,
  profile: Pick<ProfileFields, 'intendedLevel' | 'track' | 'citizenshipCountry'> | null,
  today: string,
): T[] {
  return docs.filter(
    (d) => (f.status === 'all' || statusGroup(d.status) === f.status) && (!f.requiredOnly || d.requirement === 'required') && (!f.attention || needsAttention(d, profile, today)),
  )
}

export interface DocumentCounts {
  /** Documents not archived. */
  tracked: number
  byGroup: Record<StatusGroup, number>
  required: number
  attention: number
}

/** Plain counts of what the person has marked (not archived): never a score or a percentage (PRD §20.3). */
export function documentCounts(
  docs: readonly DocumentRecord[],
  profile: Pick<ProfileFields, 'intendedLevel' | 'track' | 'citizenshipCountry'> | null,
  today: string,
): DocumentCounts {
  const counts: DocumentCounts = { tracked: 0, byGroup: { 'not-started': 0, 'in-progress': 0, ready: 0, 'needs-renewal': 0, 'not-applicable': 0 }, required: 0, attention: 0 }
  for (const d of docs) {
    if (d.archivedAt !== null) continue
    counts.tracked++
    counts.byGroup[statusGroup(d.status)]++
    if (d.requirement === 'required') counts.required++
    if (needsAttention(d, profile, today)) counts.attention++
  }
  return counts
}

// --- The Document Guide's entries not tracked yet ---------------------------------------------------------------------

export interface GuideEntryOffer extends PlannedDocument {
  /** The profile shows it doesn't apply: why (shown; adding it is still the person's choice). */
  leftOut: string[] | null
}

/**
 * The set's entries with no document yet (an archived one counts as tracked: it is restored instead), in guide order,
 * each planned as it would be added now, and marked with the reason when the profile shows it doesn't apply.
 */
export function entriesToAdd(set: DocumentSet, docs: readonly Pick<DocumentRecord, 'id'>[], profile: Pick<ProfileFields, 'intendedLevel' | 'track' | 'citizenshipCountry'>): GuideEntryOffer[] {
  const have = new Set(docs.map((d) => d.id))
  return set.entries
    .filter((e) => !have.has(guideDocumentId(set.id, e.id)))
    .map((entry) => {
      const fit = entryFit(entry, profile)
      return { ...planEntry(set, entry, profile), leftOut: fit.kind === 'left-out' ? fit.reasons : null }
    })
}

/** Whether an ID is an own document's. */
export function isOwnDocumentId(id: string): boolean {
  return CUSTOM_DOCUMENT_ID_PATTERN.test(id)
}

// --- The roadmap task about a document (D50) --------------------------------------------------------------------------

/**
 * The person's roadmap task (not archived) for the checklist item about this Document Guide entry, if there is one:
 * checklist items name their entry in `documentId`.
 */
export function taskForDocument<T extends TaskRecord>(guideId: string | null, tasks: readonly T[], template: RoadmapTemplate | undefined): T | undefined {
  if (guideId === null || !template) return undefined
  return tasks.find((t) => t.archivedAt === null && itemOf(t, template)?.documentId === guideId)
}
