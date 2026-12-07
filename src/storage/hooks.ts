import { useCallback, useSyncExternalStore } from 'react'
import type { ProgramId } from '../content/model'
import {
  MAX_DRAFT_CHARS,
  MAX_LABEL_CHARS,
  MAX_NOTE_CHARS,
  levelFitsProgram,
  validAmount,
  type AppData,
  type Currency,
  type ExpenseLine,
  type ExpensePlan,
  type InterviewNotes,
  type Profile,
  type ProgressStatus,
} from './schema'
import { getStore } from './store'

export function useAppData(): AppData {
  const store = getStore()
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
}

export function useProfile(): [Profile, (patch: Partial<Profile>) => void] {
  const data = useAppData()
  const setProfile = useCallback((patch: Partial<Profile>) => {
    getStore().update((d) => {
      const profile = { ...d.profile, ...patch }
      // A degree level belongs to one programme: drop it when the programme changes.
      if (!levelFitsProgram(profile.level, profile.program)) profile.level = null
      return { ...d, profile }
    })
  }, [])
  return [data.profile, setProfile]
}

type StatusKey = 'checklist' | 'documents'

/** Progress statuses of checklist items or documents, with a setter. */
export function useStatuses(key: StatusKey): [Record<string, ProgressStatus>, (id: string, status: ProgressStatus) => void] {
  const data = useAppData()
  const setStatus = useCallback(
    (id: string, status: ProgressStatus) => {
      getStore().update((d) => {
        const next = { ...d[key] }
        if (status === 'todo') delete next[id]
        else next[id] = status
        return { ...d, [key]: next }
      })
    },
    [key],
  )
  return [data[key], setStatus]
}

export function useRoadmap(): [Record<string, true>, (id: string, done: boolean) => void] {
  const data = useAppData()
  const setDone = useCallback((id: string, done: boolean) => {
    getStore().update((d) => {
      const roadmap = { ...d.roadmap }
      if (done) roadmap[id] = true
      else delete roadmap[id]
      return { ...d, roadmap }
    })
  }, [])
  return [data.roadmap, setDone]
}

/** Writing workspace drafts by section id. An empty text removes the draft. */
export function useWriting(): [Record<string, string>, (id: string, text: string) => void] {
  const data = useAppData()
  const setDraft = useCallback((id: string, text: string) => {
    getStore().update((d) => {
      const writing = { ...d.writing }
      if (text.trim() === '') delete writing[id]
      else writing[id] = text.slice(0, MAX_DRAFT_CHARS)
      return { ...d, writing }
    })
  }, [])
  return [data.writing, setDraft]
}

export interface InterviewActions {
  setNote: (id: string, text: string) => void
  setPractised: (id: string, done: boolean) => void
}

/** Interview practice notes and "practised" marks, by question id. */
export function useInterview(): [InterviewNotes, InterviewActions] {
  const data = useAppData()
  const setNote = useCallback((id: string, text: string) => {
    getStore().update((d) => {
      const notes = { ...d.interview.notes }
      if (text.trim() === '') delete notes[id]
      else notes[id] = text.slice(0, MAX_NOTE_CHARS)
      return { ...d, interview: { ...d.interview, notes } }
    })
  }, [])
  const setPractised = useCallback((id: string, done: boolean) => {
    getStore().update((d) => {
      const practised = { ...d.interview.practised }
      if (done) practised[id] = true
      else delete practised[id]
      return { ...d, interview: { ...d.interview, practised } }
    })
  }, [])
  return [data.interview, { setNote, setPractised }]
}

export interface ExpenseActions {
  setCurrency: (currency: Currency) => void
  /** Saves a line; null removes it. Amounts outside 0 to MAX_AMOUNT are stored as "not entered". */
  setLine: (id: string, line: ExpenseLine | null) => void
}

/** The user's expense plan: currency and budget lines. */
export function useExpenses(): [ExpensePlan, ExpenseActions] {
  const data = useAppData()
  const setCurrency = useCallback((currency: Currency) => {
    getStore().update((d) => ({ ...d, expenses: { ...d.expenses, currency } }))
  }, [])
  const setLine = useCallback((id: string, line: ExpenseLine | null) => {
    getStore().update((d) => {
      const lines = { ...d.expenses.lines }
      if (line === null) delete lines[id]
      else {
        const clean: ExpenseLine = { amount: validAmount(line.amount) }
        if (line.label !== undefined && line.label.trim() !== '') clean.label = line.label.trim().slice(0, MAX_LABEL_CHARS)
        if (line.skip) clean.skip = true
        lines[id] = clean
      }
      return { ...d, expenses: { ...d.expenses, lines } }
    })
  }, [])
  return [data.expenses, { setCurrency, setLine }]
}

export function setUi(patch: Partial<AppData['ui']>): void {
  getStore().update((d) => ({ ...d, ui: { ...d.ui, ...patch } }))
}

/** The programme a page should show: the user's choice, or GKS-U before one is made. */
export function useActiveProgram(): ProgramId {
  return useAppData().profile.program ?? 'gks-u'
}
