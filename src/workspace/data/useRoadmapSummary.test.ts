import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyProfileFields } from '../domain/profile'
import { GKSU_2027_TEMPLATE, planRoadmap } from '../domain/roadmapTemplate'
import type { StoredRoadmap, StoredTask } from './taskRepository'
import { buildRoadmapSummary, EMPTY_ROADMAP_SUMMARY } from './useRoadmapSummary'

const repo = vi.hoisted(() => ({ loadRoadmapRecords: vi.fn() }))
vi.mock('./taskRepository', async () => {
  const actual = await vi.importActual<typeof import('./taskRepository')>('./taskRepository')
  return { ...actual, loadRoadmapRecords: repo.loadRoadmapRecords }
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))

const PLAN = planRoadmap(GKSU_2027_TEMPLATE, { ...emptyProfileFields(), track: 'embassy', intendedLevel: 'bachelor', citizenshipCountry: 'IN' })
const ROADMAP: StoredRoadmap = { ...PLAN.roadmap, schemaVersion: 1, createdAt: 1, updatedAt: 1 }
/** The planned task with this checklist item ID, as stored. */
const task = (itemId: string, p: Partial<StoredTask> = {}): StoredTask => {
  const planned = PLAN.tasks.find((t) => t.item.id === itemId)!
  return { id: planned.id, ...planned.fields, schemaVersion: 1, version: 1, completedAt: null, archivedAt: null, createdAt: 1, updatedAt: 1, ...p }
}
const own = (id: string, p: Partial<StoredTask> = {}): StoredTask => ({
  id,
  roadmapId: null,
  templateItemId: null,
  templateHash: null,
  origin: 'custom',
  title: `Own ${id}`,
  description: null,
  stage: 'arrival',
  requirement: 'personal',
  needsReview: false,
  status: 'not-started',
  priority: null,
  startDate: null,
  dueDate: null,
  notApplicableReason: null,
  privateNote: null,
  schemaVersion: 1,
  version: 1,
  completedAt: null,
  archivedAt: null,
  createdAt: 1,
  updatedAt: 1,
  ...p,
})

beforeEach(() => {
  vi.clearAllMocks()
})

describe('buildRoadmapSummary', () => {
  it('is empty with no roadmap and no tasks', () => {
    expect(buildRoadmapSummary(null, [])).toEqual(EMPTY_ROADMAP_SUMMARY)
  })

  it('counts what the person marked, never archived tasks', () => {
    const tasks = [
      task('elig-citizenship', { status: 'completed' }),
      task('elig-age', { status: 'not-applicable' }),
      task('elig-education', { needsReview: true }),
      task('sub-embassy-online', { templateHash: '00000000' }),
      own('custom-aaaaaaaaaaaa', { status: 'completed' }),
      own('custom-bbbbbbbbbbbb', { archivedAt: 3, needsReview: false, dueDate: '2027-01-01' }),
    ]
    const summary = buildRoadmapSummary(ROADMAP, tasks)
    expect(summary).toMatchObject({
      roadmap: { templateId: 'gksu-2027', title: '2027 GKS-U roadmap' },
      total: 5,
      completed: 2,
      requiredTotal: 3,
      requiredCompleted: 1,
      needsReview: 2,
    })
  })

  it('lists open tasks with a due date, soonest first, at most 3', () => {
    const tasks = [
      task('elig-citizenship', { dueDate: '2027-02-01' }),
      task('elig-age', { dueDate: '2027-01-10', status: 'completed' }),
      own('custom-aaaaaaaaaaaa', { dueDate: '2027-01-05', status: 'waiting' }),
      own('custom-bbbbbbbbbbbb', { dueDate: '2027-01-20' }),
      own('custom-cccccccccccc', { dueDate: '2026-12-01', status: 'not-applicable' }),
      own('custom-dddddddddddd', { dueDate: '2027-03-01' }),
      own('custom-eeeeeeeeeeee', { dueDate: '2026-12-20', archivedAt: 4 }),
    ]
    expect(buildRoadmapSummary(ROADMAP, tasks).dueSoon).toEqual([
      { id: 'custom-aaaaaaaaaaaa', title: 'Own custom-aaaaaaaaaaaa', dueDate: '2027-01-05', status: 'waiting' },
      { id: 'custom-bbbbbbbbbbbb', title: 'Own custom-bbbbbbbbbbbb', dueDate: '2027-01-20', status: 'not-started' },
      { id: task('elig-citizenship').id, title: task('elig-citizenship').title, dueDate: '2027-02-01', status: 'not-started' },
    ])
  })

  it('the current stage is the first stage, in roadmap order, with an open task', () => {
    const tasks = [task('elig-citizenship', { status: 'completed' }), task('sub-embassy-online'), own('custom-aaaaaaaaaaaa')]
    expect(buildRoadmapSummary(ROADMAP, tasks).currentStage).toBe('apply')
    expect(buildRoadmapSummary(ROADMAP, [task('elig-citizenship', { status: 'completed' })]).currentStage).toBeNull()
  })

  it('own tasks count without a roadmap', () => {
    expect(buildRoadmapSummary(null, [own('custom-aaaaaaaaaaaa')])).toMatchObject({ roadmap: null, total: 1, currentStage: 'arrival' })
  })
})

describe('useRoadmapSummary', () => {
  it('reads the records once and shows the summary', async () => {
    vi.resetModules()
    const { useRoadmapSummary } = await import('./useRoadmapSummary')
    const { session } = await import('../auth/session')
    act(() => {
      session.userChanged({ uid: 'alice', email: 'alice@example.com', emailVerified: true })
      session.setupSucceeded('alice')
    })
    repo.loadRoadmapRecords.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'internal' }))
    const { result } = renderHook(() => useRoadmapSummary('alice'))
    expect(result.current.load).toEqual({ state: 'loading' })
    await waitFor(() => expect(result.current.load.state).toBe('error'))
    repo.loadRoadmapRecords.mockResolvedValueOnce({ roadmaps: [ROADMAP], tasks: [task('elig-citizenship', { status: 'completed' })] })
    act(() => result.current.reload())
    await waitFor(() => expect(result.current.load.state).toBe('loaded'))
    if (result.current.load.state === 'loaded') expect(result.current.load.summary).toMatchObject({ total: 1, completed: 1 })
    expect(repo.loadRoadmapRecords).toHaveBeenCalledTimes(2)
  })
})
