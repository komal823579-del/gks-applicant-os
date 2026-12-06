import type { Cycle } from '../content/types'
import { SourceChips } from './Facts'
import { Callout } from './ui'

/** States which guideline a page is based on; warns loudly when it is a reference (past) cycle. */
export function CycleNotice({ cycle }: { cycle: Cycle }) {
  return (
    <Callout tone={cycle.role === 'current' ? 'brand' : 'warn'} icon={cycle.role === 'current' ? 'info' : 'alert'} title={`Based on the ${cycle.name}`}>
      <p>{cycle.statusSummary}</p>
      <SourceChips ids={cycle.guidelineSourceIds} className="mt-2" />
    </Callout>
  )
}
