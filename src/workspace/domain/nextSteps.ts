import { isAvailable } from '../../app/nav'
import { ROADMAP } from '../../content/roadmap'
import { getStage } from '../../content/stages'
import { formatDay } from '../../domain/dates'
import type { Profile as DeviceProfile } from '../../storage/schema'
import type { RoadmapSummary } from '../data/useRoadmapSummary'
import type { SavedSummary } from '../data/useSavedSummary'
import type { ProfileFields } from './profile'
import { deviceAnswersToCopy, FIELD_LABELS, type DeviceAnswer } from './profileView'
import type { TaskStatus } from './tasks'

/**
 * "What to do next" on the dashboard (docs/phase-2/stage-2-plan.md §6.2, stage-3-plan.md §7, PRD §7). Every item comes
 * from the profile, the Start Here answers saved on this device, the person's roadmap and saved universities, or the
 * Phase 1 guides; each says why it is suggested and where to go. There are no made-up tasks: an item shows only while
 * its reason holds.
 */

export interface StepLink {
  label: string
  /** App route. */
  to: string
}

interface StepBase {
  title: string
  /** One line: why the item is suggested. */
  why: string
  links: StepLink[]
}

export type NextStep =
  /** Start Here answers saved on this device that can fill empty profile details, with one tap (D18). */
  | (StepBase & { kind: 'device-answers'; answers: DeviceAnswer[] })
  /** Programme, GKS year or stage is empty: the dashboard needs them for dates and guides. */
  | (StepBase & { kind: 'plan-details' })
  /** A 2027 GKS-U plan without a roadmap yet: the one template the app has (D25). */
  | (StepBase & { kind: 'create-roadmap' })
  /** The open task with the soonest due date the person set. */
  | (StepBase & { kind: 'task-due'; taskId: string; dueDate: string; status: TaskStatus })
  /** A roadmap with open tasks but no due dates: carry on at the first stage that still has open tasks. */
  | (StepBase & { kind: 'continue-roadmap' })
  /** The Start Here next steps for the profile's stage: our guidance, not an official rule. */
  | (StepBase & { kind: 'stage'; todo: string[] })
  /** Nothing saved yet from the University Explorer. */
  | (StepBase & { kind: 'save-universities' })
  /** Two or more saved entries marked Shortlisted. */
  | (StepBase & { kind: 'compare-shortlist' })
  /** No track chosen yet. */
  | (StepBase & { kind: 'tracks' })

/**
 * What the dashboard has read from the person's records. Leave a summary out (or null) while it is still being read
 * or could not be read: the items that depend on it then don't show, rather than showing something untrue.
 */
export interface StepRecords {
  roadmap?: RoadmapSummary | null
  saved?: SavedSummary | null
}

export const PROFILE_LINK: StepLink = { label: 'Open my profile', to: '/workspace/profile' }
export const ROADMAP_LINK: StepLink = { label: 'Open my roadmap', to: '/workspace/roadmap' }
export const MY_UNIVERSITIES_LINK: StepLink = { label: 'Open my universities', to: '/workspace/universities' }

/**
 * The plan a roadmap can be made for (docs/phase-2/stage-3-plan.md D25): the app's only template is the 2027 GKS-U
 * Master Checklist.
 */
export const ROADMAP_PLAN = { programme: 'gks-u', year: 2027 } as const

/** True when the profile's plan is one the app has a roadmap template for. */
export function canHaveRoadmap(fields: Pick<ProfileFields, 'programme' | 'intendedYear'>): boolean {
  return fields.programme === ROADMAP_PLAN.programme && fields.intendedYear === ROADMAP_PLAN.year
}

/** A device answer as the dashboard lists it, e.g. "Programme: Undergraduate (GKS-U)". */
export function deviceAnswerLine(answer: DeviceAnswer): string {
  return `${FIELD_LABELS[answer.field]}: ${answer.label}`
}

/** The roadmap item, if any: make one, the soonest due task, or where to carry on. */
function roadmapStep(fields: ProfileFields, summary: RoadmapSummary): NextStep | null {
  if (summary.roadmap === null)
    return canHaveRoadmap(fields)
      ? {
          kind: 'create-roadmap',
          title: 'Create your roadmap',
          why: 'You plan to apply for 2027 GKS-U and haven’t made a roadmap yet.',
          links: [ROADMAP_LINK],
        }
      : null
  const due = summary.dueSoon[0]
  if (due)
    return {
      kind: 'task-due',
      title: due.title,
      why: `Your due date: ${formatDay(due.dueDate, 'en-GB')}.`,
      links: [{ label: 'Open task', to: `/workspace/tasks/${due.id}` }],
      taskId: due.id,
      dueDate: due.dueDate,
      status: due.status,
    }
  if (summary.currentStage !== null) {
    const stage = ROADMAP.find((s) => s.id === summary.currentStage)
    return {
      kind: 'continue-roadmap',
      title: 'Continue your roadmap',
      why: stage ? `Your first stage with open tasks: “${stage.title}”.` : 'You have open tasks in your roadmap.',
      links: [ROADMAP_LINK],
    }
  }
  return null
}

/**
 * The items, in the order the dashboard shows them. Links to guides the app does not have are left out
 * (`available` is the app's own check, replaceable in tests); links to workspace pages are part of the workspace itself.
 */
export function nextSteps(fields: ProfileFields, device: DeviceProfile, available: (to: string) => boolean = isAvailable, records: StepRecords = {}): NextStep[] {
  const steps: NextStep[] = []

  const answers = deviceAnswersToCopy(device, fields)
  if (answers.length > 0)
    steps.push({
      kind: 'device-answers',
      title: 'Use the answers saved on this device',
      why: 'You answered these in Start here on this device.',
      links: [],
      answers,
    })

  if (fields.programme === null || fields.intendedYear === null || fields.stage === null)
    steps.push({
      kind: 'plan-details',
      title: 'Add your GKS plan details',
      why: 'Your dashboard uses your programme, GKS year and stage to pick dates and guides.',
      links: [PROFILE_LINK],
    })

  const roadmap = records.roadmap ? roadmapStep(fields, records.roadmap) : null
  if (roadmap) steps.push(roadmap)

  if (fields.stage !== null) {
    const stage = getStage(fields.stage)
    steps.push({
      kind: 'stage',
      title: `Next for “${stage.title}”`,
      why: `Suggested because your stage is “${stage.title}”.`,
      todo: stage.next,
      links: [...stage.links, { label: 'See Start here', to: '/start' }].filter((l) => available(l.to)),
    })
  }

  const saved = records.saved
  // The University Explorer holds the 2027 GKS-U University Information: not a list for GKS-G applicants.
  if (saved && saved.universities + saved.departments === 0 && fields.programme !== 'gks-g' && available('/universities'))
    steps.push({
      kind: 'save-universities',
      title: 'Save universities you’re considering',
      why: 'You haven’t saved any universities or departments yet.',
      links: [{ label: 'University Explorer', to: '/universities' }],
    })

  if (saved && saved.shortlisted >= 2)
    steps.push({
      kind: 'compare-shortlist',
      title: 'Compare your shortlist',
      why: `You’ve marked ${saved.shortlisted} as Shortlisted.`,
      links: [MY_UNIVERSITIES_LINK],
    })

  if (fields.track === null)
    steps.push({
      kind: 'tracks',
      title: 'Compare the two tracks',
      why: 'You haven’t chosen a track yet.',
      links: [{ label: 'Embassy vs University Track', to: '/tracks' }].filter((l) => available(l.to)),
    })

  return steps
}
