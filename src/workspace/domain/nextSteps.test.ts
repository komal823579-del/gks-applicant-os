import { describe, expect, it } from 'vitest'
import { isAvailable } from '../../app/nav'
import { STAGES } from '../../content/stages'
import type { Profile as DeviceProfile } from '../../storage/schema'
import { deviceAnswerLine, nextSteps, PROFILE_LINK, type NextStep } from './nextSteps'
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
