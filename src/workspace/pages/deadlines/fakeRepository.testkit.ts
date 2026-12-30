import { vi } from 'vitest'
import type { TimelineEvent } from '../../../content/model'
import type * as Repository from '../../data/deadlineRepository'
import type { StoredDeadline } from '../../data/deadlineRepository'
import { CUSTOM_DEADLINE_ID_PATTERN, deadlineProblems, officialDeadlineId, type DeadlineFields } from '../../domain/deadlines'
import { checkOfficial, deadlineFromEvent } from '../../domain/officialDeadlines'

/**
 * For the page tests only (never imported by the app): an in-memory stand-in for src/workspace/data/deadlineRepository.ts
 * that behaves as the real one does against Firestore (versions, conflicts, official deadlines made once and changed
 * only in status, reminder and "Use the new date"). The state lives in the test (vi.hoisted), so it outlives
 * vi.resetModules.
 */

export interface FakeDeadlineState {
  deadlines: Map<string, StoredDeadline>
  clock: number
  nextId: number
}

export function emptyDeadlineState(): FakeDeadlineState {
  return { deadlines: new Map(), clock: 1000, nextId: 1 }
}

const FIELD_KEYS = [
  'kind',
  'title',
  'description',
  'dueDate',
  'dueTime',
  'timezone',
  'eventId',
  'sourceId',
  'programme',
  'applicationYear',
  'track',
  'countryCode',
  'institutionId',
  'relatedTaskId',
  'relatedDocumentId',
  'status',
  'reminderEnabled',
] as const

const pick = (f: DeadlineFields): DeadlineFields => Object.fromEntries(FIELD_KEYS.map((k) => [k, f[k]])) as unknown as DeadlineFields

/** A stored deadline with these fields (version 1 unless given). */
export function storedDeadline(id: string, fields: DeadlineFields, extra: Partial<StoredDeadline> = {}): StoredDeadline {
  return { id, ...pick(fields), schemaVersion: 1, version: 1, createdAt: 1, updatedAt: 1, ...extra }
}

/** The repository module, with every write and read on `state` (one account: the tests sign in as Alice). */
export function fakeDeadlineRepository(state: FakeDeadlineState, actual: typeof Repository): typeof Repository {
  const tick = () => (state.clock += 1000)
  const check = (id: string, fields: DeadlineFields) => {
    const problems = deadlineProblems(id, fields)
    if (problems.length > 0) throw new actual.DeadlineValidationError(problems)
  }
  const create = (id: string, fields: DeadlineFields) => {
    const time = tick()
    const deadline = storedDeadline(id, fields, { createdAt: time, updatedAt: time })
    state.deadlines.set(id, deadline)
    return { ...deadline }
  }
  const change = (id: string, shownVersion: number, next: (stored: StoredDeadline) => DeadlineFields) => {
    const stored = state.deadlines.get(id)
    if (!stored) throw new actual.DeadlineNotFoundError(id)
    if (stored.version !== shownVersion) throw new actual.DeadlineConflictError({ ...stored })
    const fields = pick(next(stored))
    check(id, fields)
    const changed: string[] = FIELD_KEYS.filter((k) => fields[k] !== stored[k])
    if (changed.length === 0) return { changed, deadline: { ...stored } }
    const saved = { ...stored, ...fields, version: stored.version + 1, updatedAt: tick() }
    state.deadlines.set(id, saved)
    return { changed, deadline: { ...saved } }
  }
  return {
    ...actual,
    loadDeadlines: vi.fn(async () => [...state.deadlines.values()].map((d) => ({ ...d }))),
    addOfficialDeadline: vi.fn(async (_uid: string, event: TimelineEvent) => {
      const fields = deadlineFromEvent(event)
      const id = officialDeadlineId(event.id)
      check(id, fields)
      if (checkOfficial(fields).kind !== 'same') throw new actual.DeadlineValidationError([{ field: 'id', message: 'Not a valid official deadline.' }])
      const held = state.deadlines.get(id)
      if (held) return { outcome: 'existing' as const, deadline: { ...held } }
      return { outcome: 'created' as const, deadline: create(id, fields) }
    }),
    createCustomDeadline: vi.fn(async (_uid: string, fields: DeadlineFields) => {
      if (fields.kind === 'official') throw new actual.DeadlineValidationError([{ field: 'kind', message: 'Official dates come only from the app’s timeline.' }])
      const id = `custom-${String(state.nextId++).padStart(12, '0')}`
      check(id, fields)
      return create(id, fields)
    }),
    updateDeadline: vi.fn(async (_uid: string, id: string, next: DeadlineFields, shownVersion: number) => {
      check(id, next)
      return change(id, shownVersion, (stored) => {
        const fixed = stored.kind === 'official' ? FIELD_KEYS.filter((k) => k !== 'status' && k !== 'reminderEnabled') : (['kind', 'eventId', 'sourceId'] as const)
        const moved = fixed.filter((k) => next[k] !== stored[k])
        if (moved.length > 0) throw new actual.DeadlineValidationError(moved.map((field) => ({ field, message: 'This can’t be changed.' })))
        return next
      })
    }),
    refreshOfficialDate: vi.fn(async (_uid: string, id: string, shownVersion: number) =>
      change(id, shownVersion, (stored) => {
        const found = checkOfficial(stored)
        if (found.kind === 'not-official' || found.kind === 'removed') throw new actual.DeadlineValidationError([{ field: 'id', message: 'This date is not in the app’s timeline any more.' }])
        const fresh = deadlineFromEvent(found.event)
        return { ...stored, title: fresh.title, dueDate: fresh.dueDate, dueTime: fresh.dueTime }
      }),
    ),
    deleteDeadline: vi.fn(async (_uid: string, id: string) => {
      if (!id.startsWith('official--') && !CUSTOM_DEADLINE_ID_PATTERN.test(id)) throw new actual.DeadlineValidationError([{ field: 'id', message: 'Not a valid deadline.' }])
      state.deadlines.delete(id)
    }),
  }
}
