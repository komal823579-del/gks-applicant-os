import { YearBadge } from '../../components/trust'
import { Callout, PageHeader } from '../../components/ui'
import { UNIVERSITY_DATA } from '../../content/universities'
import { PREVIEW_NOTICE } from '../domain/account'
import { SavedWorkspace } from './universities/SavedWorkspace'
import { WorkspaceGate } from './WorkspaceGate'
import { WorkspaceNav } from './WorkspaceNav'

/**
 * My universities (docs/phase-2/stage-3-plan.md §4; PRD §8, §19.2): the universities and departments the person has
 * saved from the public pages, with their own status, priority and private note. Every entry comes from the
 * University Information files the app has (2027 GKS-U), so the year is shown once for the page.
 */
export function MyUniversitiesPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="My universities"
        intro="Universities and departments you’ve saved, with your own status and notes."
        meta={<YearBadge label={`${UNIVERSITY_DATA.programYear} GKS-U`} />}
      />
      <WorkspaceNav />
      <Callout tone="warn" icon="alert">
        {PREVIEW_NOTICE}
      </Callout>
      <WorkspaceGate>{(user) => <SavedWorkspace uid={user.uid} />}</WorkspaceGate>
    </div>
  )
}
