import { useEffect, useRef } from 'react'
import { isAvailable, NAV_SECTIONS, type NavPage } from '../../app/nav'
import { Button, ButtonLink, Callout, Card, LinkRow, PageHeader } from '../../components/ui'
import { useNow } from '../../pwa/usePwa'
import { profileFields, PROFILE_MESSAGES, useProfileRecord } from '../data/useProfileRecord'
import { PREVIEW_NOTICE } from '../domain/account'
import type { ProfileFields } from '../domain/profile'
import { EDITABLE_FIELDS, FIELD_LABELS, filledDetails, valueLabel } from '../domain/profileView'
import { NextStepsCard } from './dashboard/NextStepsCard'
import { OfficialDatesCard } from './dashboard/OfficialDatesCard'
import { SectionCard, TextLink } from './dashboard/parts'
import { WorkspaceGate } from './WorkspaceGate'

/**
 * The dashboard, "My workspace" (docs/phase-2/stage-2-plan.md §6, PRD §7): built only from the profile, the app's
 * verified timeline and the Phase 1 guides. It answers where someone is, what to do next, which official dates are
 * coming and where to continue. There are no made-up tasks, no scores and no percentages.
 */
export function DashboardPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="My workspace" />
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
          <p role="status" className="text-slate-700">
            Opening your workspace…
          </p>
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
      {load.state === 'loaded' && <Sections fields={profileFields(load.profile)} save={save} now={now} headingProps={FOCUS_PROPS} />}
    </div>
  )
}

function Sections({
  fields,
  save,
  now,
  headingProps,
}: {
  fields: ProfileFields
  save: ReturnType<typeof useProfileRecord>['save']
  now: Date
  headingProps: HeadingProps
}) {
  return (
    <>
      <Welcome fields={fields} headingProps={headingProps} />
      <NextStepsCard fields={fields} save={save} />
      <OfficialDatesCard fields={fields} now={now} />
      <Details fields={fields} />
      <Guides />
    </>
  )
}

/** The plan details shown at the top, in this order, when filled in. */
const PLAN_CHIPS = ['intendedYear', 'programme', 'intendedLevel', 'track', 'stage'] as const

function Welcome({ fields, headingProps }: { fields: ProfileFields; headingProps: HeadingProps }) {
  const chips = PLAN_CHIPS.flatMap((field) => {
    const label = valueLabel(field, fields)
    return label === null ? [] : [{ field, label }]
  })
  return (
    <SectionCard title={fields.displayName ? `Hello, ${fields.displayName}` : 'Your GKS plan'} headingProps={headingProps}>
      {chips.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {chips.map((c) => (
            <li key={c.field}>
              <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-800 ring-1 ring-inset ring-brand-200">
                <span className="sr-only">{FIELD_LABELS[c.field]}: </span>
                {c.label}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-slate-700">Add your programme, GKS year and stage to see dates and guides for you.</p>
      )}
      <ButtonLink to="/workspace/profile" variant="secondary" className="w-full sm:w-auto">
        Edit profile
      </ButtonLink>
    </SectionCard>
  )
}

/** How many details are filled in: a count, never a score (PRD §6.4). */
function Details({ fields }: { fields: ProfileFields }) {
  const { filled, missing } = filledDetails(fields)
  return (
    <SectionCard title="Your details">
      <div>
        <p className="text-slate-700">
          {filled.length} of {EDITABLE_FIELDS.length} details filled in
        </p>
        <TextLink to="/workspace/profile">{missing.length > 0 ? 'Fill in more' : 'Edit profile'}</TextLink>
      </div>
    </SectionCard>
  )
}

/** Phase 1 tools to continue in, named and described as in the navigation so the two stay the same. */
const GUIDE_PATHS = ['/timeline', '/checklist', '/documents', '/universities', '/eligibility']

function Guides() {
  const pages = NAV_SECTIONS.flatMap((s) => s.pages)
  const guides = GUIDE_PATHS.flatMap((to) => pages.find((p) => p.to === to) ?? []).filter((p: NavPage) => isAvailable(p.to))
  return (
    <SectionCard title="Continue in the guides">
      <ul className="-mx-2 divide-y divide-slate-100">
        {guides.map((p) => (
          <li key={p.to}>
            <LinkRow to={p.to} icon={p.icon} title={p.title} description={p.description} />
          </li>
        ))}
      </ul>
      {/* True until Stage 6 moves these marks into the account. */}
      <p className="text-sm text-slate-600">Your checklist and document marks are still saved only on this device.</p>
    </SectionCard>
  )
}
