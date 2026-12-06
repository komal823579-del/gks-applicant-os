import { useCallback, useSyncExternalStore } from 'react'
import type { ProgramId } from '../content/model'
import { levelFitsProgram, type AppData, type Profile, type ProgressStatus } from './schema'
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

export function setUi(patch: Partial<AppData['ui']>): void {
  getStore().update((d) => ({ ...d, ui: { ...d.ui, ...patch } }))
}

/** The programme a page should show: the user's choice, or GKS-U before one is made. */
export function useActiveProgram(): ProgramId {
  return useAppData().profile.program ?? 'gks-u'
}
