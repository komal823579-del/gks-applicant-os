import { useCallback, useEffect, useState } from 'react'
import { loadDepartments, loadedDepartments, type DepartmentDataset } from '../content/departments'
import { loadLinkChecks, type LinkCheckData } from '../content/linkChecks'

export type DepartmentsState =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; data: DepartmentDataset; checks: LinkCheckData | null }

/**
 * The department file and the link-check results, loaded on first use. If
 * the link checks cannot be loaded the departments are still shown, without
 * check results.
 */
export function useDepartments(): DepartmentsState {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<DepartmentsState>(() => {
    const data = loadedDepartments()
    return data ? { status: 'ready', data, checks: null } : { status: 'loading' }
  })
  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((n) => n + 1)
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([loadDepartments(), loadLinkChecks().catch(() => null)]).then(
      ([data, checks]) => {
        if (active) setState({ status: 'ready', data, checks })
      },
      () => {
        if (active) setState({ status: 'error', retry })
      },
    )
    return () => {
      active = false
    }
  }, [attempt, retry])

  return state
}
