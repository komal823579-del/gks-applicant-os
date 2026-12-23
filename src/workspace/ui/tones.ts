import type { Priority, SavedStatus } from '../domain/saved'
import type { TaskRequirement, TaskStatus } from '../domain/tasks'

/** Colours of the workspace's chips and icon badges (ui/parts.tsx). Each chip also carries its text. */
export type ChipTone = 'slate' | 'brand' | 'sky' | 'amber' | 'emerald' | 'rose' | 'violet'

export const CHIP_CLASSES: Record<ChipTone, string> = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  brand: 'bg-brand-50 text-brand-800 ring-brand-200',
  sky: 'bg-sky-50 text-sky-800 ring-sky-200',
  amber: 'bg-amber-50 text-amber-900 ring-amber-200',
  emerald: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  rose: 'bg-rose-50 text-rose-800 ring-rose-200',
  violet: 'bg-violet-50 text-violet-800 ring-violet-200',
}

export const DOT_CLASSES: Record<ChipTone, string> = {
  slate: 'bg-slate-400',
  brand: 'bg-brand-600',
  sky: 'bg-sky-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-600',
  rose: 'bg-rose-500',
  violet: 'bg-violet-500',
}

export const TASK_STATUS_TONES: Record<TaskStatus, ChipTone> = {
  'not-started': 'slate',
  'in-progress': 'brand',
  waiting: 'amber',
  completed: 'emerald',
  'not-applicable': 'slate',
}

export const TASK_REQUIREMENT_TONES: Record<TaskRequirement, ChipTone> = {
  required: 'rose',
  conditional: 'amber',
  optional: 'sky',
  recommended: 'violet',
  'needs-verification': 'amber',
  personal: 'brand',
}

export const SAVED_STATUS_TONES: Record<SavedStatus, ChipTone> = {
  interested: 'sky',
  researching: 'brand',
  shortlisted: 'emerald',
  'not-pursuing': 'slate',
}

export const PRIORITY_TONES: Record<Priority, ChipTone> = { high: 'rose', medium: 'amber', low: 'slate' }
