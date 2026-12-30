import type { IconName } from '../../../components/Icon'
import { OFFICIAL_DEADLINE_PREFIX } from '../../domain/deadlines'
import type { ReminderSeverity } from '../../domain/reminderPlan'
import type { EntityType, ReminderType } from '../../domain/reminders'
import type { ChipTone } from '../../ui/tones'

/** How reminders are drawn and named, on the Reminders page and the Overview (docs/phase-2/stage-4-plan.md D55). */

export const REMINDER_ICONS: Record<ReminderType, IconName> = {
  'task-due': 'listChecks',
  'task-overdue': 'listChecks',
  'deadline-due': 'calendar',
  'deadline-overdue': 'calendar',
  'document-expiring': 'doc',
  'document-expired': 'doc',
  'official-date-changed': 'refresh',
}

/** Overdue and expired are rose, coming up amber, an official change violet. The words always say which. */
export const SEVERITY_TONES: Record<ReminderSeverity, ChipTone> = { overdue: 'rose', soon: 'amber', changed: 'violet' }

export const SEVERITY_TEXT: Record<ReminderSeverity, string> = { overdue: 'text-rose-700', soon: 'text-slate-700', changed: 'text-violet-800' }

/** What a reminder is about: Task, Deadline, Document, or Official for an official deadline (D45: always labelled). */
export function reminderKind(entityType: EntityType, entityId: string): 'Task' | 'Deadline' | 'Document' | 'Official' {
  if (entityType === 'task') return 'Task'
  if (entityType === 'document') return 'Document'
  return entityId.startsWith(OFFICIAL_DEADLINE_PREFIX) ? 'Official' : 'Deadline'
}

export const KIND_TONES = { Task: 'violet', Deadline: 'sky', Document: 'emerald', Official: 'brand' } as const
