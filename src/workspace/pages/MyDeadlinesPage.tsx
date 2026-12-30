import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { Icon } from '../../components/Icon'
import { Button, ButtonLink, Callout, Card, PageHeader } from '../../components/ui'
import { useNow } from '../../pwa/usePwa'
import type { StoredDeadline } from '../data/deadlineRepository'
import { useDeadlines, type DeadlineActions } from '../data/useDeadlines'
import { profileFields, PROFILE_MESSAGES, useProfileRecord } from '../data/useProfileRecord'
import { PREVIEW_NOTICE } from '../domain/account'
import { ALL_DEADLINES_FILE, calendarText } from '../domain/calendarFile'
import { deadlineCounts, personTimeZone, sortDeadlines } from '../domain/deadlineView'
import type { ProfileFields } from '../domain/profile'
import { LeaveGuard } from '../ui/LeaveGuard'
import { StatTile } from '../ui/parts'
import { AddOfficialCard } from './deadlines/AddOfficialCard'
import { AddOwnCard } from './deadlines/AddOwnCard'
import { DeadlineList } from './deadlines/DeadlineList'
import { downloadCalendar } from './deadlines/download'
import { useLinkRecords } from './deadlines/useLinkRecords'
import { WorkspaceGate } from './WorkspaceGate'
import { WorkspaceNav } from './WorkspaceNav'

/**
 * My deadlines (PRD §11; docs/phase-2/stage-4-plan.md §3, D45–D46, D56–D57): official dates the person follows from
 * the app's verified timeline, and their own deadlines and milestones, each in its own time zone and in theirs.
 * Counts only, never a score (PRD §20.3).
 */
export function MyDeadlinesPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="My deadlines" intro="Official dates you follow, and your own deadlines and milestones." />
      <WorkspaceNav />
      <Callout tone="warn" icon="alert">
        {PREVIEW_NOTICE}
      </Callout>
      <WorkspaceGate>{(user) => <DeadlinesBody uid={user.uid} />}</WorkspaceGate>
    </div>
  )
}

/** Reads the profile and the deadlines, then shows them; or says why it can't. */
function DeadlinesBody({ uid }: { uid: string }) {
  const profileRecord = useProfileRecord(uid)
  const { load, reload, actions } = useDeadlines(uid)
  const links = useLinkRecords(uid)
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
            Opening your deadlines…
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
        profile &&
        load.state === 'loaded' && <Deadlines profile={profile} deadlines={load.records} tasks={links.tasks} documents={links.documents} actions={actions} />
      )}
    </div>
  )
}

function Deadlines({
  profile,
  deadlines,
  tasks,
  documents,
  actions,
}: {
  profile: ProfileFields
  deadlines: readonly StoredDeadline[]
  tasks: ReturnType<typeof useLinkRecords>['tasks']
  documents: ReturnType<typeof useLinkRecords>['documents']
  actions: DeadlineActions
}) {
  const now = useNow().getTime()
  const personZone = personTimeZone(profile.timezone)
  const [adding, setAdding] = useState(false)
  const onDirty = useCallback((dirty: boolean) => setAdding(dirty), [])
  // A notice handed over by a deadline's page (e.g. "“…” deleted.").
  const location = useLocation()
  const handed = typeof location.state === 'object' && location.state && 'notice' in location.state ? String(location.state.notice) : null
  const counts = deadlineCounts(deadlines, now)

  return (
    <>
      {handed && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-200">
          <Icon name="checkCircle" className="h-4 w-4 shrink-0" />
          {handed}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <StatTile icon="calendar" tone="brand" value={counts.active} label="active deadlines" />
        <StatTile icon="shield" tone="sky" value={counts.official} label="official dates" />
        {counts.overdue > 0 && <StatTile icon="alert" tone="rose" value={counts.overdue} label="overdue" className="col-span-2 sm:col-span-1" />}
      </div>
      <DeadlineList deadlines={deadlines} actions={actions} now={now} personZone={personZone} tasks={tasks} documents={documents} />
      {counts.active > 0 && <DownloadAll deadlines={deadlines} now={now} />}
      <AddOfficialCard profile={profile} deadlines={deadlines} personZone={personZone} now={now} actions={actions} />
      <AddOwnCard personZone={personZone} tasks={tasks} documents={documents} actions={actions} onDirty={onDirty} />
      <LeaveGuard active={adding} />
    </>
  )
}

/** A calendar file of every active deadline (D57): made here, nothing sent anywhere, and no sync. */
function DownloadAll({ deadlines, now }: { deadlines: readonly StoredDeadline[]; now: number }) {
  const active = sortDeadlines(deadlines.filter((d) => d.status === 'active'))
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center">
      <Button variant="secondary" onClick={() => downloadCalendar(ALL_DEADLINES_FILE, calendarText(active, now))} className="w-full shrink-0 sm:w-auto">
        <Icon name="download" className="h-4 w-4" />
        Download all (.ics)
      </Button>
      <p className="text-sm text-slate-600">Calendar apps won’t update from it: download it again after a change.</p>
    </div>
  )
}
