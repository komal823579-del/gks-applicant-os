import { TASK_STAGES, taskProblems, type TaskFields, type TaskProblem, type TaskStage, type TaskStatus } from '../../domain/tasks'
import type { Priority } from '../../domain/saved'

/**
 * What the task forms hold (always text, '' for "nothing") and how that becomes a task's fields. Typed text is
 * trimmed; an empty box means "not given". A reason is kept only with "Not applicable". Template tasks keep the
 * checklist's title and stage; only own tasks have a title, description and stage of the person's own.
 */

export const TASK_FORM_FIELDS = ['title', 'description', 'stage', 'status', 'notApplicableReason', 'priority', 'startDate', 'dueDate', 'privateNote'] as const
export type TaskFormField = (typeof TASK_FORM_FIELDS)[number]
export type TaskFormValues = Record<TaskFormField, string>

/** Checks an own task before it has an ID: any valid own-task ID will do. */
export const CHECK_ID = 'custom-000000000000'

export function toTaskForm(f: TaskFields): TaskFormValues {
  return {
    title: f.title,
    description: f.description ?? '',
    stage: f.stage,
    status: f.status,
    notApplicableReason: f.notApplicableReason ?? '',
    priority: f.priority ?? '',
    startDate: f.startDate ?? '',
    dueDate: f.dueDate ?? '',
    privateNote: f.privateNote ?? '',
  }
}

const text = (value: string): string | null => (value.trim() === '' ? null : value.trim())

/** The task's fields with the form's values; what the form doesn't hold stays as `base`. */
export function fromTaskForm(base: TaskFields, v: TaskFormValues): TaskFields {
  const status = v.status as TaskStatus
  const own = base.origin === 'custom'
  return {
    ...base,
    title: own ? v.title.trim() : base.title,
    description: own ? text(v.description) : base.description,
    stage: own ? (v.stage as TaskStage) : base.stage,
    status,
    notApplicableReason: status === 'not-applicable' ? text(v.notApplicableReason) : null,
    priority: v.priority === '' ? null : (v.priority as Priority),
    startDate: v.startDate === '' ? null : v.startDate,
    dueDate: v.dueDate === '' ? null : v.dueDate,
    privateNote: text(v.privateNote),
  }
}

/** Whether the form holds something other than the task as saved (after trimming). */
export function taskFormChanged(base: TaskFields, v: TaskFormValues): boolean {
  const next = fromTaskForm(base, v)
  return TASK_FORM_FIELDS.some((key) => next[key] !== base[key])
}

/** The problems in the form, in the order it shows its fields; an empty title is asked for in plain words. */
export function taskFormProblems(id: string, fields: TaskFields): TaskProblem[] {
  return taskProblems(id, fields)
    .filter((p) => (TASK_FORM_FIELDS as readonly string[]).includes(p.field))
    .map((p) => (p.field === 'title' && fields.title === '' ? { field: 'title' as const, message: 'Give your task a title.' } : p))
    .sort((a, b) => TASK_FORM_FIELDS.indexOf(a.field as TaskFormField) - TASK_FORM_FIELDS.indexOf(b.field as TaskFormField))
}

/** A new own task: personal, not started unless chosen otherwise. */
export function ownTaskFields(v: Pick<TaskFormValues, 'title' | 'description' | 'stage' | 'priority' | 'dueDate'>): TaskFields {
  return fromTaskForm(
    {
      roadmapId: null,
      templateItemId: null,
      templateHash: null,
      origin: 'custom',
      title: '',
      description: null,
      stage: TASK_STAGES.includes(v.stage as TaskStage) ? (v.stage as TaskStage) : 'understand',
      requirement: 'personal',
      needsReview: false,
      status: 'not-started',
      priority: null,
      startDate: null,
      dueDate: null,
      notApplicableReason: null,
      privateNote: null,
    },
    { ...v, status: 'not-started', notApplicableReason: '', startDate: '', privateNote: '' },
  )
}
