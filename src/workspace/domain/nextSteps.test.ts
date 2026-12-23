import { describe, expect, it } from 'vitest'
import { isAvailable } from '../../app/nav'
import { STAGES } from '../../content/stages'
import type { Profile as DeviceProfile } from '../../storage/schema'
import { EMPTY_ROADMAP_SUMMARY, type RoadmapSummary } from '../data/useRoadmapSummary'
import { EMPTY_SAVED_SUMMARY, type SavedSummary } from '../data/useSavedSummary'
import { canHaveRoadmap, deviceAnswerLine, nextSteps, PROFILE_LINK, ROADMAP_PLAN, type NextStep } from './nextSteps'
import { emptyProfileFields, type ProfileFields } from './profile'

const device = (p: Partial<DeviceProfile> = {}): DeviceProfile => ({ stage: null, program: null, level: null, track: 'undecided', country: null, ...p })
const fields = (p: Partial<ProfileFields> = {}): ProfileFields => ({ ...emptyProfileFields(), ...p })
const FULL_PLAN = fields({ programme: 'gks-u', intendedYear: 2027, intendedLevel: 'bachelor', stage: 'preparing', track: 'embassy', citizenshipCountry: 'IN' })
const kinds = (steps: NextStep[]) => steps.map((s) => s.kind)
const find = <K extends NextStep['kind']>(steps: NextStep[], kind: K) => steps.find((s): s is Extract<NextStep, { kind: K }> => s.kind === kind)

describe('nextSteps', () => {
  it('gives a new, empty profile useful set-up items, not tasks', () => {
    const steps = nextSteps(emptyProfileFields(), device())
    expect(kinds(steps)).toEqual(['plan-details', 'tracks'])
    expect(steps[0]).toEqual({
      kind: 'plan-details',
      title: 'Add your GKS plan details',
      why: 'Your dashboard uses your programme, GKS year and stage to pick dates and guides.',
      links: [{ label: 'Open my profile', to: '/workspace/profile' }],
    })
    expect(steps[1]).toEqual({
      kind: 'tracks',
      title: 'Compare the two tracks',
      why: 'You haven’t chosen a track yet.',
      links: [{ label: 'Embassy vs University Track', to: '/tracks' }],
    })
  })

  it('asks for the plan details while programme, GKS year or stage is empty', () => {
    expect(kinds(nextSteps(fields({ programme: 'gks-u', intendedYear: 2027, track: 'embassy' }), device()))).toEqual(['plan-details'])
    expect(kinds(nextSteps(fields({ programme: 'gks-u', stage: 'exploring', track: 'embassy' }), device()))).toEqual(['plan-details', 'stage'])
    expect(kinds(nextSteps(fields({ intendedYear: 2027, stage: 'exploring', track: 'embassy' }), device()))).toEqual(['plan-details', 'stage'])
    expect(kinds(nextSteps(fields({ programme: 'gks-u', intendedYear: 2027, stage: 'exploring', track: 'embassy' }), device()))).toEqual(['stage'])
  })

  it('suggests the stage’s next steps from Start Here, saying why', () => {
    const steps = nextSteps(fields({ stage: 'documents' }), device())
    const stage = find(steps, 'stage')!
    expect(stage.title).toBe('Next for “Organizing documents”')
    expect(stage.why).toBe('Suggested because your stage is “Organizing documents”.')
    expect(stage.todo).toEqual(STAGES.find((s) => s.id === 'documents')!.next)
    expect(stage.links).toEqual([
      { label: 'Checklist: documents', to: '/checklist?stage=documents' },
      { label: 'Document Guide', to: '/documents' },
      { label: 'Apostille in India', to: '/documents#india' },
      { label: 'See Start here', to: '/start' },
    ])
  })

  it('has next steps and links to existing pages for every stage', () => {
    for (const s of STAGES) {
      const stage = find(nextSteps(fields({ stage: s.id }), device()), 'stage')!
      expect(stage.todo.length, s.id).toBeGreaterThan(0)
      expect(stage.links.length, s.id).toBeGreaterThan(1)
      for (const link of stage.links) expect(isAvailable(link.to), link.to).toBe(true)
    }
  })

  it('leaves out links to pages the app does not have', () => {
    const missing = new Set(['/roadmap', '/writing', '/tracks'])
    const available = (to: string) => !missing.has(to.split(/[?#]/)[0])
    const steps = nextSteps(fields({ stage: 'preparing' }), device(), available)
    expect(find(steps, 'stage')!.links.map((l) => l.to)).toEqual(['/checklist', '/universities', '/apply', '/start'])
    expect(find(steps, 'tracks')!.links).toEqual([])
    // The profile link belongs to the workspace itself.
    expect(find(steps, 'plan-details')!.links).toEqual([PROFILE_LINK])
    expect(find(nextSteps(fields(), device(), () => false), 'plan-details')!.links).toEqual([PROFILE_LINK])
  })

  it('suggests comparing the tracks only while none is chosen', () => {
    expect(kinds(nextSteps(fields({ track: 'university' }), device()))).not.toContain('tracks')
    expect(kinds(nextSteps(fields({ track: null }), device()))).toContain('tracks')
  })

  it('offers the Start Here answers saved on this device, first, when they can fill empty details', () => {
    const steps = nextSteps(emptyProfileFields(), device({ stage: 'waiting', program: 'gks-u', level: 'bachelor', track: 'embassy', country: 'IN' }))
    // The other items follow the profile as saved: they change once the answers are in it.
    expect(kinds(steps)).toEqual(['device-answers', 'plan-details', 'tracks'])
    const answers = find(steps, 'device-answers')!
    expect(answers.title).toBe('Use the answers saved on this device')
    expect(answers.why).toBe('You answered these in Start here on this device.')
    expect(answers.links).toEqual([])
    expect(answers.answers.map(deviceAnswerLine)).toEqual([
      'Your stage: Waiting for results',
      'Programme: Undergraduate (GKS-U)',
      'Degree level: Bachelor’s degree',
      'Track: Embassy Track',
      'Citizenship: India',
    ])
  })

  it('offers only the answers for empty details, and nothing when there are none', () => {
    const steps = nextSteps(fields({ stage: 'preparing', programme: 'gks-u' }), device({ stage: 'waiting', program: 'gks-u', track: 'university' }))
    expect(find(steps, 'device-answers')!.answers.map((a) => a.field)).toEqual(['track'])
    expect(kinds(nextSteps(emptyProfileFields(), device({ track: 'undecided', country: 'other' })))).not.toContain('device-answers')
    expect(kinds(nextSteps(FULL_PLAN, device({ stage: 'waiting', program: 'gks-g', level: 'master', track: 'university', country: 'IN' })))).not.toContain(
      'device-answers',
    )
  })

  it('has only the stage’s steps for a full plan', () => {
    const steps = nextSteps(FULL_PLAN, device())
    expect(kinds(steps)).toEqual(['stage'])
    expect(steps[0].title).toBe('Next for “Preparing an application”')
  })
})

describe('nextSteps: the roadmap and saved universities (Stage 3)', () => {
  const roadmap = (p: Partial<RoadmapSummary> = {}): RoadmapSummary => ({
    ...EMPTY_ROADMAP_SUMMARY,
    roadmap: { templateId: 'gksu-2027', title: '2027 GKS-U Master Checklist' },
    total: 40,
    completed: 12,
    requiredTotal: 30,
    requiredCompleted: 9,
    currentStage: 'documents',
    ...p,
  })
  const saved = (p: Partial<SavedSummary> = {}): SavedSummary => ({ ...EMPTY_SAVED_SUMMARY, ...p })
  const PLAN_2027 = fields({ programme: 'gks-u', intendedYear: 2027, stage: 'preparing', track: 'embassy' })
  const all = () => true

  it('adds nothing while the records are unknown (still being read, or not readable)', () => {
    expect(kinds(nextSteps(PLAN_2027, device(), all))).toEqual(['stage'])
    expect(kinds(nextSteps(PLAN_2027, device(), all, { roadmap: null, saved: null }))).toEqual(['stage'])
  })

  it('suggests creating a roadmap only for the plan the app has a template for (2027 GKS-U)', () => {
    const steps = nextSteps(PLAN_2027, device(), all, { roadmap: EMPTY_ROADMAP_SUMMARY })
    expect(kinds(steps)).toEqual(['create-roadmap', 'stage'])
    expect(steps[0]).toEqual({
      kind: 'create-roadmap',
      title: 'Create your roadmap',
      why: 'You plan to apply for 2027 GKS-U and haven’t made a roadmap yet.',
      links: [{ label: 'Open my roadmap', to: '/workspace/roadmap' }],
    })
    for (const other of [
      fields({ ...PLAN_2027, intendedYear: 2028 }),
      fields({ ...PLAN_2027, programme: 'gks-g', intendedLevel: 'master' }),
      fields({ ...PLAN_2027, programme: null }),
      fields({ ...PLAN_2027, intendedYear: null }),
    ])
      expect(kinds(nextSteps(other, device(), all, { roadmap: EMPTY_ROADMAP_SUMMARY }))).not.toContain('create-roadmap')
    expect(ROADMAP_PLAN).toEqual({ programme: 'gks-u', year: 2027 })
    expect(canHaveRoadmap(PLAN_2027)).toBe(true)
    expect(canHaveRoadmap(fields({ programme: 'gks-u', intendedYear: 2026 }))).toBe(false)
  })

  it('shows the open task due soonest, with the date the person set, and a link to it', () => {
    const summary = roadmap({
      dueSoon: [
        { id: 'gksu-2027--passport', title: 'Get your passport', dueDate: '2026-12-28', status: 'in-progress' },
        { id: 'custom-abcdefghijkl', title: 'Ask for a recommendation', dueDate: '2027-01-05', status: 'not-started' },
      ],
    })
    const steps = nextSteps(PLAN_2027, device(), all, { roadmap: summary })
    expect(kinds(steps)).toEqual(['task-due', 'stage'])
    expect(steps[0]).toEqual({
      kind: 'task-due',
      title: 'Get your passport',
      why: 'Your due date: 28 December 2026.',
      links: [{ label: 'Open task', to: '/workspace/tasks/gksu-2027--passport' }],
      taskId: 'gksu-2027--passport',
      dueDate: '2026-12-28',
      status: 'in-progress',
    })
  })

  it('without due dates, says where to carry on: the first stage with open tasks', () => {
    const steps = nextSteps(PLAN_2027, device(), all, { roadmap: roadmap() })
    expect(steps[0]).toEqual({
      kind: 'continue-roadmap',
      title: 'Continue your roadmap',
      why: 'Your first stage with open tasks: “Collect, translate and authenticate documents”.',
      links: [{ label: 'Open my roadmap', to: '/workspace/roadmap' }],
    })
    // Everything done: no roadmap item at all.
    expect(kinds(nextSteps(PLAN_2027, device(), all, { roadmap: roadmap({ currentStage: null, completed: 40 }) }))).toEqual(['stage'])
  })

  it('keeps a roadmap made earlier even when the plan changed since', () => {
    const steps = nextSteps(fields({ ...PLAN_2027, intendedYear: 2028 }), device(), all, { roadmap: roadmap() })
    expect(kinds(steps)).toContain('continue-roadmap')
  })

  it('suggests saving universities while nothing is saved, except for GKS-G or without the explorer', () => {
    const steps = nextSteps(PLAN_2027, device(), all, { saved: saved() })
    expect(find(steps, 'save-universities')).toEqual({
      kind: 'save-universities',
      title: 'Save universities you’re considering',
      why: 'You haven’t saved any universities or departments yet.',
      links: [{ label: 'University Explorer', to: '/universities' }],
    })
    expect(kinds(nextSteps(emptyProfileFields(), device(), all, { saved: saved() }))).toContain('save-universities')
    expect(kinds(nextSteps(PLAN_2027, device(), all, { saved: saved({ departments: 1 }) }))).not.toContain('save-universities')
    expect(kinds(nextSteps(PLAN_2027, device(), all, { saved: saved({ universities: 1 }) }))).not.toContain('save-universities')
    expect(kinds(nextSteps(fields({ programme: 'gks-g' }), device(), all, { saved: saved() }))).not.toContain('save-universities')
    expect(kinds(nextSteps(PLAN_2027, device(), (to) => to !== '/universities', { saved: saved() }))).not.toContain('save-universities')
  })

  it('suggests comparing from two shortlisted entries on', () => {
    expect(kinds(nextSteps(PLAN_2027, device(), all, { saved: saved({ universities: 3, shortlisted: 1 }) }))).not.toContain('compare-shortlist')
    const steps = nextSteps(PLAN_2027, device(), all, { saved: saved({ universities: 3, departments: 1, shortlisted: 2 }) })
    expect(find(steps, 'compare-shortlist')).toEqual({
      kind: 'compare-shortlist',
      title: 'Compare your shortlist',
      why: 'You’ve marked 2 as Shortlisted.',
      links: [{ label: 'Open my universities', to: '/workspace/universities' }],
    })
  })

  it('puts the items in a fixed order', () => {
    const steps = nextSteps(
      fields({ programme: 'gks-u', intendedYear: 2027 }),
      device({ stage: 'preparing' }),
      all,
      { roadmap: EMPTY_ROADMAP_SUMMARY, saved: saved() },
    )
    expect(kinds(steps)).toEqual(['device-answers', 'plan-details', 'create-roadmap', 'save-universities', 'tracks'])
    const full = nextSteps(PLAN_2027, device(), all, { roadmap: roadmap(), saved: saved({ universities: 2, shortlisted: 2 }) })
    expect(kinds(full)).toEqual(['continue-roadmap', 'stage', 'compare-shortlist'])
  })
})
