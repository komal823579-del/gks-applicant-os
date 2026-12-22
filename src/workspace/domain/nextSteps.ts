import { isAvailable } from '../../app/nav'
import { getStage } from '../../content/stages'
import type { Profile as DeviceProfile } from '../../storage/schema'
import type { ProfileFields } from './profile'
import { deviceAnswersToCopy, FIELD_LABELS, type DeviceAnswer } from './profileView'

/**
 * "What to do next" on the dashboard (docs/phase-2/stage-2-plan.md §6.2, PRD §7). Every item comes from the profile,
 * the Start Here answers saved on this device, or the Phase 1 guides; each says why it is suggested and where to go.
 * There are no made-up tasks: an item shows only while its reason holds.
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
  /** The Start Here next steps for the profile's stage: our guidance, not an official rule. */
  | (StepBase & { kind: 'stage'; todo: string[] })
  /** No track chosen yet. */
  | (StepBase & { kind: 'tracks' })

export const PROFILE_LINK: StepLink = { label: 'Open my profile', to: '/workspace/profile' }

/** A device answer as the dashboard lists it, e.g. "Programme: Undergraduate (GKS-U)". */
export function deviceAnswerLine(answer: DeviceAnswer): string {
  return `${FIELD_LABELS[answer.field]}: ${answer.label}`
}

/**
 * The items, in the order the dashboard shows them. Links to guides the app does not have are left out
 * (`available` is the app's own check, replaceable in tests); the profile link is part of the workspace itself.
 */
export function nextSteps(fields: ProfileFields, device: DeviceProfile, available: (to: string) => boolean = isAvailable): NextStep[] {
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

  if (fields.track === null)
    steps.push({
      kind: 'tracks',
      title: 'Compare the two tracks',
      why: 'You haven’t chosen a track yet.',
      links: [{ label: 'Embassy vs University Track', to: '/tracks' }].filter((l) => available(l.to)),
    })

  return steps
}
