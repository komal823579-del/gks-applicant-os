import type { ProgramId } from '../content/types'
import { Segmented } from './ui'

export function ProgramSwitcher({ value, onChange }: { value: ProgramId; onChange: (p: ProgramId) => void }) {
  return (
    <Segmented<ProgramId>
      label="Program"
      value={value}
      onChange={onChange}
      options={[
        { value: 'gks-u', label: 'Undergraduate' },
        { value: 'gks-g', label: 'Graduate' },
      ]}
    />
  )
}
