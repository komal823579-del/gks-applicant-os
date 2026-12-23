import { isAvailable } from '../../../app/nav'
import { Icon } from '../../../components/Icon'
import type { SavedSummary, SavedSummaryLoad } from '../../data/useSavedSummary'
import { MY_UNIVERSITIES_LINK } from '../../domain/nextSteps'
import { CountGrid, EmptyState, SavedStatusChip, WorkspaceCard } from '../../ui/parts'
import { LoadingLine, RetryPanel, TextLink } from './parts'
import { useRetry } from './useRetry'

/**
 * "My universities" on the dashboard (docs/phase-2/stage-3-plan.md §7): how many universities and departments are
 * saved and shortlisted, and the ones changed last with their status. Names are the app's current public data.
 */
export function UniversitiesCard({ load, reload }: { load: SavedSummaryLoad; reload: () => void }) {
  const { retry, headingProps } = useRetry(load.state, reload)
  return (
    <WorkspaceCard icon="school" tone="sky" title="My universities" headingProps={headingProps}>
      {load.state === 'loading' && <LoadingLine>Opening your saved universities…</LoadingLine>}
      {load.state === 'error' && <RetryPanel message={load.message} onRetry={retry} />}
      {load.state === 'loaded' &&
        (load.summary.universities + load.summary.departments === 0 ? <NothingSaved /> : <SavedCounts summary={load.summary} />)}
    </WorkspaceCard>
  )
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)

function NothingSaved() {
  return (
    <>
      <EmptyState icon="bookmark" title="Nothing saved yet">
        Save universities and departments from the University Explorer to keep notes and compare them here.
      </EmptyState>
      {isAvailable('/universities') && <TextLink to="/universities">University Explorer</TextLink>}
    </>
  )
}

function SavedCounts({ summary }: { summary: SavedSummary }) {
  return (
    <>
      <CountGrid
        items={[
          { value: String(summary.universities), label: plural(summary.universities, 'university', 'universities') },
          { value: String(summary.departments), label: plural(summary.departments, 'department', 'departments') },
          { value: String(summary.shortlisted), label: 'shortlisted' },
        ]}
      />
      {summary.recent.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Recently changed</h3>
          <ul className="mt-1 divide-y divide-slate-100">
            {summary.recent.map((entry) => (
              <li key={`${entry.kind}-${entry.id}`} className="flex items-center gap-3 py-2.5">
                <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
                  <Icon name={entry.kind === 'university' ? 'school' : 'cap'} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium break-words text-slate-900">{entry.name}</span>
                  <span className="block text-xs text-slate-600">{entry.kind === 'university' ? 'University' : 'Department'}</span>
                </span>
                <SavedStatusChip status={entry.status} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <TextLink to={MY_UNIVERSITIES_LINK.to}>{MY_UNIVERSITIES_LINK.label}</TextLink>
    </>
  )
}
