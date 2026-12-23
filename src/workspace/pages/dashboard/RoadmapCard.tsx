import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import { ButtonLink } from '../../../components/ui'
import { formatDay } from '../../../domain/dates'
import type { RoadmapSummary, RoadmapSummaryLoad } from '../../data/useRoadmapSummary'
import { canHaveRoadmap, ROADMAP_LINK } from '../../domain/nextSteps'
import type { ProfileFields } from '../../domain/profile'
import { Chip, CountGrid, TaskStatusChip, WorkspaceCard } from '../../ui/parts'
import { LoadingLine, RetryPanel, TextLink } from './parts'
import { useRetry } from './useRetry'

/**
 * "My roadmap" on the dashboard (docs/phase-2/stage-3-plan.md §7): counts of what the person has marked (never a
 * score or a percentage, PRD §20.3), the tasks due soonest with the dates they set, and the way in. Without a roadmap,
 * what one is and how to make it.
 */
export function RoadmapCard({ fields, load, reload, today }: { fields: ProfileFields; load: RoadmapSummaryLoad; reload: () => void; today: string }) {
  const { retry, headingProps } = useRetry(load.state, reload)
  const summary = load.state === 'loaded' ? load.summary : null
  return (
    <WorkspaceCard icon="route" tone="violet" title="My roadmap" subtitle={summary?.roadmap?.title} headingProps={headingProps}>
      {load.state === 'loading' && <LoadingLine>Opening your roadmap…</LoadingLine>}
      {load.state === 'error' && <RetryPanel message={load.message} onRetry={retry} />}
      {summary && (summary.roadmap === null ? <NoRoadmap fields={fields} /> : <RoadmapCounts summary={summary} today={today} />)}
    </WorkspaceCard>
  )
}

function NoRoadmap({ fields }: { fields: ProfileFields }) {
  return (
    <>
      <p className="text-sm leading-relaxed text-slate-700">Your own task list from the 2027 GKS-U Master Checklist, with statuses, due dates and notes.</p>
      {canHaveRoadmap(fields) ? (
        <ButtonLink to={ROADMAP_LINK.to} className="w-full sm:w-auto">
          <Icon name="plus" className="h-4 w-4" />
          Create your roadmap
        </ButtonLink>
      ) : (
        <div>
          {/* The app has only this template (D25); nothing else may be invented. */}
          <p className="text-sm text-slate-600">It needs Undergraduate (GKS-U) and GKS year 2027 in your profile.</p>
          <TextLink to="/workspace/profile">Open my profile</TextLink>
        </div>
      )}
    </>
  )
}

function RoadmapCounts({ summary, today }: { summary: RoadmapSummary; today: string }) {
  return (
    <>
      <CountGrid
        items={[
          { value: `${summary.completed} of ${summary.total}`, label: 'tasks completed' },
          { value: `${summary.requiredCompleted} of ${summary.requiredTotal}`, label: 'required tasks completed' },
          { value: String(summary.needsReview), label: summary.needsReview === 1 ? 'task to review' : 'tasks to review' },
        ]}
      />
      {summary.dueSoon.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Due soon</h3>
          <ul className="mt-1 divide-y divide-slate-100">
            {summary.dueSoon.map((task) => (
              <li key={task.id}>
                <Link to={`/workspace/tasks/${task.id}`} className="-mx-2 flex min-h-11 items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-slate-50">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium break-words text-slate-900">{task.title}</span>
                    {/* The person's own date, never an official one (D27). */}
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-slate-600">Due {formatDay(task.dueDate, 'en-GB')}</span>
                      {task.dueDate < today && <Chip tone="rose">Overdue</Chip>}
                      <TaskStatusChip status={task.status} />
                    </span>
                  </span>
                  <Icon name="chevronRight" className="h-5 w-5 shrink-0 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <TextLink to={ROADMAP_LINK.to}>{ROADMAP_LINK.label}</TextLink>
    </>
  )
}
