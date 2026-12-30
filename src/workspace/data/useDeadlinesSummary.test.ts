import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { kstDay } from '../../content/kst'
import type { TimelineEvent } from '../../content/model'
import type { StoredDeadline } from './deadlineRepository'
import { buildDeadlinesSummary, EMPTY_DEADLINES_SUMMARY } from './useDeadlinesSummary'

const repo = vi.hoisted(() => ({ loadDeadlines: vi.fn() }))
vi.mock('./deadlineRepository', async () => ({ ...(await vi.importActual<typeof import('./deadlineRepository')>('./deadlineRepository')), loadDeadlines: repo.loadDeadlines }))
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))

const NOW = Date.parse('2026-12-06T12:00:00+09:00')
const deadline = (id: string, p: Partial<StoredDeadline> = {}) =>
  ({ id, title: `Deadline ${id}`, kind: 'personal', status: 'active', reminderEnabled: true, dueDate: '2026-12-10', dueTime: null, timezone: 'Asia/Seoul', eventId: null, version: 1, ...p }) as StoredDeadline

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('buildDeadlinesSummary', () => {
  it('is all zero with no deadlines', () => {
    expect(buildDeadlinesSummary([], NOW, 'Asia/Seoul')).toEqual(EMPTY_DEADLINES_SUMMARY)
  })

  it('counts active, official and overdue ones, and lists the next three to come', () => {
    const summary = buildDeadlinesSummary(
      [
        deadline('custom-aaaaaaaaaaaa', { dueDate: '2026-12-05', title: 'Late one' }),
        deadline('official--u27-a', { kind: 'official', eventId: null, dueDate: '2026-12-23', dueTime: '18:00', title: 'Send the originals' }),
        deadline('custom-bbbbbbbbbbbb', { kind: 'milestone', dueDate: '2026-12-06', title: 'First draft done' }),
        deadline('custom-cccccccccccc', { dueDate: '2026-12-08', dueTime: '09:00', timezone: 'Asia/Kolkata', title: 'Call the school' }),
        deadline('custom-dddddddddddd', { dueDate: '2027-01-30' }),
        deadline('custom-eeeeeeeeeeee', { status: 'completed', dueDate: '2026-12-07' }),
        deadline('custom-ffffffffffff', { status: 'dismissed', dueDate: '2026-12-01' }),
      ],
      NOW,
      'Asia/Seoul',
      [],
    )
    expect(summary).toEqual({
      total: 7,
      active: 5,
      officialActive: 1,
      overdue: 1,
      upcoming: [
        { id: 'custom-bbbbbbbbbbbb', title: 'First draft done', kind: 'milestone', dueText: 'Due today', when: '6 December 2026', changed: false },
        { id: 'custom-cccccccccccc', title: 'Call the school', kind: 'personal', dueText: 'Due in 2 days', when: '8 December 2026, 09:00 GMT+5:30', changed: false },
        { id: 'official--u27-a', title: 'Send the originals', kind: 'official', dueText: 'Due in 17 days', when: '23 December 2026, 18:00 Korea time', changed: false },
      ],
    })
  })

  it('uses the timeline’s date for an official deadline whose date changed', () => {
    const timeline: TimelineEvent[] = [
      { id: 'u27-x', program: 'gks-u', year: 2027, layer: 'current', phase: 'final-results', title: 'x', date: kstDay('2026-12-09', 'x'), track: 'all', sourceIds: ['S1'], verification: 'confirmed' },
    ]
    const summary = buildDeadlinesSummary([deadline('official--u27-x', { kind: 'official', eventId: 'u27-x', dueDate: '2027-01-15' })], NOW, 'Asia/Seoul', timeline)
    expect(summary.upcoming).toEqual([{ id: 'official--u27-x', title: 'Deadline official--u27-x', kind: 'official', dueText: 'Due in 3 days', when: '9 December 2026', changed: true }])
  })

  it('counts days in the person’s zone', () => {
    // 6 December, 21:00 in India is 7 December, 00:30 in Korea.
    const now = Date.parse('2026-12-07T00:30:00+09:00')
    const deadlines = [deadline('custom-aaaaaaaaaaaa', { dueDate: '2026-12-07' })]
    expect(buildDeadlinesSummary(deadlines, now, 'Asia/Seoul').upcoming[0].dueText).toBe('Due today')
    expect(buildDeadlinesSummary(deadlines, now, 'Asia/Kolkata').upcoming[0].dueText).toBe('Due tomorrow')
  })
})

describe('useDeadlinesSummary', () => {
  it('reads the deadlines once, and says when they can’t be read', async () => {
    repo.loadDeadlines.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'unavailable' })).mockResolvedValue([deadline('custom-aaaaaaaaaaaa')])
    vi.resetModules()
    const { useDeadlinesSummary } = await import('./useDeadlinesSummary')
    const { DEADLINE_MESSAGES } = await import('./useDeadlines')
    const { session } = await import('../auth/session')
    act(() => {
      session.userChanged({ uid: 'alice', email: 'alice@example.com', emailVerified: true })
      session.setupSucceeded('alice')
    })
    const view = renderHook(() => useDeadlinesSummary('alice', 'Asia/Seoul'))
    await waitFor(() => expect(view.result.current.load).toEqual({ state: 'error', message: DEADLINE_MESSAGES.loadFailed }))
    act(() => view.result.current.reload())
    await waitFor(() => expect(view.result.current.load.state).toBe('loaded'))
    expect(repo.loadDeadlines).toHaveBeenCalledTimes(2)
  })
})
