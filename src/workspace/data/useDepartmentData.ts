import { useCallback, useEffect, useState } from 'react'
import { loadDepartments, loadedDepartments, type DepartmentDataset, type DepartmentRecord } from '../../content/departments'

/**
 * The app's department information (the 2027 University Information files), for the workspace pages that show saved
 * departments. The file is large, so it is loaded only when `needed`, and kept in memory afterwards
 * (src/content/departments.ts). A failed load can be tried again.
 */

export type DepartmentData =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'ready'; data: DepartmentDataset; byId: ReadonlyMap<string, DepartmentRecord> }

const READY = new WeakMap<DepartmentDataset, DepartmentData>()

/** The same object for the same file, so pages can memoise on it. */
function ready(data: DepartmentDataset): DepartmentData {
  let value = READY.get(data)
  if (!value) {
    value = { state: 'ready', data, byId: new Map(data.departments.map((d) => [d.id, d])) }
    READY.set(data, value)
  }
  return value
}

const IDLE: DepartmentData = { state: 'idle' }
const LOADING: DepartmentData = { state: 'loading' }

export function useDepartmentData(needed: boolean): { departments: DepartmentData; retry: () => void } {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ attempt: number; departments: DepartmentData } | null>(null)
  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    if (!needed || loadedDepartments()) return
    let active = true
    loadDepartments().then(
      (data) => {
        if (active) setResult({ attempt, departments: ready(data) })
      },
      () => {
        if (active) setResult({ attempt, departments: { state: 'error' } })
      },
    )
    return () => {
      active = false
    }
  }, [needed, attempt])

  const loaded = loadedDepartments()
  let departments: DepartmentData
  if (loaded) departments = ready(loaded)
  else if (!needed) departments = IDLE
  else if (result?.attempt === attempt) departments = result.departments
  else departments = LOADING
  return { departments, retry }
}
