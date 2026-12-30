import { useEffect, useRef } from 'react'
import { Button, ButtonLink, Callout, Card, PageHeader } from '../../components/ui'
import { useNow } from '../../pwa/usePwa'
import { deadlineStore } from '../data/useDeadlines'
import { useDeadlinesSummary } from '../data/useDeadlinesSummary'
import { documentStore } from '../data/useDocuments'
import { useDocumentsSummary } from '../data/useDocumentsSummary'
import { profileFields, PROFILE_MESSAGES, useProfileRecord } from '../data/useProfileRecord'
import { reminderRecordStore, reminderSettingsStore, reminderZone, useReminders } from '../data/useReminders'
import { useRoadmapSummary } from '../data/useRoadmapSummary'
import { useSavedSummary } from '../data/useSavedSummary'
import { PREVIEW_NOTICE } from '../domain/account'
import type { ProfileFields } from '../domain/profile'
import { todayIn, usableTimeZone } from './dashboard/dates'
import { DeadlinesCard } from './dashboard/DeadlinesCard'
import { DetailsCard } from './dashboard/DetailsCard'
import { DocumentsCard } from './dashboard/DocumentsCard'
import { GuidesCard } from './dashboard/GuidesCard'
import { Hero } from './dashboard/Hero'
import { NextStepsCard } from './dashboard/NextStepsCard'
import { OfficialDatesCard } from './dashboard/OfficialDatesCard'
import { LoadingLine } from './dashboard/parts'
import { RemindersCard } from './dashboard/RemindersCard'
import { RoadmapCard } from './dashboard/RoadmapCard'
import { UniversitiesCard } from './dashboard/UniversitiesCard'
import { WorkspaceGate } from './WorkspaceGate'
import { WorkspaceNav } from './WorkspaceNav'

/**
 * The dashboard, "My workspace" (docs/phase-2/stage-2-plan.md §6, stage-3-plan.md §7, stage-4-plan.md §3, PRD §7):
 * built only from the profile, the person's roadmap, documents, deadlines, reminders and saved universities, the app's
 * verified timeline and the Phase 1 guides. It answers where someone is, what to do next, what is due, which official
 * dates are coming and where to continue. There are no made-up tasks, no scores and no percentages.
 */
export function DashboardPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="My workspace" />
      <WorkspaceNav />
      <Callout tone="warn" icon="alert">
        {PREVIEW_NOTICE}
      </Callout>
      <WorkspaceGate>{(user) => <Dashboard uid={user.uid} />}</WorkspaceGate>
    </div>
  )
}

type HeadingProps = Record<string, string | number>

/** Marks what gets focus once a new read after "Try again" answers: the first heading or message shown. */
const FOCUS_AFTER_RETRY = 'data-focus-after-retry'
const FOCUS_PROPS: HeadingProps = { [FOCUS_AFTER_RETRY]: '', tabIndex: -1 }

function Dashboard({ uid }: { uid: string }) {
  const { load, reload, save } = useProfileRecord(uid)
  // Read alongside the profile; each card shows its own loading and error state, so one failure hides nothing else.
  const roadmap = useRoadmapSummary(uid)
  const saved = useSavedSummary(uid)
  // The documents, deadlines and reminder reads start now too, not once the profile is read: their cards need the
  // profile's time zone only to work out what is due. Each read happens once (the shared stores keep what is read).
  useEffect(() => {
    documentStore.ensure(uid)
    deadlineStore.ensure(uid)
    reminderSettingsStore.ensure(uid)
    reminderRecordStore.ensure(uid)
  }, [uid])
  const now = useNow()
  const root = useRef<HTMLDivElement>(null)
  // "Try again" goes away while the profile is read again. When the answer comes, focus moves to its first heading or
  // message, as the account page does when its step changes, so keyboard users don't start again from the top.
  const retried = useRef(false)
  useEffect(() => {
    if (!retried.current || load.state === 'loading') return
    retried.current = false
    root.current?.querySelector<HTMLElement>(`[${FOCUS_AFTER_RETRY}]`)?.focus()
  }, [load.state])

  return (
    <div ref={root} className="space-y-5">
      {load.state === 'loading' && (
        <Card>
          <LoadingLine>Opening your workspace…</LoadingLine>
        </Card>
      )}
      {load.state === 'error' && (
        <Card className="space-y-3">
          <p role="alert" className="text-slate-700 outline-none" {...FOCUS_PROPS}>
            {load.message}
          </p>
          <Button
            onClick={() => {
              retried.current = true
              reload()
            }}
            className="w-full sm:w-auto"
          >
            Try again
          </Button>
        </Card>
      )}
      {load.state === 'missing' && (
        <Card className="space-y-3">
          <p role="status" className="text-slate-700 outline-none" {...FOCUS_PROPS}>
            {PROFILE_MESSAGES.noProfile}
          </p>
          <ButtonLink to="/account" className="w-full sm:w-auto">
            Go to the account page
          </ButtonLink>
        </Card>
      )}
      {load.state === 'loaded' && (
        <Sections uid={uid} fields={profileFields(load.profile)} save={save} now={now} roadmap={roadmap} saved={saved} headingProps={FOCUS_PROPS} />
      )}
    </div>
  )
}

/**
 * The dashboard's sections. On phones one column; on wider screens the roadmap and universities cards, the documents
 * and deadlines cards, and the details and guides, sit side by side. Reminders, documents and deadlines are read here,
 * once the profile gives the time zone their days are counted in; each card shows its own loading and error state.
 */
function Sections({
  uid,
  fields,
  save,
  now,
  roadmap,
  saved,
  headingProps,
}: {
  uid: string
  fields: ProfileFields
  save: ReturnType<typeof useProfileRecord>['save']
  now: Date
  roadmap: ReturnType<typeof useRoadmapSummary>
  saved: ReturnType<typeof useSavedSummary>
  headingProps: HeadingProps
}) {
  const records = {
    roadmap: roadmap.load.state === 'loaded' ? roadmap.load.summary : null,
    saved: saved.load.state === 'loaded' ? saved.load.summary : null,
  }
  const today = todayIn(now, usableTimeZone(fields.timezone))
  const zone = reminderZone(fields.timezone)
  const reminders = useReminders(uid, zone)
  const documents = useDocumentsSummary(uid, zone)
  const deadlines = useDeadlinesSummary(uid, zone)
  return (
    <>
      <Hero fields={fields} now={now} roadmap={roadmap.load} reminders={reminders.load} headingProps={headingProps} />
      <NextStepsCard fields={fields} save={save} records={records} today={today} />
      <RemindersCard load={reminders.load} reload={reminders.reload} />
      <OfficialDatesCard fields={fields} now={now} />
      <div className="grid gap-5 md:grid-cols-2">
        <RoadmapCard fields={fields} load={roadmap.load} reload={roadmap.reload} today={today} />
        <UniversitiesCard load={saved.load} reload={saved.reload} />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <DocumentsCard load={documents.load} reload={documents.reload} />
        <DeadlinesCard load={deadlines.load} reload={deadlines.reload} />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <DetailsCard fields={fields} />
        <GuidesCard />
      </div>
    </>
  )
}
