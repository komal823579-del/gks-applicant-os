import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import { Button } from '../../../components/ui'
import type { StoredRoadmap, StoredTask } from '../../data/taskRepository'
import { taskFields, type RoadmapActions, type WriteResult } from '../../data/useRoadmap'
import { PROGRAMME_SHORT } from '../../domain/officialDates'
import { hasChanges, stageLabel, type RoadmapDiff, type RoadmapTemplate } from '../../domain/roadmapTemplate'
import { Chip, TaskRequirementChip, WorkspaceCard } from '../../ui/parts'
import { DETAIL_LABELS, detailValue, LINK_CLASS } from './format'
import { NoticeLine, type Notice } from './parts'

/**
 * What changed since the roadmap was made (D30): new checklist items to add, changed items to review, removed items
 * to archive, tasks that may no longer apply, and profile details the roadmap is behind on. Every change waits for the
 * person; nothing personal (status, dates, note) is ever overwritten.
 */
export function ChangesCard({
  diff,
  roadmap,
  template,
  actions,
}: {
  diff: RoadmapDiff<StoredTask>
  roadmap: StoredRoadmap
  template: RoadmapTemplate
  actions: RoadmapActions
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const running = useRef(false)

  /** Runs one action of the card at a time; says what happened. */
  const act = async (key: string, write: () => Promise<WriteResult<unknown>>, done: string) => {
    if (running.current) return
    running.current = true
    setBusy(key)
    setNotice(null)
    const result = await write()
    running.current = false
    setBusy(null)
    setNotice(result.ok ? { tone: 'info', text: done } : { tone: 'error', text: result.message })
  }

  /** Saves several tasks one after the other; stops at the first that fails. */
  const each = (tasks: StoredTask[], change: (t: StoredTask) => Parameters<RoadmapActions['saveTask']>[1]) => async (): Promise<WriteResult<unknown>> => {
    for (const t of tasks) {
      const result = await actions.saveTask(t, change(t))
      if (!result.ok) return result
    }
    return { ok: true, value: null }
  }

  // Shown while there is something to review, and afterwards for the message about what was just done.
  if (!hasChanges(diff) && !notice) return null

  const notApplicable = (t: StoredTask) => ({ ...taskFields(t), status: 'not-applicable' as const, needsReview: false })
  const keep = (t: StoredTask) => ({ ...taskFields(t), needsReview: false })
  const count = (n: number) => (n === 1 ? '1 task' : `${n} tasks`)

  return (
    <WorkspaceCard icon="refresh" tone="amber" title="Changes to review" subtitle="Nothing changes until you choose. Your statuses, dates and notes stay as they are.">
      <NoticeLine notice={notice} busy={busy !== null} />

      {diff.otherPlan && (
        <Part title="Your profile names another plan">
          <p className="text-sm text-slate-700">
            {`Your profile says ${[diff.otherPlan.year, diff.otherPlan.programme && PROGRAMME_SHORT[diff.otherPlan.programme]].filter(Boolean).join(' ')}. This roadmap is for ${roadmap.applicationYear} ${PROGRAMME_SHORT[roadmap.programme]} and stays as it is.`}
          </p>
        </Part>
      )}

      {diff.detailChanges.length > 0 && (
        <Part title="Your profile changed">
          <ul className="space-y-1 text-sm text-slate-700">
            {diff.detailChanges.map((c) => (
              <li key={c.field}>
                <span className="font-medium text-slate-900">{DETAIL_LABELS[c.field]}:</span> {detailValue(c.field, c.from)} → {detailValue(c.field, c.to)}
              </li>
            ))}
          </ul>
          <p className="text-sm text-slate-600">Updating checks which tasks apply to you. It changes no task.</p>
          <Button
            onClick={() =>
              void act(
                'details',
                () => actions.updateRoadmap(roadmap, { ...Object.fromEntries(diff.detailChanges.map((c) => [c.field, c.to])), templateVersion: template.version }),
                'Your roadmap now uses your profile’s details.',
              )
            }
            disabled={busy !== null}
            className="w-full sm:w-auto"
          >
            {busy === 'details' ? 'Updating…' : 'Update my roadmap'}
          </Button>
        </Part>
      )}

      {diff.newItems.length > 0 && (
        <Part title={`Tasks you can add (${diff.newItems.length})`}>
          <ul className="space-y-2">
            {diff.newItems.map((n) => (
              <Row key={n.id} title={n.item.title} meta={stageLabel(n.fields.stage)} chips={<><TaskRequirementChip requirement={n.fields.requirement} />{n.fields.needsReview && <Chip tone="amber" icon="alert">Needs review</Chip>}</>}>
                <Button variant="secondary" onClick={() => void act(n.id, () => actions.addTasks(roadmap.templateId, [n]), `“${n.item.title}” added.`)} disabled={busy !== null}>
                  <Icon name="plus" className="h-4 w-4" />
                  Add{' '}<span className="sr-only">“{n.item.title}”</span>
                </Button>
              </Row>
            ))}
          </ul>
          {diff.newItems.length > 1 && (
            <Button
              onClick={() => void act('add-all', () => actions.addTasks(roadmap.templateId, diff.newItems), `${count(diff.newItems.length)} added.`)}
              disabled={busy !== null}
              className="w-full sm:w-auto"
            >
              {`Add all ${diff.newItems.length}`}
            </Button>
          )}
        </Part>
      )}

      {diff.changed.length > 0 && (
        <Part title={`Changed in the checklist (${diff.changed.length})`}>
          <p className="text-sm text-slate-600">Open each to read the new text and mark it as reviewed.</p>
          <ul className="space-y-2">
            {diff.changed.map(({ task }) => (
              <Row key={task.id} title={task.title} meta={stageLabel(task.stage)}>
                <Link to={`/workspace/tasks/${task.id}`} className={`inline-flex min-h-11 items-center text-sm ${LINK_CLASS}`}>
                  Review{' '}<span className="sr-only">“{task.title}”</span>
                </Link>
              </Row>
            ))}
          </ul>
        </Part>
      )}

      {diff.removed.length > 0 && (
        <Part title={`No longer in the checklist (${diff.removed.length})`}>
          <p className="text-sm text-slate-600">You can archive these. Your notes stay with them.</p>
          <ul className="space-y-2">
            {diff.removed.map((task) => (
              <Row key={task.id} title={task.title} meta={stageLabel(task.stage)} to={`/workspace/tasks/${task.id}`}>
                <Button variant="secondary" onClick={() => void act(task.id, () => actions.saveTask(task, taskFields(task), 'archive'), `“${task.title}” archived.`)} disabled={busy !== null}>
                  <Icon name="archive" className="h-4 w-4" />
                  Archive{' '}<span className="sr-only">“{task.title}”</span>
                </Button>
              </Row>
            ))}
          </ul>
        </Part>
      )}

      {diff.noLongerApplies.length > 0 && (
        <Part title={`May not apply to you any more (${diff.noLongerApplies.length})`}>
          <ul className="space-y-2">
            {diff.noLongerApplies.map(({ task, reasons }) => (
              <Row key={task.id} title={task.title} meta={reasons.join(' · ')} to={`/workspace/tasks/${task.id}`}>
                <Button
                  variant="secondary"
                  label={`Mark Not applicable: “${task.title}”`}
                  onClick={() => void act(task.id, () => actions.saveTask(task, notApplicable(task)), `“${task.title}” marked Not applicable.`)}
                  disabled={busy !== null}
                >
                  Mark Not applicable
                </Button>
              </Row>
            ))}
          </ul>
        </Part>
      )}

      {diff.nowApplies.length > 0 && (
        <Part title={`Now known to apply (${diff.nowApplies.length})`}>
          <p className="text-sm text-slate-600">Your roadmap’s details now show these apply to you.</p>
          <ul className="space-y-2">
            {diff.nowApplies.map(({ task }) => (
              <Row key={task.id} title={task.title} meta={stageLabel(task.stage)} to={`/workspace/tasks/${task.id}`} />
            ))}
          </ul>
          <Button
            onClick={() => void act('keep', each(diff.nowApplies.map((n) => n.task), keep), `${count(diff.nowApplies.length)} kept.`)}
            disabled={busy !== null}
            className="w-full sm:w-auto"
          >
            {diff.nowApplies.length === 1 ? 'Keep this task' : 'Keep these tasks'}
          </Button>
        </Part>
      )}
    </WorkspaceCard>
  )
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2 border-t border-slate-100 pt-3">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {children}
    </div>
  )
}

function Row({ title, meta, chips, to, children }: { title: string; meta?: string; chips?: ReactNode; to?: string; children?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 p-2.5">
      <div className="min-w-0 flex-1 space-y-1">
        {to ? (
          <Link to={to} className="block text-sm font-medium text-slate-900 underline-offset-2 hover:underline">
            {title}
          </Link>
        ) : (
          <p className="text-sm font-medium text-slate-900">{title}</p>
        )}
        {meta && <p className="text-xs text-slate-600">{meta}</p>}
        {chips && <div className="flex flex-wrap gap-1">{chips}</div>}
      </div>
      {children}
    </li>
  )
}
