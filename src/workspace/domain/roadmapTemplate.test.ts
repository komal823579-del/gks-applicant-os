import { describe, expect, it } from 'vitest'
import { LAST_VERIFIED } from '../../content/config'
import { GKSU_2027_CHECKLIST } from '../../content/gksu-2027/checklist'
import type { ChecklistItem } from '../../content/model'
import { ROADMAP } from '../../content/roadmap'
import { emptyProfileFields, type ProfileFields } from './profile'
import {
  addDays,
  audienceOf,
  chooseTemplate,
  diffRoadmap,
  entryStage,
  filterTasks,
  GENERIC_LEFT_OUT_REASON,
  getTemplate,
  GKSU_2027_TEMPLATE,
  groupByStage,
  hasChanges,
  inRoadmapOrder,
  isOverdue,
  itemFit,
  itemHash,
  leftOutByReason,
  localToday,
  NO_FILTERS,
  openingStage,
  planRoadmap,
  roadmapCounts,
  roadmapDetails,
  ROADMAP_TEMPLATES,
  sortTasks,
  stageLabel,
  STAGE_TITLES,
  taskFlags,
  taskFromItem,
  wantsReview,
  type RoadmapTemplate,
  type TaskRecord,
} from './roadmapTemplate'
import { PUBLIC_ID_PATTERN } from './saved'
import { roadmapProblems, TASK_REQUIREMENTS, TASK_STAGES, taskProblems, templateTaskId, type RoadmapFields } from './tasks'

const profile = (p: Partial<ProfileFields> = {}): ProfileFields => ({ ...emptyProfileFields(), programme: 'gks-u', intendedYear: 2027, ...p })

const item = (p: Partial<ChecklistItem> & { id: string }): ChecklistItem => ({
  title: `Item ${p.id}`,
  description: 'What to do.',
  category: 'eligibility',
  stage: 'eligibility',
  requirement: 'required',
  sourceIds: ['S1'],
  trust: 'official',
  ...p,
})

/** A small template for the diff and order tests. */
const ITEMS: ChecklistItem[] = [
  item({ id: 'a', stage: 'eligibility' }),
  item({ id: 'emb', stage: 'apply', appliesTo: { tracks: ['embassy'] } }),
  item({ id: 'uni', stage: 'apply', appliesTo: { tracks: ['university'] } }),
  item({ id: 'india', stage: 'documents', appliesTo: { countries: ['IN'] } }),
  item({ id: 'b', stage: 'documents', requirement: 'conditional', condition: 'If you have one.' }),
]
const T: RoadmapTemplate = { id: 'test-2027', title: 'Test roadmap', programme: 'gks-u', applicationYear: 2027, version: '2026-12-13', items: ITEMS }

let created = 0
/** A stored task as the app holds it. */
function stored(fields: Partial<TaskRecord> & { id?: string } = {}): TaskRecord {
  created++
  return {
    id: `custom-${String(created).padStart(12, '0')}`,
    roadmapId: null,
    templateItemId: null,
    templateHash: null,
    origin: 'custom',
    title: 'Own task',
    description: null,
    stage: 'documents',
    requirement: 'personal',
    needsReview: false,
    status: 'not-started',
    priority: null,
    startDate: null,
    dueDate: null,
    notApplicableReason: null,
    privateNote: null,
    archivedAt: null,
    createdAt: created,
    ...fields,
  }
}

/** The stored task a template item became. */
function fromItem(template: RoadmapTemplate, id: string, extra: Partial<TaskRecord> = {}): TaskRecord {
  const it = template.items.find((i) => i.id === id)!
  return stored({ id: templateTaskId(template.id, id), ...taskFromItem(template, it, false), ...extra })
}

const roadmapOf = (p: Partial<RoadmapFields> = {}): RoadmapFields => ({
  templateId: T.id,
  templateVersion: T.version,
  programme: 'gks-u',
  applicationYear: 2027,
  degreeLevel: null,
  track: null,
  countryCode: null,
  status: 'active',
  ...p,
})

describe('the templates (D25)', () => {
  it('has one template, made from the 2027 GKS-U Master Checklist', () => {
    expect(ROADMAP_TEMPLATES).toEqual([GKSU_2027_TEMPLATE])
    expect(GKSU_2027_TEMPLATE).toMatchObject({ id: 'gksu-2027', title: '2027 GKS-U roadmap', programme: 'gks-u', applicationYear: 2027, version: LAST_VERIFIED })
    expect(GKSU_2027_TEMPLATE.items).toBe(GKSU_2027_CHECKLIST)
    expect(getTemplate('gksu-2027')).toBe(GKSU_2027_TEMPLATE)
    expect(getTemplate('gksg-2027')).toBeUndefined()
  })

  it('every checklist item can become a valid task', () => {
    const items = GKSU_2027_TEMPLATE.items
    expect(items.length).toBe(79)
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length)
    for (const i of items) {
      expect(i.id, i.id).toMatch(PUBLIC_ID_PATTERN)
      expect(TASK_STAGES, i.id).toContain(i.stage)
      expect(TASK_REQUIREMENTS, i.id).toContain(i.requirement)
      expect(taskProblems(templateTaskId('gksu-2027', i.id), taskFromItem(GKSU_2027_TEMPLATE, i, true)), i.id).toEqual([])
      for (const dep of i.dependencies ?? []) expect(items.some((d) => d.id === dep), `${i.id} → ${dep}`).toBe(true)
    }
  })

  it('needs a programme and a GKS year in the profile', () => {
    expect(chooseTemplate({ programme: null, intendedYear: null })).toEqual({ kind: 'needs-profile', missing: ['programme', 'intendedYear'] })
    expect(chooseTemplate({ programme: 'gks-u', intendedYear: null })).toEqual({ kind: 'needs-profile', missing: ['intendedYear'] })
    expect(chooseTemplate({ programme: null, intendedYear: 2027 })).toEqual({ kind: 'needs-profile', missing: ['programme'] })
  })

  it('never invents a template for another programme or year', () => {
    expect(chooseTemplate({ programme: 'gks-g', intendedYear: 2027 })).toEqual({ kind: 'no-template', programme: 'gks-g', year: 2027 })
    expect(chooseTemplate({ programme: 'gks-u', intendedYear: 2028 })).toEqual({ kind: 'no-template', programme: 'gks-u', year: 2028 })
    expect(chooseTemplate({ programme: 'gks-u', intendedYear: 2026 })).toEqual({ kind: 'no-template', programme: 'gks-u', year: 2026 })
    expect(chooseTemplate({ programme: 'gks-u', intendedYear: 2027 })).toEqual({ kind: 'template', template: GKSU_2027_TEMPLATE })
  })
})

describe('the audience from the profile', () => {
  it('reads track, level and country the way Phase 1 does', () => {
    expect(audienceOf(roadmapDetails(profile()))).toEqual({ track: 'undecided', level: null, country: null })
    expect(audienceOf(roadmapDetails(profile({ track: 'embassy', intendedLevel: 'bachelor', citizenshipCountry: 'IN' })))).toEqual({
      track: 'embassy',
      level: 'bachelor',
      country: 'IN',
    })
    expect(audienceOf(roadmapDetails(profile({ track: 'university', intendedLevel: 'associate', citizenshipCountry: 'AE' })))).toEqual({
      track: 'university',
      level: 'associate',
      country: 'other',
    })
  })

  it('keeps only GKS-U levels, and the citizenship code itself', () => {
    expect(roadmapDetails({ intendedLevel: 'master', track: null, citizenshipCountry: 'NP' })).toEqual({ degreeLevel: null, track: null, countryCode: 'NP' })
    expect(audienceOf({ degreeLevel: 'doctoral', track: null, countryCode: null }).level).toBeNull()
  })
})

describe('which items become tasks (D26)', () => {
  const undecided = audienceOf({ degreeLevel: null, track: null, countryCode: null })
  const known = (track: 'embassy' | 'university', level: 'bachelor' | 'associate', countryCode: string) => audienceOf({ degreeLevel: level, track, countryCode })

  it('an item for everyone is a task that needs no review', () => {
    expect(itemFit(item({ id: 'x' }), undecided)).toEqual({ kind: 'task', needsReview: false, reasons: [] })
    expect(itemFit(item({ id: 'x', appliesTo: {} }), undecided)).toEqual({ kind: 'task', needsReview: false, reasons: [] })
  })

  it('a missing deciding detail never hides an item: it needs review, with whom it is for', () => {
    expect(itemFit(item({ id: 'x', appliesTo: { tracks: ['embassy'] } }), undecided)).toEqual({ kind: 'task', needsReview: true, reasons: ['Embassy Track only'] })
    expect(itemFit(item({ id: 'x', appliesTo: { levels: ['bachelor'] } }), undecided)).toEqual({ kind: 'task', needsReview: true, reasons: ['Bachelor’s applicants only'] })
    expect(itemFit(item({ id: 'x', appliesTo: { countries: ['IN'] } }), undecided)).toEqual({ kind: 'task', needsReview: true, reasons: ['India only'] })
    expect(itemFit(item({ id: 'x', appliesTo: { tracks: ['embassy'], countries: ['IN'] } }), undecided)).toEqual({
      kind: 'task',
      needsReview: true,
      reasons: ['Embassy Track only', 'India only'],
    })
  })

  it('a known detail that fits needs no review; one missing detail still does', () => {
    expect(itemFit(item({ id: 'x', appliesTo: { tracks: ['embassy'] } }), known('embassy', 'bachelor', 'IN'))).toEqual({ kind: 'task', needsReview: false, reasons: [] })
    expect(itemFit(item({ id: 'x', appliesTo: { tracks: ['embassy'], countries: ['IN'] } }), audienceOf({ degreeLevel: null, track: 'embassy', countryCode: null }))).toEqual({
      kind: 'task',
      needsReview: true,
      reasons: ['India only'],
    })
  })

  it('a list naming every choice decides nothing', () => {
    expect(itemFit(item({ id: 'x', appliesTo: { tracks: ['embassy', 'university'], levels: ['associate', 'bachelor'] } }), undecided)).toEqual({
      kind: 'task',
      needsReview: false,
      reasons: [],
    })
  })

  it('an item the details rule out is left out, with Phase 1’s labels as reasons', () => {
    expect(itemFit(item({ id: 'x', appliesTo: { tracks: ['embassy'] } }), known('university', 'bachelor', 'IN'))).toEqual({ kind: 'left-out', reasons: ['Embassy Track only'] })
    expect(itemFit(item({ id: 'x', appliesTo: { levels: ['bachelor'] } }), known('embassy', 'associate', 'IN'))).toEqual({ kind: 'left-out', reasons: ['Bachelor’s applicants only'] })
    expect(itemFit(item({ id: 'x', appliesTo: { countries: ['IN'] } }), known('embassy', 'bachelor', 'AE'))).toEqual({ kind: 'left-out', reasons: ['India only'] })
    expect(itemFit(item({ id: 'x', appliesTo: { tracks: ['embassy'], countries: ['IN'] } }), known('university', 'bachelor', 'AE'))).toEqual({
      kind: 'left-out',
      reasons: ['Embassy Track only', 'India only'],
    })
    // Only the detail that rules it out is named.
    expect(itemFit(item({ id: 'x', appliesTo: { tracks: ['embassy'], countries: ['IN'] } }), known('university', 'bachelor', 'IN'))).toEqual({
      kind: 'left-out',
      reasons: ['Embassy Track only'],
    })
  })

  it('falls back to a plain reason when Phase 1 has no label for it', () => {
    expect(itemFit(item({ id: 'x', appliesTo: { tracks: ['embassy', 'university'], levels: ['master', 'doctoral'] } }), known('embassy', 'bachelor', 'IN'))).toEqual({
      kind: 'left-out',
      reasons: [GENERIC_LEFT_OUT_REASON],
    })
  })
})

describe('planRoadmap (PRD §19.3)', () => {
  it('with no details, every item is a task and the limited ones need review', () => {
    const plan = planRoadmap(GKSU_2027_TEMPLATE, profile())
    expect(plan.leftOut).toEqual([])
    expect(plan.tasks.map((t) => t.item)).toEqual(GKSU_2027_CHECKLIST)
    const limited = GKSU_2027_CHECKLIST.filter((i) => i.appliesTo && Object.keys(i.appliesTo).length > 0)
    expect(plan.tasks.filter((t) => t.fields.needsReview).map((t) => t.item)).toEqual(limited)
    expect(limited.length).toBeGreaterThan(0)
  })

  it('makes each task from its item, with nothing personal set', () => {
    const plan = planRoadmap(GKSU_2027_TEMPLATE, profile({ track: 'embassy', intendedLevel: 'bachelor', citizenshipCountry: 'IN' }))
    const first = plan.tasks[0]
    expect(first.id).toBe(`gksu-2027--${GKSU_2027_CHECKLIST[0].id}`)
    expect(first.fields).toEqual({
      roadmapId: 'gksu-2027',
      templateItemId: GKSU_2027_CHECKLIST[0].id,
      templateHash: itemHash(GKSU_2027_CHECKLIST[0]),
      origin: 'template',
      title: GKSU_2027_CHECKLIST[0].title,
      description: null,
      stage: GKSU_2027_CHECKLIST[0].stage,
      requirement: GKSU_2027_CHECKLIST[0].requirement,
      needsReview: false,
      status: 'not-started',
      priority: null,
      startDate: null,
      dueDate: null,
      notApplicableReason: null,
      privateNote: null,
    })
    for (const t of plan.tasks) {
      expect(taskProblems(t.id, t.fields), t.id).toEqual([])
      expect(t.fields.needsReview, t.id).toBe(false)
    }
    expect(roadmapProblems(plan.roadmap.templateId, plan.roadmap)).toEqual([])
    expect(plan.roadmap).toEqual({
      templateId: 'gksu-2027',
      templateVersion: LAST_VERIFIED,
      programme: 'gks-u',
      applicationYear: 2027,
      degreeLevel: 'bachelor',
      track: 'embassy',
      countryCode: 'IN',
      status: 'active',
    })
  })

  it('leaves out what the details rule out, and says why', () => {
    const plan = planRoadmap(GKSU_2027_TEMPLATE, profile({ track: 'university', intendedLevel: 'associate', citizenshipCountry: 'NP' }))
    expect(plan.leftOut.length).toBeGreaterThan(0)
    expect(plan.tasks.length + plan.leftOut.length).toBe(GKSU_2027_CHECKLIST.length)
    const ids = new Set(plan.tasks.map((t) => t.item.id))
    for (const { item: i, reasons } of plan.leftOut) {
      expect(ids.has(i.id)).toBe(false)
      expect(reasons.length).toBeGreaterThan(0)
    }
    expect(plan.tasks.some((t) => t.item.id === 'sub-embassy-online')).toBe(false)
    expect(plan.tasks.some((t) => t.item.id === 'sub-university')).toBe(true)
    const byReason = leftOutByReason(plan.leftOut)
    expect(byReason.map((r) => r.reason).sort()).toEqual(['Bachelor’s applicants only', 'Embassy Track only', 'India only'])
    expect(byReason.reduce((n, r) => n + r.count, 0)).toBeGreaterThanOrEqual(plan.leftOut.length)
  })

  it('a partly filled profile: missing details give Needs review, known ones leave items out', () => {
    const plan = planRoadmap(GKSU_2027_TEMPLATE, profile({ track: 'embassy' }))
    expect(plan.leftOut.every((l) => l.reasons.includes('University Track only'))).toBe(true)
    const india = plan.tasks.find((t) => t.item.appliesTo?.countries && !t.item.appliesTo.tracks)
    expect(india?.fields.needsReview).toBe(true)
    expect(india?.reasons).toEqual(['India only'])
  })

  it('gives the same plan, and the same IDs, every time', () => {
    const p = profile({ track: 'embassy', citizenshipCountry: 'IN' })
    const a = planRoadmap(GKSU_2027_TEMPLATE, p)
    const b = planRoadmap(GKSU_2027_TEMPLATE, { ...p })
    expect(b).toEqual(a)
    expect(new Set(a.tasks.map((t) => t.id)).size).toBe(a.tasks.length)
  })

  it('counts left-out reasons in the order they first come up', () => {
    const leftOut = [
      { item: ITEMS[1], reasons: ['Embassy Track only'] },
      { item: ITEMS[3], reasons: ['India only', 'Embassy Track only'] },
    ]
    expect(leftOutByReason(leftOut)).toEqual([
      { reason: 'Embassy Track only', count: 2 },
      { reason: 'India only', count: 1 },
    ])
  })
})

describe('itemHash (D30)', () => {
  const base = item({
    id: 'h',
    appliesTo: { tracks: ['embassy'], countries: ['IN'] },
    dependencies: ['a', 'b'],
    documentId: 'form-1',
    eventId: 'u27-embassy-application',
    sourceIds: ['S1', 'S5'],
    condition: 'When asked.',
  })

  it('is 8 hexadecimal digits, the same on every run', () => {
    expect(itemHash(base)).toMatch(/^[0-9a-f]{8}$/)
    expect(itemHash(base)).toBe(itemHash({ ...base, appliesTo: { countries: ['IN'], tracks: ['embassy'] } }))
    // Pinned (checked against an FNV-1a written separately): a change here would show every stored task as changed.
    expect(itemHash(item({ id: 'pin' }))).toBe('dbccfff4')
  })

  it('changes when anything meaningful changes', () => {
    const changes: Partial<ChecklistItem>[] = [
      { title: 'Other' },
      { description: 'Other.' },
      { category: 'identity' },
      { stage: 'apply' },
      { requirement: 'conditional' },
      { condition: 'Other.' },
      { condition: undefined },
      { appliesTo: { tracks: ['university'], countries: ['IN'] } },
      { appliesTo: undefined },
      { dependencies: ['a'] },
      { documentId: 'form-2' },
      { eventId: undefined },
      { sourceIds: ['S1'] },
      { trust: 'platform-guidance' },
    ]
    const hashes = new Set(changes.map((c) => itemHash({ ...base, ...c })))
    expect(hashes.size).toBe(changes.length)
    expect(hashes.has(itemHash(base))).toBe(false)
  })

  it('ignores what means nothing: list order, empty lists, requirement references, the ID', () => {
    const h = itemHash(base)
    expect(itemHash({ ...base, sourceIds: ['S5', 'S1'], dependencies: ['b', 'a'] })).toBe(h)
    expect(itemHash({ ...base, requirementIds: ['U-E01'] })).toBe(h)
    expect(itemHash({ ...base, id: 'other' })).toBe(h)
    const plain = item({ id: 'p' })
    expect(itemHash({ ...plain, appliesTo: {} })).toBe(itemHash(plain))
    expect(itemHash({ ...plain, dependencies: [] })).toBe(itemHash(plain))
  })

  it('tells every item of the checklist apart', () => {
    const hashes = GKSU_2027_CHECKLIST.map(itemHash)
    expect(new Set(hashes).size).toBe(hashes.length)
  })
})

describe('stages (D28)', () => {
  it('names stages as the public roadmap does', () => {
    expect(Object.keys(STAGE_TITLES)).toEqual(ROADMAP.map((s) => s.id))
    expect(stageLabel('understand')).toBe(`1. ${ROADMAP[0].title}`)
    expect(stageLabel('eligibility')).toBe('2. Check your eligibility')
  })

  it('opens at the profile’s stage', () => {
    expect(entryStage(null)).toBeNull()
    expect(entryStage('preparing')).toBe('choose')
    expect(entryStage('in-korea')).toBe('arrival')
  })

  it('groups by stage in roadmap order and picks the group to open', () => {
    const tasks = [stored({ stage: 'apply' }), stored({ stage: 'eligibility', status: 'completed' }), stored({ stage: 'apply' })]
    const groups = groupByStage(tasks)
    expect(groups.map((g) => g.stage)).toEqual(['eligibility', 'apply'])
    expect(groups[1].tasks).toEqual([tasks[0], tasks[2]])
    expect(openingStage(groups, 'choose')).toBe('apply')
    expect(openingStage(groups, 'eligibility')).toBe('eligibility')
    // Past the last stage with tasks, or no stage: the first stage with an open task.
    expect(openingStage(groups, 'arrival')).toBe('apply')
    expect(openingStage(groups, null)).toBe('apply')
    expect(openingStage([], null)).toBeNull()
  })
})

describe('counts (never a score)', () => {
  it('counts tasks not archived; Not applicable is neither required nor completed', () => {
    const tasks = [
      fromItem(T, 'a', { status: 'completed' }),
      fromItem(T, 'emb', { needsReview: true }),
      fromItem(T, 'uni', { status: 'not-applicable' }),
      fromItem(T, 'india', { templateHash: '00000000' }),
      fromItem(T, 'b', { status: 'completed' }),
      stored({ status: 'completed' }),
      stored({ archivedAt: 5, needsReview: false, status: 'completed' }),
    ]
    expect(roadmapCounts(tasks, T)).toEqual({ total: 6, completed: 3, requiredTotal: 3, requiredCompleted: 1, needsReview: 2 })
    expect(wantsReview(tasks[3], T)).toBe(true)
    expect(wantsReview(tasks[0], T)).toBe(false)
    expect(roadmapCounts([], T)).toEqual({ total: 0, completed: 0, requiredTotal: 0, requiredCompleted: 0, needsReview: 0 })
  })
})

describe('order, filters and sorts (PRD §9.5)', () => {
  const own1 = stored({ id: 'custom-bbbbbbbbbbbb', stage: 'documents', createdAt: 10 })
  const own2 = stored({ id: 'custom-aaaaaaaaaaaa', stage: 'documents', createdAt: 20 })
  const gone = stored({ id: 'test-2027--gone', origin: 'template', roadmapId: T.id, templateItemId: 'gone', templateHash: '00000000', requirement: 'required', stage: 'eligibility', createdAt: 1 })
  const tasks = [own2, fromItem(T, 'b'), own1, fromItem(T, 'india'), fromItem(T, 'emb'), gone, fromItem(T, 'a')]

  it('roadmap order: stage, then checklist order, then the rest by when they were made', () => {
    expect(inRoadmapOrder(tasks, T).map((t) => t.id)).toEqual([
      'test-2027--a',
      'test-2027--gone',
      'test-2027--india',
      'test-2027--b',
      'custom-bbbbbbbbbbbb',
      'custom-aaaaaaaaaaaa',
      'test-2027--emb',
    ])
  })

  it('filters by stage, status, priority and due date', () => {
    const today = '2027-01-10'
    const list = [
      stored({ id: 'custom-000000000001', stage: 'apply', status: 'in-progress', priority: 'high', dueDate: '2027-01-09' }),
      stored({ id: 'custom-000000000002', stage: 'apply', status: 'completed', priority: 'low', dueDate: '2027-01-05' }),
      stored({ id: 'custom-000000000003', stage: 'documents', status: 'waiting', dueDate: '2027-02-09' }),
      stored({ id: 'custom-000000000004', stage: 'documents', status: 'not-started', dueDate: '2027-02-10' }),
      stored({ id: 'custom-000000000005', stage: 'documents', status: 'not-applicable' }),
    ]
    const ids = (f: Partial<typeof NO_FILTERS>) => filterTasks(list, { ...NO_FILTERS, ...f }, today).map((t) => t.id.slice(-1))
    expect(ids({})).toEqual(['1', '2', '3', '4', '5'])
    expect(ids({ stage: 'apply' })).toEqual(['1', '2'])
    expect(ids({ status: 'open' })).toEqual(['1', '3', '4'])
    expect(ids({ status: 'completed' })).toEqual(['2'])
    expect(ids({ priority: 'high' })).toEqual(['1'])
    expect(ids({ priority: 'none' })).toEqual(['3', '4', '5'])
    expect(ids({ due: 'overdue' })).toEqual(['1'])
    expect(ids({ due: 'next-30' })).toEqual(['3'])
    expect(ids({ due: 'no-date' })).toEqual(['5'])
    expect(ids({ stage: 'documents', status: 'open', due: 'next-30' })).toEqual(['3'])
    expect(isOverdue(list[1], today)).toBe(false)
  })

  it('sorts by due date or priority, ties in roadmap order', () => {
    const list = [
      stored({ id: 'custom-000000000001', stage: 'apply', priority: 'low', dueDate: '2027-03-01' }),
      stored({ id: 'custom-000000000002', stage: 'eligibility', priority: null, dueDate: null }),
      stored({ id: 'custom-000000000003', stage: 'documents', priority: 'high', dueDate: '2027-03-01' }),
      stored({ id: 'custom-000000000004', stage: 'documents', priority: 'medium', dueDate: '2027-01-01' }),
    ]
    const ids = (sort: 'roadmap' | 'due' | 'priority') => sortTasks(list, sort, T).map((t) => t.id.slice(-1))
    expect(ids('roadmap')).toEqual(['2', '3', '4', '1'])
    expect(ids('due')).toEqual(['4', '3', '1', '2'])
    expect(ids('priority')).toEqual(['3', '4', '1', '2'])
  })

  it('works out dates without the time of day', () => {
    expect(localToday(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05')
    expect(addDays('2027-01-31', 30)).toBe('2027-03-02')
    expect(addDays('2026-12-23', 30)).toBe('2027-01-22')
  })
})

describe('diffRoadmap (D30)', () => {
  const plan = (p: Partial<ProfileFields>) => planRoadmap(T, profile(p))
  const storedPlan = (p: Partial<ProfileFields>) => plan(p).tasks.map((t) => stored({ id: t.id, ...t.fields }))

  it('finds nothing right after the roadmap is made', () => {
    const p = profile({ track: 'embassy', citizenshipCountry: 'IN' })
    const made = plan(p)
    const diff = diffRoadmap(T, made.roadmap, storedPlan(p), p)
    expect(hasChanges(diff)).toBe(false)
  })

  it('offers checklist items that are new and apply, never ones the details rule out or archived ones', () => {
    const p = profile({ track: 'embassy' })
    const tasks = storedPlan(p).filter((t) => t.templateItemId !== 'b')
    const grown: RoadmapTemplate = { ...T, items: [...ITEMS, item({ id: 'c', stage: 'arrival' }), item({ id: 'uni2', appliesTo: { tracks: ['university'] } })] }
    const diff = diffRoadmap(grown, plan(p).roadmap, tasks, p)
    expect(diff.newItems.map((n) => n.id)).toEqual(['test-2027--b', 'test-2027--c'])
    expect(diff.newItems[1].fields).toEqual(taskFromItem(grown, grown.items[5], false))
    // An archived task keeps its item from being offered again.
    const archived = tasks.map((t) => (t.templateItemId === 'a' ? { ...t, archivedAt: 1 } : t))
    expect(diffRoadmap(T, plan(p).roadmap, archived, p).newItems.map((n) => n.id)).toEqual(['test-2027--b'])
  })

  it('offers a new item with Needs review when its deciding detail is missing', () => {
    const p = profile()
    const tasks = storedPlan(p).filter((t) => t.templateItemId !== 'india')
    const diff = diffRoadmap(T, plan(p).roadmap, tasks, p)
    expect(diff.newItems).toHaveLength(1)
    expect(diff.newItems[0].fields.needsReview).toBe(true)
    expect(diff.newItems[0].reasons).toEqual(['India only'])
  })

  it('flags tasks whose item changed, keeping everything personal', () => {
    const p = profile({ track: 'embassy', citizenshipCountry: 'IN' })
    const tasks = storedPlan(p).map((t) => (t.templateItemId === 'a' ? { ...t, status: 'completed' as const, privateNote: 'Mine' } : t))
    const edited: RoadmapTemplate = { ...T, items: ITEMS.map((i) => (i.id === 'a' ? { ...i, title: 'New title' } : i)) }
    const diff = diffRoadmap(edited, plan(p).roadmap, tasks, p)
    expect(diff.changed.map((c) => [c.task.id, c.item.title])).toEqual([['test-2027--a', 'New title']])
    expect(diff.changed[0].task.status).toBe('completed')
    expect(taskFlags(tasks[0], edited, plan(p).roadmap).changed?.title).toBe('New title')
  })

  it('flags tasks whose item was removed, unless archived', () => {
    const p = profile({ track: 'embassy', citizenshipCountry: 'IN' })
    const tasks = storedPlan(p)
    const shrunk: RoadmapTemplate = { ...T, items: ITEMS.filter((i) => i.id !== 'b') }
    expect(diffRoadmap(shrunk, plan(p).roadmap, tasks, p).removed.map((t) => t.id)).toEqual(['test-2027--b'])
    expect(taskFlags(tasks.find((t) => t.templateItemId === 'b')!, shrunk, null)).toMatchObject({ removed: true, changed: null })
    const archived = tasks.map((t) => (t.templateItemId === 'b' ? { ...t, archivedAt: 1 } : t))
    expect(diffRoadmap(shrunk, plan(p).roadmap, archived, p).removed).toEqual([])
  })

  it('flags open tasks that no longer apply to the roadmap’s details, and changes nothing', () => {
    const before = profile()
    const tasks = storedPlan(before).map((t) => (t.templateItemId === 'uni' ? t : t.templateItemId === 'emb' ? { ...t, status: 'completed' as const } : t))
    const roadmap = roadmapOf({ track: 'embassy', countryCode: 'AE' })
    const diff = diffRoadmap(T, roadmap, tasks, profile({ track: 'embassy', citizenshipCountry: 'AE' }))
    // In roadmap order: documents (stage 4) before apply (stage 6).
    expect(diff.noLongerApplies.map((n) => [n.task.id, n.reasons])).toEqual([
      ['test-2027--india', ['India only']],
      ['test-2027--uni', ['University Track only']],
    ])
    // Tasks marked Needs review that now apply.
    expect(diff.nowApplies.map((n) => n.task.id)).toEqual(['test-2027--emb'])
    // Done or Not applicable: not suggested again.
    const marked = tasks.map((t) => (t.templateItemId === 'uni' ? { ...t, status: 'not-applicable' as const } : t.templateItemId === 'india' ? { ...t, status: 'completed' as const } : t))
    expect(diffRoadmap(T, roadmap, marked, null).noLongerApplies).toEqual([])
  })

  it('says when the profile’s details differ from the roadmap’s, and only then', () => {
    const roadmap = roadmapOf({ track: null, degreeLevel: 'bachelor', countryCode: 'IN' })
    const diff = diffRoadmap(T, roadmap, [], profile({ track: 'university', intendedLevel: 'bachelor', citizenshipCountry: 'NP' }))
    expect(diff.detailChanges).toEqual([
      { field: 'track', from: null, to: 'university' },
      { field: 'countryCode', from: 'IN', to: 'NP' },
    ])
    expect(diff.otherPlan).toBeNull()
    expect(diffRoadmap(T, roadmap, [], profile({ intendedLevel: 'bachelor', citizenshipCountry: 'IN' })).detailChanges).toEqual([])
    expect(diffRoadmap(T, roadmap, [], null).detailChanges).toEqual([])
  })

  it('offers no update when the profile names another programme or year', () => {
    const roadmap = roadmapOf()
    const other = diffRoadmap(T, roadmap, [], profile({ programme: 'gks-g', intendedLevel: 'master', track: 'embassy' }))
    expect(other.otherPlan).toEqual({ programme: 'gks-g', year: 2027 })
    expect(other.detailChanges).toEqual([])
    expect(diffRoadmap(T, roadmap, [], profile({ intendedYear: 2028 })).otherPlan).toEqual({ programme: 'gks-u', year: 2028 })
    // Programme or year cleared: nothing to compare, nothing offered.
    const cleared = diffRoadmap(T, roadmap, [], profile({ intendedYear: null, track: 'embassy' }))
    expect(cleared.otherPlan).toBeNull()
    expect(cleared.detailChanges).toEqual([])
  })

  it('ignores own tasks and tasks of another roadmap', () => {
    const p = profile({ track: 'embassy', citizenshipCountry: 'IN' })
    const tasks = [...storedPlan(p), stored(), stored({ id: 'other-2027--a', origin: 'template', roadmapId: 'other-2027', templateItemId: 'a', templateHash: '00000000', requirement: 'required' })]
    expect(hasChanges(diffRoadmap(T, plan(p).roadmap, tasks, p))).toBe(false)
  })
})
