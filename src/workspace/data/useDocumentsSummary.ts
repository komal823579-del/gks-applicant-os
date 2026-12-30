import { useMemo } from 'react'
import { useNow } from '../../pwa/usePwa'
import type { DocumentStatus } from '../domain/documents'
import { expiryText } from '../domain/reminderPlan'
import { daysBetween, todayIn } from '../domain/zonedTime'
import type { StoredDocument } from './documentRepository'
import { useDocumentRecords } from './useDocuments'

/**
 * Counts from the person's tracked documents, for the Overview (docs/phase-2/stage-4-plan.md §3): plain counts of what
 * the person has marked, never a score or a percentage of readiness (PRD §20.3). Worked out from the document records
 * each time; never stored. It uses the same in-memory records as My documents (src/workspace/data/useDocuments.ts).
 */
export interface DocumentsSummary {
  /** Documents that are not archived. */
  tracked: number
  ready: number
  /** Requested, received, translation pending or authentication pending. */
  inProgress: number
  notStarted: number
  needsRenewal: number
  /** Required documents (not archived, not "Not applicable") and how many of them are Ready. */
  required: number
  requiredReady: number
  /** Expired, or expiring within EXPIRY_WINDOW_DAYS: soonest first, at most 3. */
  expiring: { id: string; name: string; expiryDate: string; expired: boolean; text: string }[]
}

export type DocumentsSummaryLoad = { state: 'loading' } | { state: 'error'; message: string } | { state: 'loaded'; summary: DocumentsSummary }

export const EMPTY_DOCUMENTS_SUMMARY: DocumentsSummary = {
  tracked: 0,
  ready: 0,
  inProgress: 0,
  notStarted: 0,
  needsRenewal: 0,
  required: 0,
  requiredReady: 0,
  expiring: [],
}

/** How far ahead the Overview looks for expiry dates (the longest expiry reminder offered). */
export const EXPIRY_WINDOW_DAYS = 90

const IN_PROGRESS: readonly DocumentStatus[] = ['requested', 'received', 'translation-pending', 'authentication-pending']

/** The summary of the documents as read, on `today` (YYYY-MM-DD, the person's zone). Archived ones count nowhere. */
export function buildDocumentsSummary(documents: readonly StoredDocument[], today: string): DocumentsSummary {
  const tracked = documents.filter((d) => d.archivedAt === null)
  const count = (statuses: readonly DocumentStatus[]) => tracked.filter((d) => statuses.includes(d.status)).length
  const required = tracked.filter((d) => d.requirement === 'required' && d.status !== 'not-applicable')
  const expiring = tracked
    .filter((d): d is StoredDocument & { expiryDate: string } => d.expiryDate !== null && d.status !== 'not-applicable' && daysBetween(today, d.expiryDate) <= EXPIRY_WINDOW_DAYS)
    .sort((a, b) => (a.expiryDate < b.expiryDate ? -1 : a.expiryDate > b.expiryDate ? 1 : a.name.localeCompare(b.name)))
    .slice(0, 3)
    .map((d) => ({ id: d.id, name: d.name, expiryDate: d.expiryDate, expired: d.expiryDate < today, text: expiryText(d.expiryDate, today) }))
  return {
    tracked: tracked.length,
    ready: count(['ready']),
    inProgress: count(IN_PROGRESS),
    notStarted: count(['not-started']),
    needsRenewal: count(['needs-renewal']),
    required: required.length,
    requiredReady: required.filter((d) => d.status === 'ready').length,
    expiring,
  }
}

/** The summary for this account, with today in `zone` (the profile's, else the device's). */
export function useDocumentsSummary(uid: string, zone: string): { load: DocumentsSummaryLoad; reload: () => void } {
  const { load: records, reload } = useDocumentRecords(uid)
  const now = useNow()
  const today = todayIn(zone, now.getTime())
  const load = useMemo((): DocumentsSummaryLoad => {
    if (records.state !== 'loaded') return records
    return { state: 'loaded', summary: buildDocumentsSummary(records.records, today) }
  }, [records, today])
  return { load, reload }
}
