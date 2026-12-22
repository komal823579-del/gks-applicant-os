import { PageHeader } from '../../components/ui'
import { WorkspaceGate } from './WorkspaceGate'

/** Placeholder: replaced by the dashboard (docs/phase-2/stage-2-plan.md §6). */
export function DashboardPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="My workspace" />
      <WorkspaceGate>{() => null}</WorkspaceGate>
    </div>
  )
}
