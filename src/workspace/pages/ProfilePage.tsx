import { PageHeader } from '../../components/ui'
import { WorkspaceGate } from './WorkspaceGate'

/** Placeholder: replaced by the My profile page (docs/phase-2/stage-2-plan.md §5). */
export function ProfilePage() {
  return (
    <div className="space-y-5">
      <PageHeader title="My profile" />
      <WorkspaceGate>{() => null}</WorkspaceGate>
    </div>
  )
}
