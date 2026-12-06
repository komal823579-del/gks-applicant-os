import { useCallback, useSyncExternalStore } from 'react'
import type { ProgramId, TrackId } from '../legacy/content/types'
import type { DocStatus } from '../legacy/domain/progress'
import type { AppData, Profile } from './schema'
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
      // Changing program invalidates the degree level, which differs per program.
      if (patch.program && patch.program !== d.profile.program && patch.levelId === undefined) profile.levelId = null
      return { ...d, profile }
    })
  }, [])
  return [data.profile, setProfile]
}

export function useTasks(): [Record<string, true>, (id: string, done: boolean) => void] {
  const data = useAppData()
  const setTask = useCallback((id: string, done: boolean) => {
    getStore().update((d) => {
      const tasks = { ...d.tasks }
      if (done) tasks[id] = true
      else delete tasks[id]
      return { ...d, tasks }
    })
  }, [])
  return [data.tasks, setTask]
}

export function useDocuments(): [Record<string, DocStatus>, (id: string, status: DocStatus) => void] {
  const data = useAppData()
  const setDoc = useCallback((id: string, status: DocStatus) => {
    getStore().update((d) => {
      const documents = { ...d.documents }
      if (status === 'todo') delete documents[id]
      else documents[id] = status
      return { ...d, documents }
    })
  }, [])
  return [data.documents, setDoc]
}

export function setUi(patch: Partial<AppData['ui']>): void {
  getStore().update((d) => ({ ...d, ui: { ...d.ui, ...patch } }))
}

/** The program a page should show: the profile's, or a sensible default before onboarding. */
export function useActiveProgram(): ProgramId {
  return useAppData().profile.program ?? 'gks-u'
}

export function useTrack(): TrackId | 'undecided' {
  return useAppData().profile.track
}
