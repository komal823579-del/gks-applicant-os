import { Callout, PageHeader } from '../../components/ui'
import { PREVIEW_NOTICE } from '../domain/account'
import { WorkspaceGate } from './WorkspaceGate'
import { WorkspaceNav } from './WorkspaceNav'

/** Stage 4 foundation placeholder (docs/phase-2/stage-4-plan.md): replaced by the page itself. */
export function MyDeadlinesPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="My deadlines" intro="Official dates you follow, and your own deadlines and milestones." />
      <WorkspaceNav />
      <Callout tone="warn" icon="alert">
        {PREVIEW_NOTICE}
      </Callout>
      <WorkspaceGate>{() => <p>Not built yet.</p>}</WorkspaceGate>
    </div>
  )
}
