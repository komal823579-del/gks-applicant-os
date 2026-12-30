import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StoredDocument } from './documentRepository'
import { buildDocumentsSummary, EMPTY_DOCUMENTS_SUMMARY } from './useDocumentsSummary'

const repo = vi.hoisted(() => ({ loadDocuments: vi.fn() }))
vi.mock('./documentRepository', async () => ({ ...(await vi.importActual<typeof import('./documentRepository')>('./documentRepository')), loadDocuments: repo.loadDocuments }))
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))

const doc = (id: string, p: Partial<StoredDocument> = {}) =>
  ({ id, name: `Document ${id}`, requirement: 'required', status: 'not-started', expiryDate: null, archivedAt: null, version: 1, ...p }) as StoredDocument

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('buildDocumentsSummary', () => {
  it('is all zero with nothing tracked', () => {
    expect(buildDocumentsSummary([], '2026-12-06')).toEqual(EMPTY_DOCUMENTS_SUMMARY)
  })

  it('counts each status, and required documents ready, leaving archived ones out', () => {
    const summary = buildDocumentsSummary(
      [
        doc('a', { status: 'ready' }),
        doc('b', { status: 'ready', requirement: 'optional' }),
        doc('c', { status: 'requested' }),
        doc('d', { status: 'received' }),
        doc('e', { status: 'translation-pending' }),
        doc('f', { status: 'authentication-pending', requirement: 'conditional' }),
        doc('g'),
        doc('h', { status: 'needs-renewal' }),
        doc('i', { status: 'not-applicable' }),
        doc('j', { status: 'ready', archivedAt: 5 }),
      ],
      '2026-12-06',
    )
    expect(summary).toEqual({ tracked: 9, ready: 2, inProgress: 4, notStarted: 1, needsRenewal: 1, required: 6, requiredReady: 1, expiring: [] })
  })

  it('lists expired documents and those expiring within 90 days, soonest first, at most 3', () => {
    const summary = buildDocumentsSummary(
      [
        doc('later', { expiryDate: '2027-03-06', name: 'Visa' }),
        doc('far', { expiryDate: '2027-03-07' }),
        doc('gone', { expiryDate: '2026-12-01', name: 'Passport' }),
        doc('na', { expiryDate: '2026-12-02', status: 'not-applicable' }),
        doc('archived', { expiryDate: '2026-12-02', archivedAt: 1 }),
        doc('soon', { expiryDate: '2026-12-20', name: 'Bank statement' }),
        doc('soonest-after-three', { expiryDate: '2027-02-01' }),
      ],
      '2026-12-06',
    )
    expect(summary.expiring).toEqual([
      { id: 'gone', name: 'Passport', expiryDate: '2026-12-01', expired: true, text: 'Expired on 1 December' },
      { id: 'soon', name: 'Bank statement', expiryDate: '2026-12-20', expired: false, text: 'Expires in 14 days' },
      { id: 'soonest-after-three', name: 'Document soonest-after-three', expiryDate: '2027-02-01', expired: false, text: 'Expires in 57 days' },
    ])
    expect(buildDocumentsSummary([doc('later', { expiryDate: '2027-03-06' }), doc('far', { expiryDate: '2027-03-07' })], '2026-12-06').expiring.map((d) => d.id)).toEqual(['later'])
  })
})

describe('useDocumentsSummary', () => {
  it('reads the documents once and counts days in the zone given', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // 7 December, 00:30 in Korea; 6 December in India.
    vi.setSystemTime(new Date('2026-12-07T00:30:00+09:00'))
    repo.loadDocuments.mockResolvedValue([doc('a', { expiryDate: '2026-12-06' })])
    vi.resetModules()
    const { useDocumentsSummary } = await import('./useDocumentsSummary')
    const { session } = await import('../auth/session')
    act(() => {
      session.userChanged({ uid: 'alice', email: 'alice@example.com', emailVerified: true })
      session.setupSucceeded('alice')
    })
    const india = renderHook(() => useDocumentsSummary('alice', 'Asia/Kolkata'))
    expect(india.result.current.load).toEqual({ state: 'loading' })
    await waitFor(() => expect(india.result.current.load.state).toBe('loaded'))
    const korea = renderHook(() => useDocumentsSummary('alice', 'Asia/Seoul'))
    const text = (view: typeof india) => (view.result.current.load.state === 'loaded' ? view.result.current.load.summary.expiring[0].text : null)
    expect(text(india)).toBe('Expires today')
    expect(text(korea)).toBe('Expired on 6 December')
    expect(repo.loadDocuments).toHaveBeenCalledTimes(1)
  })
})
