import { DOCUMENTS } from '../content/documents'
import type { DocumentItem, JourneyStage, JourneyTask, ProgramId, TrackId } from '../content/types'

export type DocStatus = 'todo' | 'in-progress' | 'done' | 'na'

export const DOC_STATUS_ORDER: DocStatus[] = ['todo', 'in-progress', 'done', 'na']

export const DOC_STATUS_LABELS: Record<DocStatus, string> = {
  todo: 'To do',
  'in-progress': 'In progress',
  done: 'Ready',
  na: 'Not needed',
}

export function nextDocStatus(current: DocStatus, requirement: DocumentItem['requirement']): DocStatus {
  // Required documents can never be marked "not needed".
  const cycle = requirement === 'required' ? DOC_STATUS_ORDER.filter((s) => s !== 'na') : DOC_STATUS_ORDER
  const i = cycle.indexOf(current)
  return cycle[(i + 1) % cycle.length]
}

export function documentsFor(program: ProgramId, levelId: string | null, track: TrackId | 'undecided'): DocumentItem[] {
  return DOCUMENTS[program].filter((doc) => {
    const levels = doc.appliesTo?.levels
    const tracks = doc.appliesTo?.tracks
    if (levels && levels.length && (!levelId || !levels.includes(levelId))) return false
    if (tracks && tracks.length && track !== 'undecided' && !tracks.includes(track)) return false
    return true
  })
}

export interface DocProgress {
  requiredTotal: number
  requiredDone: number
  inProgress: number
}

export function documentProgress(docs: DocumentItem[], statuses: Record<string, DocStatus>): DocProgress {
  const required = docs.filter((d) => d.requirement === 'required')
  return {
    requiredTotal: required.length,
    requiredDone: required.filter((d) => statuses[d.id] === 'done').length,
    inProgress: docs.filter((d) => statuses[d.id] === 'in-progress').length,
  }
}

export function tasksFor(stage: JourneyStage, program: ProgramId | null): JourneyTask[] {
  return stage.tasks.filter((t) => !t.programs || !program || t.programs.includes(program))
}

export interface StageProgress {
  done: number
  total: number
}

export function stageProgress(stage: JourneyStage, program: ProgramId | null, doneTasks: Record<string, true>): StageProgress {
  const tasks = tasksFor(stage, program)
  return { done: tasks.filter((t) => doneTasks[t.id]).length, total: tasks.length }
}

export function journeyProgress(stages: JourneyStage[], program: ProgramId | null, doneTasks: Record<string, true>): StageProgress {
  return stages.reduce<StageProgress>(
    (acc, s) => {
      const p = stageProgress(s, program, doneTasks)
      return { done: acc.done + p.done, total: acc.total + p.total }
    },
    { done: 0, total: 0 },
  )
}

/** The first stage that still has open tasks — where the applicant should focus. */
export function currentStage(stages: JourneyStage[], program: ProgramId | null, doneTasks: Record<string, true>): JourneyStage {
  const sorted = [...stages].sort((a, b) => a.order - b.order)
  return sorted.find((s) => {
    const p = stageProgress(s, program, doneTasks)
    return p.done < p.total
  }) ?? sorted[sorted.length - 1]
}

export function percent(done: number, total: number): number {
  return total === 0 ? 0 : Math.round((done / total) * 100)
}
