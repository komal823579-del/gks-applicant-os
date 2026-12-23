import { Callout, PageHeader } from '../../components/ui'
import { PREVIEW_NOTICE } from '../domain/account'
import { WorkspaceGate } from './WorkspaceGate'
import { WorkspaceNav } from './WorkspaceNav'

/** Placeholder: built in Stage 3 (docs/phase-2/stage-3-plan.md). */
export function MyUniversitiesPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="My universities" />
      <WorkspaceNav />
      <Callout tone="warn" icon="alert">
        {PREVIEW_NOTICE}
      </Callout>
      <WorkspaceGate>{() => <p>Coming soon.</p>}</WorkspaceGate>
    </div>
  )
}
