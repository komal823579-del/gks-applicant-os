import { useState } from 'react'
import type { ProgramId } from '../content/types'
import { useActiveProgram } from '../../storage/hooks'

/** Local program switcher state for reference pages; starts from the profile's program. */
export function useProgramView(): [ProgramId, (p: ProgramId) => void] {
  const profileProgram = useActiveProgram()
  const [override, setOverride] = useState<ProgramId | null>(null)
  return [override ?? profileProgram, setOverride]
}
