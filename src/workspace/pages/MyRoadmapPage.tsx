import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button, ButtonLink, Callout, Card, PageHeader } from '../../components/ui'
import { useNow } from '../../pwa/usePwa'
import type { StoredRoadmap, StoredTask } from '../data/taskRepository'
import { profileFields, PROFILE_MESSAGES, useProfileRecord } from '../data/useProfileRecord'
import { useRoadmap, type RoadmapActions } from '../data/useRoadmap'
import { PREVIEW_NOTICE } from '../domain/account'
import type { ProfileFields } from '../domain/profile'
import { diffRoadmap, entryStage, getTemplate, localToday, roadmapCounts } from '../domain/roadmapTemplate'
import { TASK_STAGES } from '../domain/tasks'
import { LeaveGuard } from '../ui/LeaveGuard'
import { Chip, StatTile, WorkspaceCard } from '../ui/parts'
import { AddTaskCard } from './roadmap/AddTaskCard'
import { ChangesCard } from './roadmap/ChangesCard'
import { CreateRoadmapCard } from './roadmap/CreateRoadmapCard'
import { dayLabel, detailValue } from './roadmap/format'
import { ArchivedGroup, TaskViews } from './roadmap/TaskList'
import { WorkspaceGate } from './WorkspaceGate'
import { WorkspaceNav } from './WorkspaceNav'

/**
 * My roadmap (PRD §9, §19.3; docs/phase-2/stage-3-plan.md §5): the personal roadmap made from the 2027 GKS-U Master
 * Checklist, and the person's own tasks. Counts only, never a score or a percentage of readiness (PRD §20.3).
 */
export function MyRoadmapPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="My roadmap" intro="Your tasks from the Master Checklist, and your own." />
      <WorkspaceNav />
      <Callout tone="warn" icon="alert">
        {PREVIEW_NOTICE}
      </Callout>
      <WorkspaceGate>{(user) => <RoadmapBody uid={user.uid} />}</WorkspaceGate>
    </div>
  )
}

/** Reads the profile and the roadmap records, then shows the roadmap; or says why it can't. */
function RoadmapBody({ uid }: { uid: string }) {
  const profileRecord = useProfileRecord(uid)
  const { load, reload, actions } = useRoadmap(uid)
  const region = useRef<HTMLDivElement>(null)
  const retried = useRef(false)
  const loading = profileRecord.load.state === 'loading' || load.state === 'loading'
  useEffect(() => {
    if (!retried.current || loading) return
    retried.current = false
    region.current?.focus()
  }, [loading])
  const retry = () => {
    retried.current = true
    if (profileRecord.load.state === 'error') profileRecord.reload()
    if (load.state === 'error') reload()
  }

  const profile = useMemo(() => (profileRecord.load.state === 'loaded' ? profileFields(profileRecord.load.profile) : null), [profileRecord.load])
  const error = profileRecord.load.state === 'error' ? profileRecord.load.message : load.state === 'error' ? load.message : null

  return (
    <div ref={region} tabIndex={-1} className="space-y-5 outline-none">
      {error ? (
        <Card className="space-y-3">
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
            {error}
          </p>
          <Button onClick={retry} className="w-full sm:w-auto">
            Try again
          </Button>
        </Card>
      ) : loading ? (
        <Card>
          <p role="status" className="flex items-center gap-2 text-slate-700">
            <Icon name="clock" className="h-5 w-5 shrink-0 text-brand-700" />
            Opening your roadmap…
          </p>
        </Card>
      ) : profileRecord.load.state === 'missing' ? (
        <Card className="space-y-3">
          <p role="status" className="text-slate-700">
            {PROFILE_MESSAGES.noProfile}
          </p>
          <ButtonLink to="/account" className="w-full sm:w-auto">
            Go to the account page
          </ButtonLink>
        </Card>
      ) : (
        profile && load.state === 'loaded' && <Roadmap profile={profile} roadmap={load.roadmap} tasks={load.tasks} actions={actions} />
      )}
    </div>
  )
}

/** What the page says after creating the roadmap. */
const CREATED = { created: 'Your roadmap is ready.', existing: 'Your roadmap was made already, so nothing new was added. Here it is.' }

function Roadmap({ profile, roadmap, tasks, actions }: { profile: ProfileFields; roadmap: StoredRoadmap | null; tasks: readonly StoredTask[]; actions: RoadmapActions }) {
  const template = roadmap ? getTemplate(roadmap.templateId) : undefined
  const now = useNow()
  const today = localToday(now)
  const entry = entryStage(profile.stage)
  const [created, setCreated] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const onDirty = useCallback((dirty: boolean) => setAdding(dirty), [])
  // A notice handed over by another page (e.g. "Task deleted." from a task page).
  const location = useLocation()
  const handed = typeof location.state === 'object' && location.state && 'notice' in location.state ? String(location.state.notice) : null
  // Once the roadmap is made, the create button is gone: focus goes to the roadmap's heading.
  useEffect(() => {
    if (created) document.getElementById('roadmap-heading')?.focus()
  }, [created])

  const diff = useMemo(() => (roadmap && template ? diffRoadmap(template, roadmap, tasks, profile) : null), [roadmap, template, tasks, profile])

  return (
    <>
      {handed && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-200">
          <Icon name="checkCircle" className="h-4 w-4 shrink-0" />
          {handed}
        </p>
      )}
      {roadmap ? (
        <RoadmapHeader roadmap={roadmap} tasks={tasks} created={created} />
      ) : (
        <CreateRoadmapCard profile={profile} actions={actions} onCreated={(outcome) => setCreated(CREATED[outcome])} />
      )}
      {!roadmap && tasks.length > 0 && <Counts tasks={tasks} roadmap={null} />}
      {roadmap && template && diff && <ChangesCard diff={diff} roadmap={roadmap} template={template} actions={actions} />}
      {tasks.some((t) => t.archivedAt === null) || roadmap ? (
        <TaskViews tasks={tasks} template={template} roadmap={roadmap} entry={entry} today={today} actions={actions} />
      ) : null}
      <AddTaskCard stage={entry ?? TASK_STAGES[0]} actions={actions} onDirty={onDirty} />
      <ArchivedGroup tasks={tasks} actions={actions} />
      <LeaveGuard active={adding} />
    </>
  )
}

/** The roadmap's name, the details it was made for, and the counts. */
function RoadmapHeader({ roadmap, tasks, created }: { roadmap: StoredRoadmap; tasks: readonly StoredTask[]; created: string | null }) {
  const template = getTemplate(roadmap.templateId)
  const details = (['degreeLevel', 'track', 'countryCode'] as const).filter((f) => roadmap[f] !== null)
  return (
    <WorkspaceCard
      icon="route"
      title={template?.title ?? roadmap.templateId}
      subtitle={`From the Master Checklist checked ${dayLabel(roadmap.templateVersion)}.`}
      headingProps={{ id: 'roadmap-heading', tabIndex: -1 }}
    >
      {created && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-200">
          <Icon name="checkCircle" className="h-4 w-4 shrink-0" />
          {created}
        </p>
      )}
      {details.length > 0 && (
        <ul aria-label="Made for" className="flex flex-wrap gap-1.5">
          {details.map((f) => (
            <li key={f}>
              <Chip tone="brand">{detailValue(f, roadmap[f])}</Chip>
            </li>
          ))}
        </ul>
      )}
      <Counts tasks={tasks} roadmap={roadmap} />
    </WorkspaceCard>
  )
}

/** Plain counts: completed of all tasks, required completed of required, and how many to review. */
function Counts({ tasks, roadmap }: { tasks: readonly StoredTask[]; roadmap: StoredRoadmap | null }) {
  const c = roadmapCounts(tasks, roadmap ? getTemplate(roadmap.templateId) : undefined)
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <StatTile icon="checkCircle" tone="emerald" value={`${c.completed} of ${c.total}`} label="tasks completed" />
      <StatTile icon="listChecks" tone="rose" value={`${c.requiredCompleted} of ${c.requiredTotal}`} label="required tasks completed" />
      <StatTile icon="alert" tone="amber" value={c.needsReview} label="to review" className="col-span-2 sm:col-span-1" />
    </div>
  )
}
