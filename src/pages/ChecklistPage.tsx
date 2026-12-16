import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { EventStatusBadge, EventTime } from '../components/EventTime'
import { Icon } from '../components/Icon'
import { REQUIREMENT_HINTS, REQUIREMENT_LABELS } from '../components/labels'
import { NextStep } from '../components/NextStep'
import { RequirementBadge, StatusControl } from '../components/progress'
import { CheckedOn, Sources, TrustBadge, YearBadge } from '../components/trust'
import { GksuBasisNotices } from '../components/notices'
import { Badge, Card, PageHeader, Segmented } from '../components/ui'
import { cx } from '../components/cx'
import { Fold } from '../components/fold'
import { plural } from '../components/foldCounts'
import { LAST_VERIFIED, NOT_VERIFIED_MESSAGE } from '../content/config'
import { CHECKLIST_CATEGORIES, GKSU_2027_CHECKLIST } from '../content/gksu-2027/checklist'
import { getDocument } from '../content/gksu-2027/documents'
import { GKSU_2027_TIMELINE } from '../content/gksu-2027/timeline'
import type { ChecklistItem, ChecklistRequirement, LevelId, TrackId } from '../content/model'
import { ROADMAP } from '../content/roadmap'
import { applies, audienceLabels, audienceOf, requirementFor, summarize, type Audience } from '../domain/checklist'
import { eventStatus } from '../domain/dates'
import { useNow } from '../pwa/usePwa'
import { useProfile, useStatuses } from '../storage/hooks'
import type { CountryChoice, ProgressStatus } from '../storage/schema'

const ITEMS = new Map(GKSU_2027_CHECKLIST.map((i) => [i.id, i]))
const EVENTS = new Map(GKSU_2027_TIMELINE.map((e) => [e.id, e]))

/** Order of the legend: the PRD §6.7 statuses, with "optional" after "conditional". */
const LEGEND: ChecklistRequirement[] = ['required', 'conditional', 'optional', 'recommended', 'not-applicable', 'needs-verification']

type Show = 'all' | 'open' | 'done'

function matchesShow(status: ProgressStatus, show: Show): boolean {
  if (show === 'all') return true
  if (show === 'done') return status === 'done'
  return status === 'todo' || status === 'in-progress'
}

/** Why an item does not apply, in the user's terms. */
function notApplicableReason(item: ChecklistItem, a: Audience): string {
  const to = item.appliesTo ?? {}
  if (to.tracks && a.track !== 'undecided' && !to.tracks.includes(a.track)) return a.track === 'embassy' ? 'You chose the Embassy Track.' : 'You chose the University Track.'
  if (to.levels && a.level && !to.levels.includes(a.level)) return a.level === 'associate' ? 'You chose an associate degree.' : 'You chose a bachelor’s degree.'
  if (to.countries && a.country !== null && (a.country === 'other' || !to.countries.includes(a.country))) return 'You chose a country other than India.'
  return 'It does not match your choices.'
}

function ItemCard({ item, audience, status, onStatus, now }: { item: ChecklistItem; audience: Audience; status: ProgressStatus; onStatus: (s: ProgressStatus) => void; now: Date }) {
  const requirement = requirementFor(item, audience)
  const applicable = requirement !== 'not-applicable'
  const doc = item.documentId ? getDocument(item.documentId) : undefined
  const event = item.eventId ? EVENTS.get(item.eventId) : undefined
  const deps = (item.dependencies ?? []).map((id) => ITEMS.get(id)).filter((d): d is ChecklistItem => !!d)
  const showTrust = item.trust !== 'official' || item.requirement === 'recommended'
  return (
    <li id={`item-${item.id}`} className={cx('scroll-mt-20 rounded-xl border bg-white p-3', status === 'done' ? 'border-emerald-200 bg-emerald-50/30' : 'border-slate-200')}>
      <div className="flex items-start gap-2">
        <span className={cx('mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full', STATUS_DOT[status])} aria-hidden="true">
          {status === 'done' && <Icon name="check" className="h-4 w-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug text-slate-900">{item.title}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <RequirementBadge requirement={requirement} />
            {showTrust && <TrustBadge trust={item.trust} />}
            {audienceLabels(item.appliesTo).map((l) => (
              <Badge key={l}>{l}</Badge>
            ))}
          </div>
        </div>
      </div>

      {doc && (
        <Link to={`/documents/${doc.id}`} className="mt-1 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-brand-700 underline underline-offset-2">
          <Icon name="doc" className="h-4 w-4 shrink-0" />
          Document Guide: {doc.name}
        </Link>
      )}

      <details className="group/item mt-1 text-sm">
        <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 font-medium text-slate-700 hover:text-slate-900 [&::-webkit-details-marker]:hidden">
          Details
          {event && <span className="font-normal text-slate-600">· official date</span>}
          <Icon name="chevronDown" className="h-4 w-4 transition group-open/item:rotate-180" />
        </summary>
        <div className="mt-1 space-y-2">
          <p className="leading-relaxed text-slate-700">{item.description}</p>
          {item.condition && (
            <p className="leading-relaxed text-slate-700">
              <span className="font-medium text-slate-900">When: </span>
              {item.condition}
            </p>
          )}
          {event && (
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="font-medium text-slate-900">Official date (2027 GKS-U): {event.title}</p>
              <EventTime date={event.date} />
              <div className="mt-1">
                <EventStatusBadge status={eventStatus(event.date, now)} date={event.date} now={now} />
              </div>
            </div>
          )}
          {deps.length > 0 && (
            <ul className="space-y-1">
              {deps.map((d) => (
                <li key={d.id} className="text-slate-700">
                  Do first:{' '}
                  <Link to={`/checklist#item-${d.id}`} className="font-medium text-brand-700 underline underline-offset-2">
                    {d.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {item.requirementIds && item.requirementIds.length > 0 && <p className="text-xs text-slate-500">Ref. {item.requirementIds.join(', ')}</p>}
          <Sources ids={item.sourceIds} />
        </div>
      </details>
      {item.requirement === 'needs-verification' && <p className="mt-1 text-sm font-medium text-amber-900">{NOT_VERIFIED_MESSAGE}</p>}

      {applicable ? (
        <StatusControl label={`Your status for “${item.title}”`} value={status} onChange={onStatus} />
      ) : (
        <p className="mt-2 text-xs text-slate-600">{notApplicableReason(item, audience)} Change your choices above to include it.</p>
      )}
    </li>
  )
}

/** The round mark before an item: empty for to do, filled as it moves on. */
const STATUS_DOT: Record<ProgressStatus, string> = {
  todo: 'ring-2 ring-inset ring-slate-300',
  'in-progress': 'bg-amber-100 ring-2 ring-inset ring-amber-400',
  done: 'bg-emerald-600 text-white',
  na: 'bg-slate-200',
}

function Choices() {
  const [profile, setProfile] = useProfile()
  const level = profile.level === 'associate' || profile.level === 'bachelor' ? profile.level : 'unset'
  return (
    <Card>
      <h2 className="text-lg font-semibold text-slate-900">Tailor the list</h2>
      <p className="mt-1 text-sm text-slate-600">Items for another track, degree or country are set aside. Saved on this device only.</p>
      <details className="mt-1 text-sm text-slate-600">
        <summary className="min-h-10 cursor-pointer py-2 font-medium text-brand-700">While nothing is chosen</summary>
        <p className="leading-relaxed">Every item is shown, with a label saying whom it is for. Items set aside are marked “Not applicable” and kept at the end of each category.</p>
      </details>
      <div className="mt-3 space-y-3">
        <div>
          <p className="mb-1 text-sm font-medium text-slate-900">Track</p>
          <Segmented<TrackId | 'undecided'>
            label="Track"
            value={profile.track}
            onChange={(track) => setProfile({ track })}
            options={[
              { value: 'embassy', label: 'Embassy' },
              { value: 'university', label: 'University' },
              { value: 'undecided', label: 'Not decided' },
            ]}
          />
        </div>
        {profile.program !== 'gks-g' && (
          <div>
            <p className="mb-1 text-sm font-medium text-slate-900">Degree</p>
            <Segmented<Extract<LevelId, 'bachelor' | 'associate'> | 'unset'>
              label="Degree"
              value={level}
              onChange={(v) => setProfile(v === 'unset' ? { level: null } : { level: v, program: 'gks-u' })}
              options={[
                { value: 'bachelor', label: 'Bachelor’s' },
                { value: 'associate', label: 'Associate' },
                { value: 'unset', label: 'Not decided' },
              ]}
            />
          </div>
        )}
        <div>
          <p className="mb-1 text-sm font-medium text-slate-900">Country</p>
          <Segmented<CountryChoice | 'unset'>
            label="Country"
            value={profile.country ?? 'unset'}
            onChange={(v) => setProfile({ country: v === 'unset' ? null : v })}
            options={[
              { value: 'IN', label: 'India' },
              { value: 'other', label: 'Another' },
              { value: 'unset', label: 'Not set' },
            ]}
          />
        </div>
      </div>
    </Card>
  )
}

/** A thin bar for "done of total". */
function ProgressBar({ done, total, label, className }: { done: number; total: number; label: string; className?: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <span role="img" aria-label={label} className={cx('mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-slate-100', className)}>
      <span className="block h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
    </span>
  )
}

/** Shown when the list is limited to one roadmap stage (from the Roadmap or Start Here). */
function StageFilterBanner({ title, number, id, count }: { title: string; number: number; id: string; count: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-brand-50 p-3 text-sm text-brand-900 ring-1 ring-inset ring-brand-200">
      <p className="min-w-0 flex-1">
        Showing the {count} {count === 1 ? 'item' : 'items'} for{' '}
        <Link to={`/roadmap#${id}`} className="font-semibold underline underline-offset-2">
          stage {number}, {title}
        </Link>
        .
      </p>
      <Link to="/checklist" className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline underline-offset-2">
        Show all items
      </Link>
    </div>
  )
}

export function ChecklistPage() {
  const [profile] = useProfile()
  const [statuses, setStatus] = useStatuses('checklist')
  const [params] = useSearchParams()
  const [show, setShow] = useState<Show>('all')
  const now = useNow()
  const audience = audienceOf(profile)

  const stageParam = params.get('stage')
  const stageIndex = ROADMAP.findIndex((s) => s.id === stageParam)
  const stage = stageIndex >= 0 ? ROADMAP[stageIndex] : null
  const scope = stage ? GKSU_2027_CHECKLIST.filter((i) => i.stage === stage.id) : GKSU_2027_CHECKLIST
  const summary = summarize(scope, statuses, audience)

  const sections = CHECKLIST_CATEGORIES.map((c) => {
    const items = scope.filter((i) => i.category === c.id)
    const applicable = items.filter((i) => applies(i.appliesTo, audience))
    const shown = applicable.filter((i) => matchesShow(statuses[i.id] ?? 'todo', show))
    const setAside = items.filter((i) => !applies(i.appliesTo, audience))
    const done = applicable.filter((i) => statuses[i.id] === 'done').length
    return { ...c, items, applicable, shown, setAside, done }
  }).filter((s) => s.items.length > 0 && (show === 'all' || s.shown.length > 0))

  return (
    <div className="space-y-5">
      <PageHeader
        title="Master Checklist"
        intro="Everything to prepare, from eligibility to arrival in Korea, in 17 categories. Each item says whether it is required for you, links to its official source, and lets you mark where you are."
        meta={
          <>
            <YearBadge label="2027 GKS-U" />
            <CheckedOn date={LAST_VERIFIED} />
          </>
        }
      />

      <GksuBasisNotices program={profile.program} subject="checklist" />

      <Choices />

      <Card>
        <h2 className="text-lg font-semibold text-slate-900">{stage ? `Progress in stage ${stageIndex + 1}` : 'Your progress'}</h2>
        {summary.required > 0 ? (
          <>
            <p className="mt-1 text-slate-800">
              <span className="text-2xl font-bold text-slate-900">
                {summary.requiredDone} of {summary.required}
              </span>{' '}
              required items marked done
            </p>
            <ProgressBar done={summary.requiredDone} total={summary.required} label={`${summary.requiredDone} of ${summary.required} required items marked done`} className="h-2.5" />
          </>
        ) : (
          <p className="mt-1 text-slate-800">No item here is required of every applicant it applies to.</p>
        )}
        <p className="mt-1 text-sm text-slate-600">
          In total: {summary.done} marked done, {summary.started} started.
        </p>
        <details className="mt-2 text-sm text-slate-600">
          <summary className="min-h-11 cursor-pointer py-2 font-medium text-brand-700">How this is counted</summary>
          <p className="leading-relaxed">
            The count includes only Required items that apply to your choices; while you have not chosen a track, items for both tracks are counted. Items you mark
            “Doesn’t apply” are left out. Conditional, optional and recommended items depend on your situation, so they are not counted. It is a count of what you marked, not a score: the app does not check your documents or estimate your
            chances.
          </p>
        </details>
      </Card>

      {stage && <StageFilterBanner title={stage.title} number={stageIndex + 1} id={stage.id} count={scope.length} />}

      <Card>
        <p className="mb-1 text-sm font-medium text-slate-900">Show</p>
        <Segmented<Show>
          label="Show"
          value={show}
          onChange={setShow}
          options={[
            { value: 'all', label: 'All items' },
            { value: 'open', label: 'Not done' },
            { value: 'done', label: 'Done' },
          ]}
        />
        <details className="mt-3 text-sm text-slate-600">
          <summary className="min-h-11 cursor-pointer py-2 font-medium text-brand-700">What the labels mean</summary>
          <dl className="space-y-2">
            {LEGEND.map((r) => (
              <div key={r}>
                <dt className="inline">
                  <RequirementBadge requirement={r} />
                </dt>{' '}
                <dd className="inline">{REQUIREMENT_HINTS[r]}</dd>
              </div>
            ))}
            <div>
              <dt className="inline">
                <TrustBadge trust="platform-guidance" />
              </dt>{' '}
              <dd className="inline">Our advice, not an official rule. Every other item restates the official guideline or notice it cites.</dd>
            </div>
          </dl>
        </details>
      </Card>

      {sections.length === 0 && (
        <Card>
          <p className="text-sm text-slate-700">
            {scope.length === 0 ? 'No checklist items belong to this stage.' : `No items here are marked ${show === 'done' ? 'done' : 'as not done'}.`}
          </p>
        </Card>
      )}

      <div className="space-y-3">
        {sections.map((s) => (
          <Fold
            key={s.id}
            id={s.id}
            title={s.title}
            open={!!stage}
            hint={`${plural(s.applicable.length, 'item')} for you · ${s.done} marked done`}
            meta={<ProgressBar done={s.done} total={s.applicable.length} label={`${s.title}: ${s.done} of ${s.applicable.length} marked done`} />}
          >
            {s.shown.length > 0 ? (
              <ul className="space-y-2.5">
                {s.shown.map((i) => (
                  <ItemCard key={i.id} item={i} audience={audience} status={statuses[i.id] ?? 'todo'} onStatus={(st) => setStatus(i.id, st)} now={now} />
                ))}
              </ul>
            ) : (
              show === 'all' && <p className="text-sm text-slate-600">None of these items apply to your choices.</p>
            )}
            {show === 'all' && s.setAside.length > 0 && (
              <details className="rounded-2xl border border-dashed border-slate-300 p-3">
                <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-slate-700">
                  {REQUIREMENT_LABELS['not-applicable']} to your choices ({s.setAside.length})
                </summary>
                <ul className="mt-2 space-y-2.5">
                  {s.setAside.map((i) => (
                    <ItemCard key={i.id} item={i} audience={audience} status={statuses[i.id] ?? 'todo'} onStatus={(st) => setStatus(i.id, st)} now={now} />
                  ))}
                </ul>
              </details>
            )}
          </Fold>
        ))}
      </div>

      <NextStep to="/documents" label="Open the Document Guide" description="What each document is, who issues it, and how to authenticate it." />
    </div>
  )
}
