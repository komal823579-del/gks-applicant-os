import { formatDay } from '../../../domain/dates'
import { countryName } from '../../domain/countries'
import { LEVEL_LABELS, TRACK_LABELS } from '../../domain/profileView'
import { STAGE_TITLES, type RoadmapDetails } from '../../domain/roadmapTemplate'
import { TASK_STAGES, type TaskStage } from '../../domain/tasks'

/** How My roadmap and the task page write dates, stages and planning details. */

export const LINK_CLASS = 'font-medium text-brand-700 underline underline-offset-2'

/** "5 January 2027". */
export function dayLabel(date: string): string {
  return formatDay(date, 'en-GB')
}

/** "Stage 2: Check your eligibility". */
export function stageText(stage: TaskStage): string {
  return `Stage ${TASK_STAGES.indexOf(stage) + 1}: ${STAGE_TITLES[stage]}`
}

export const DETAIL_LABELS: Record<keyof RoadmapDetails, string> = { degreeLevel: 'Degree level', track: 'Track', countryCode: 'Citizenship' }

/** A roadmap detail in words, or "Not chosen". */
export function detailValue(field: keyof RoadmapDetails, value: string | null): string {
  if (value === null) return 'Not chosen'
  if (field === 'degreeLevel') return LEVEL_LABELS[value as keyof typeof LEVEL_LABELS] ?? value
  if (field === 'track') return TRACK_LABELS[value as keyof typeof TRACK_LABELS] ?? value
  return countryName(value)
}

