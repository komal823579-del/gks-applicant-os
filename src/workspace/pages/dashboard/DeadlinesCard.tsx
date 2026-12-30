import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import type { DeadlinesSummary, DeadlinesSummaryLoad } from '../../data/useDeadlinesSummary'
import type { DeadlineKind } from '../../domain/deadlines'
import { Chip, CountGrid, EmptyState, WorkspaceCard } from '../../ui/parts'
import type { ChipTone } from '../../ui/tones'
import { LoadingLine, RetryPanel, TextLink } from './parts'
import { useRetry } from './useRetry'

const MY_DEADLINES_LINK = { label: 'Open my deadlines', to: '/workspace/deadlines' } as const

/** Official dates are labelled Official; the person's own Personal or Milestone (D45, D46). */
const KIND_CHIPS: Record<DeadlineKind, { label: string; tone: ChipTone }> = {
  official: { label: 'Official', tone: 'brand' },
  personal: { label: 'Personal', tone: 'slate' },
  milestone: { label: 'Milestone', tone: 'violet' },
}

/**
 * "My deadlines" on the Overview (docs/phase-2/stage-4-plan.md §3): the next three to come, counts, and the way in.
 * Official dates come only from the app's verified timeline (D45).
 */
export function DeadlinesCard({ load, reload }: { load: DeadlinesSummaryLoad; reload: () => void }) {
  const { retry, headingProps } = useRetry(load.state, reload)
  const summary = load.state === 'loaded' ? load.summary : null
  return (
    <WorkspaceCard icon="calendar" tone="brand" title="My deadlines" headingProps={headingProps}>
      {load.state === 'loading' && <LoadingLine>Opening your deadlines…</LoadingLine>}
      {load.state === 'error' && <RetryPanel message={load.message} onRetry={retry} />}
      {summary && (summary.total === 0 ? <NoDeadlines /> : <DeadlineCounts summary={summary} />)}
    </WorkspaceCard>
  )
}

function NoDeadlines() {
  return (
    <>
      <EmptyState icon="calendar" title="No deadlines yet">
        Follow official dates from the GKS timeline, or add your own deadlines and milestones.
      </EmptyState>
      <TextLink to={MY_DEADLINES_LINK.to}>Add an official date</TextLink>
    </>
  )
}

function DeadlineCounts({ summary }: { summary: DeadlinesSummary }) {
  return (
    <>
      <CountGrid
        items={[
          { value: String(summary.active), label: 'active' },
          { value: String(summary.officialActive), label: 'official' },
          { value: String(summary.overdue), label: 'overdue' },
        ]}
      />
      {summary.upcoming.length > 0 ? (
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Coming up</h3>
          <ul className="mt-1 divide-y divide-slate-100">
            {summary.upcoming.map((d) => (
              <li key={d.id}>
                <Link to={`/workspace/deadlines/${d.id}`} className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-slate-50">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium break-words text-slate-900">{d.title}</span>
                    <span className="mt-0.5 block text-xs text-slate-600">{d.when}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Chip tone={KIND_CHIPS[d.kind].tone} icon={d.kind === 'official' ? 'shield' : undefined}>
                        {KIND_CHIPS[d.kind].label}
                      </Chip>
                      <Chip tone="amber" icon="clock">
                        {d.dueText}
                      </Chip>
                      {d.changed && (
                        <Chip tone="violet" icon="refresh">
                          Official date changed
                        </Chip>
                      )}
                    </span>
                  </span>
                  <Icon name="chevronRight" className="h-5 w-5 shrink-0 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-slate-600">Nothing coming up.</p>
      )}
      <TextLink to={MY_DEADLINES_LINK.to}>{MY_DEADLINES_LINK.label}</TextLink>
    </>
  )
}
