import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { EventStatusBadge, EventTime } from '../components/EventTime'
import { Icon } from '../components/Icon'
import { REQUIREMENT_HINTS, REQUIREMENT_LABELS } from '../components/labels'
import { NextStep } from '../components/NextStep'
import { RequirementBadge, StatusControl } from '../components/progress'
import { CheckedOn, GksuBasisNotices, Sources, TrustBadge, YearBadge } from '../components/trust'
import { Badge, Card, PageHeader, Segmented } from '../components/ui'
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
    <li id={`item-${item.id}`} className="scroll-mt-20">
      <Card as="article" className={status === 'done' ? 'border-emerald-200' : undefined}>
        <div className="flex flex-wrap items-center gap-1">
          <RequirementBadge requirement={requirement} />
          {showTrust && <TrustBadge trust={item.trust} />}
          {audienceLabels(item.appliesTo).map((l) => (
            <Badge key={l}>{l}</Badge>
          ))}
        </div>
        <h3 className="mt-2 font-semibold text-slate-900">{item.title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">{item.description}</p>
        {item.condition && (
          <p className="mt-1 text-sm leading-relaxed text-slate-700">
            <span className="font-medium text-slate-900">When: </span>
            {item.condition}
          </p>
        )}
        {item.requirement === 'needs-verification' && <p className="mt-2 text-sm font-medium text-amber-900">{NOT_VERIFIED_MESSAGE}</p>}

        {event && (
          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm">
            <p className="font-medium text-slate-900">Official date (2027 GKS-U): {event.title}</p>
            <EventTime date={event.date} />
            <div className="mt-1">
              <EventStatusBadge status={eventStatus(event.date, now)} date={event.date} now={now} />
            </div>
          </div>
        )}

        {(doc || deps.length > 0) && (
          <ul className="mt-3 space-y-1 text-sm">
            {doc && (
              <li>
                <Link to={`/documents/${doc.id}`} className="inline-flex min-h-9 items-center gap-1 font-medium text-brand-700 underline underline-offset-2">
                  <Icon name="doc" className="h-4 w-4 shrink-0" />
                  Document Guide: {doc.name}
                </Link>
              </li>
            )}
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

        {item.requirementIds && item.requirementIds.length > 0 && <p className="mt-2 text-xs text-slate-500">Ref. {item.requirementIds.join(', ')}</p>}
        <Sources ids={item.sourceIds} />

        {applicable ? (
          <StatusControl label={`Your status for “${item.title}”`} value={status} onChange={onStatus} />
        ) : (
          <p className="mt-2 text-xs text-slate-600">{notApplicableReason(item, audience)} Change your choices above to include it.</p>
        )}
      </Card>
    </li>
  )
}

function Choices() {
  const [profile, setProfile] = useProfile()
  const level = profile.level === 'associate' || profile.level === 'bachelor' ? profile.level : 'unset'
  return (
    <Card>
      <h2 className="text-lg font-semibold text-slate-900">Tailor the list</h2>
      <p className="mt-1 text-sm text-slate-600">
        Items for another track, degree or country are set aside as “Not applicable”. While a choice is not made, every item is shown with a label saying whom it is
        for. Saved on this device only.
      </p>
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
          <p className="mt-1 text-slate-800">
            <span className="text-2xl font-bold text-slate-900">
              {summary.requiredDone} of {summary.required}
            </span>{' '}
            required items marked done
          </p>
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
        {sections.length > 0 && (
          <nav aria-label="Categories" className="mt-3">
            <ul className="flex flex-wrap gap-1.5">
              {sections.map((s) => (
                <li key={s.id}>
                  <Link
                    to={{ hash: `#${s.id}` }}
                    className="inline-flex min-h-9 items-center rounded-full bg-slate-100 px-3 text-xs font-medium text-slate-700 hover:bg-slate-200"
                  >
                    {s.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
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

      {sections.map((s) => (
        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-20">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
            <h2 id={`${s.id}-title`} className="text-lg font-semibold text-slate-900">
              {s.title}
            </h2>
            <p className="text-xs text-slate-500">
              {s.applicable.length} {s.applicable.length === 1 ? 'item' : 'items'} for you · {s.done} marked done
            </p>
          </div>
          {s.shown.length > 0 ? (
            <ul className="space-y-3">
              {s.shown.map((i) => (
                <ItemCard key={i.id} item={i} audience={audience} status={statuses[i.id] ?? 'todo'} onStatus={(st) => setStatus(i.id, st)} now={now} />
              ))}
            </ul>
          ) : (
            show === 'all' && <p className="text-sm text-slate-600">None of these items apply to your choices.</p>
          )}
          {show === 'all' && s.setAside.length > 0 && (
            <details className="mt-3 rounded-2xl border border-dashed border-slate-300 p-3">
              <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-slate-700">
                {REQUIREMENT_LABELS['not-applicable']} to your choices ({s.setAside.length})
              </summary>
              <ul className="mt-2 space-y-3">
                {s.setAside.map((i) => (
                  <ItemCard key={i.id} item={i} audience={audience} status={statuses[i.id] ?? 'todo'} onStatus={(st) => setStatus(i.id, st)} now={now} />
                ))}
              </ul>
            </details>
          )}
        </section>
      ))}

      <NextStep to="/documents" label="Open the Document Guide" description="What each document is, who issues it, and how to authenticate it." />
    </div>
  )
}
