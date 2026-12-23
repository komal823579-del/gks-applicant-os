import { Link } from 'react-router'
import { EventStatusBadge, EventTime } from '../../../components/EventTime'
import { Icon } from '../../../components/Icon'
import { Sources, TrustBadge } from '../../../components/trust'
import { NOT_VERIFIED_MESSAGE } from '../../../content/config'
import { getDocument } from '../../../content/gksu-2027/documents'
import { GKSU_2027_TIMELINE } from '../../../content/gksu-2027/timeline'
import type { ChecklistItem } from '../../../content/model'
import { audienceLabels } from '../../../domain/checklist'
import { eventStatus } from '../../../domain/dates'
import type { StoredTask } from '../../data/taskRepository'
import type { RoadmapTemplate } from '../../domain/roadmapTemplate'
import { templateTaskId } from '../../domain/tasks'
import { Chip, TaskStatusChip, WorkspaceCard } from '../../ui/parts'
import { LINK_CLASS } from './format'

const EVENTS = new Map(GKSU_2027_TIMELINE.map((e) => [e.id, e]))

/**
 * What a task is (PRD §9.6): for a template task, the checklist item's current text, whom it is for, what to do first
 * (never blocking), its official date from the app's timeline (labelled Official, never copied into a due date, D27),
 * and where to read more; for an own task, the person's description.
 */
export function TaskAbout({
  task,
  item,
  template,
  tasks,
  now,
}: {
  task: StoredTask
  item: ChecklistItem | undefined
  template: RoadmapTemplate | undefined
  tasks: readonly StoredTask[]
  now: Date
}) {
  if (task.origin === 'custom')
    return (
      <WorkspaceCard icon="pen" title="What it is" subtitle="Your own task.">
        {task.description ? <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{task.description}</p> : <p className="text-sm text-slate-600">No description.</p>}
      </WorkspaceCard>
    )
  if (!item || !template)
    return (
      <WorkspaceCard icon="info" title="What it is">
        <p className="text-sm text-slate-700">This item is no longer in the Master Checklist, so there is no current text to show.</p>
        <Link to={`/roadmap#${task.stage}`} className={`inline-flex min-h-11 items-center text-sm ${LINK_CLASS}`}>
          This stage in the public roadmap
        </Link>
      </WorkspaceCard>
    )

  const labels = audienceLabels(item.appliesTo)
  const event = item.eventId ? EVENTS.get(item.eventId) : undefined
  const doc = item.documentId ? getDocument(item.documentId) : undefined
  const deps = (item.dependencies ?? []).flatMap((id) => {
    const dep = template.items.find((i) => i.id === id)
    if (!dep) return []
    const depTask = tasks.find((t) => t.id === templateTaskId(template.id, id))
    return [{ dep, depTask }]
  })

  return (
    <WorkspaceCard icon="info" title="What it is" subtitle="From the 2027 GKS-U Master Checklist, as it is now.">
      <p className="text-sm leading-relaxed text-slate-700">{item.description}</p>
      {item.condition && (
        <p className="text-sm leading-relaxed text-slate-700">
          <span className="font-medium text-slate-900">When: </span>
          {item.condition}
        </p>
      )}
      {(labels.length > 0 || item.trust !== 'official') && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          {labels.length > 0 && <span className="font-medium text-slate-900">For:</span>}
          {labels.map((l) => (
            <Chip key={l} tone="sky">
              {l}
            </Chip>
          ))}
          {item.trust !== 'official' && <TrustBadge trust={item.trust} />}
        </div>
      )}
      {item.requirement === 'needs-verification' && <p className="text-sm font-medium text-amber-900">{NOT_VERIFIED_MESSAGE}</p>}

      {deps.length > 0 && (
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-slate-900">Do first</h3>
          <ul className="space-y-1">
            {deps.map(({ dep, depTask }) => (
              <li key={dep.id} className="flex flex-wrap items-center gap-2 text-sm">
                {depTask ? (
                  <>
                    <Link to={`/workspace/tasks/${depTask.id}`} className={`inline-flex min-h-11 items-center ${LINK_CLASS}`}>
                      {depTask.title}
                    </Link>
                    <TaskStatusChip status={depTask.status} />
                  </>
                ) : (
                  <Link to={`/checklist#item-${dep.id}`} className={`inline-flex min-h-11 items-center ${LINK_CLASS}`}>
                    {dep.title}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-600">A suggestion: you can start this task any time.</p>
        </div>
      )}

      {event && (
        <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm">
          <p className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
            <Chip tone="brand" icon="calendar">
              Official
            </Chip>
            {`${event.title} (2027 GKS-U)`}
          </p>
          <EventTime date={event.date} />
          <EventStatusBadge status={eventStatus(event.date, now)} date={event.date} now={now} />
        </div>
      )}

      <ul className="space-y-0.5 text-sm">
        {doc && (
          <li>
            <Link to={`/documents/${doc.id}`} className={`inline-flex min-h-11 items-center gap-1 ${LINK_CLASS}`}>
              <Icon name="doc" className="h-4 w-4 shrink-0" />
              Document Guide: {doc.name}
            </Link>
          </li>
        )}
        <li>
          <Link to={`/roadmap#${item.stage}`} className={`inline-flex min-h-11 items-center gap-1 ${LINK_CLASS}`}>
            <Icon name="route" className="h-4 w-4 shrink-0" />
            This stage in the public roadmap
          </Link>
        </li>
        <li>
          <Link to={`/checklist#item-${item.id}`} className={`inline-flex min-h-11 items-center gap-1 ${LINK_CLASS}`}>
            <Icon name="listChecks" className="h-4 w-4 shrink-0" />
            This item in the Master Checklist
          </Link>
        </li>
      </ul>
      <Sources ids={item.sourceIds} />
    </WorkspaceCard>
  )
}
