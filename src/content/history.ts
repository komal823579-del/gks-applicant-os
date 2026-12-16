import type { ProgramId, SourceId } from './model'
import { noticeUrl } from './sources'

/**
 * Dates of past GKS cycles, read from the official GKS notice board (S4) on
 * 6 December 2026. They are history: the app shows them for orientation and
 * never as a forecast or a deadline (PRD §6.5, §11.3).
 */

export interface PastDate {
  /** YYYY-MM-DD, the day the notice was posted. */
  date: string
  noticeUrl?: string
}

export interface PastCycle {
  program: ProgramId
  /** Cycle label as NIIED uses it: year of entry to Korea. */
  label: string
  guideline: PastDate
  /** Missing while the cycle is still running. */
  finalResults?: PastDate
  sourceIds: SourceId[]
}

export const PAST_CYCLES: PastCycle[] = [
  { program: 'gks-u', label: '2024 GKS-U', guideline: { date: '2023-09-11' }, finalResults: { date: '2024-01-12' }, sourceIds: ['S4'] },
  { program: 'gks-u', label: '2025 GKS-U', guideline: { date: '2024-09-10' }, finalResults: { date: '2025-01-10' }, sourceIds: ['S4'] },
  {
    program: 'gks-u',
    label: '2026 GKS-U',
    guideline: { date: '2025-09-05', noticeUrl: noticeUrl(4385) },
    finalResults: { date: '2026-01-09', noticeUrl: noticeUrl(4417) },
    sourceIds: ['S4', 'S23', 'S22'],
  },
  { program: 'gks-u', label: '2027 GKS-U', guideline: { date: '2026-09-09', noticeUrl: noticeUrl(4522) }, sourceIds: ['S4', 'S1'] },
  { program: 'gks-g', label: '2023 GKS-G', guideline: { date: '2023-02-10' }, finalResults: { date: '2023-06-30' }, sourceIds: ['S4'] },
  { program: 'gks-g', label: '2024 GKS-G', guideline: { date: '2024-02-08' }, finalResults: { date: '2024-06-28' }, sourceIds: ['S4'] },
  { program: 'gks-g', label: '2025 GKS-G', guideline: { date: '2025-01-24' }, finalResults: { date: '2025-07-02' }, sourceIds: ['S4'] },
  {
    program: 'gks-g',
    label: '2026 GKS-G',
    guideline: { date: '2026-02-02', noticeUrl: noticeUrl(4420) },
    finalResults: { date: '2026-07-01', noticeUrl: noticeUrl(4509) },
    sourceIds: ['S4', 'S8', 'S21'],
  },
]

export interface RoundComparison {
  label: string
  /** 2026 GKS-U, as it happened. */
  previous: PastDate & { display: string }
  /** 2027 GKS-U, as published so far. */
  current: { display: string; noticeUrl?: string }
}

/**
 * Selection rounds of the last completed GKS-U cycle next to this one, so
 * applicants can see how long the steps took. Not a forecast.
 */
export const GKSU_ROUNDS_2026_VS_2027: RoundComparison[] = [
  {
    label: 'Guideline published',
    previous: { date: '2025-09-05', display: '5 September 2025', noticeUrl: noticeUrl(4385) },
    current: { display: '9 September 2026', noticeUrl: noticeUrl(4522) },
  },
  {
    label: 'Embassy Track 2nd-round results',
    previous: { date: '2025-12-12', display: '12 December 2025', noticeUrl: noticeUrl(4406) },
    current: { display: '2 December 2026', noticeUrl: noticeUrl(4546) },
  },
  {
    label: 'University Track 2nd-round results',
    previous: { date: '2025-12-24', display: '24 December 2025', noticeUrl: noticeUrl(4412) },
    current: { display: 'Expected within December 2026 (not yet published on 16 December 2026)' },
  },
  {
    label: 'Embassy Track 3rd-round results',
    previous: { date: '2025-12-26', display: '26 December 2025', noticeUrl: noticeUrl(4413) },
    current: { display: '24 December 2026, 10:00 KST (tentative)' },
  },
  {
    label: 'Final results',
    previous: { date: '2026-01-09', display: '9 January 2026', noticeUrl: noticeUrl(4417) },
    current: { display: '7 January 2027 (expected)' },
  },
]
