import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { UniversityContactBlock } from '../components/contacts'
import { DepartmentItem, LinkifiedText, OverviewContactBlock, PhoneLinks, PlanDetails, ProgrammeBadges, UniversityLinks, WebLink } from '../components/explorer'
import { Icon } from '../components/Icon'
import { Fold } from '../components/fold'
import { plural } from '../components/foldCounts'
import { NextStep } from '../components/NextStep'
import { CheckedOn, RequirementItem, Sources, TrustBadge, YearBadge } from '../components/trust'
import { useDepartments } from '../components/useDepartments'
import { Button, ButtonLink, Callout, Card, ExternalLink, KeyValue, PageHeader, SearchField } from '../components/ui'
import { APP_NAME } from '../content/config'
import { overviewContactsFor } from '../content/gksu-2027/overview-contacts'
import { contactsFor } from '../content/gksu-2027/university-contacts'
import { GKSU_2027_REQUIREMENTS } from '../content/gksu-2027/requirements'
import { UNIVERSITY_TRACK_PLANS_2027, UNIVERSITY_TRACK_PROGRAMME_LABELS, type UniversityTrackPlan } from '../content/gksu-2027/university-track-plans'
import { getSource } from '../content/sources'
import { getUniversity, UNIVERSITY_DATA, type ProgrammeKey, type UniversityRecord } from '../content/universities'
import { formatDay } from '../domain/dates'
import { campusList, departmentsOf, haystackOf, matchesAll, PROGRAMME_ORDER, regionsText, searchTokens, urlUseCounts } from '../domain/explorer'

// Save to My universities (Phase 2, docs/phase-2/stage-3-plan.md D32): only in builds with accounts. The test is
// written out here on import.meta.env, as in src/app/routes.tsx (see the comment there), so a build without the
// settings drops the import() and has no account code.
const SaveToggle =
  import.meta.env.VITE_FIREBASE_API_KEY?.trim() &&
  import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() &&
  import.meta.env.VITE_FIREBASE_APP_ID?.trim()
    ? lazy(() => import('../workspace/save/SaveToggle').then((m) => ({ default: m.SaveToggle })))
    : null

const PROGRAMME_HEADINGS: Record<ProgrammeKey, string> = {
  embassy: 'Embassy Track',
  uic: 'University Track: UIC',
  associate: 'University Track: Associate Degree',
}

/** What each programme means for choosing this institution (guideline §I and §IV). */
function programmeNotes(u: UniversityRecord): string[] {
  const notes: string[] = []
  if (u.embassyType === 'A')
    notes.push(
      'Embassy Track, Type A: General and Overseas Koreans & Adoptees applicants can choose it as one of up to three universities, at least one of which must be Type B. R-GKS applicants cannot choose it.',
    )
  if (u.embassyType === 'B')
    notes.push(
      'Embassy Track, Type B (regional): it can be any of up to three choices; at least one choice must be a Type B university, and it goes in Choice 1 on Form 1. R-GKS applicants choose up to two Type B universities.',
    )
  if (u.uic)
    notes.push(
      `University Track, UIC (${u.uic === 'bachelor' ? 'bachelor’s degree' : 'associate degree'}): apply to the university itself, for one of its listed UIC departments. One university and one department only.`,
    )
  if (u.associate) notes.push('University Track, Associate Degree: apply to the institution itself, for one of its listed departments. One institution and one department only.')
  return notes
}

/** Download link of the zip file a source file came from (S6 lists them in the same order as the dataset). */
function zipUrl(zip: string): string | undefined {
  const i = UNIVERSITY_DATA.sourceAttachments.indexOf(zip)
  return i >= 0 ? getSource('S6').files?.[i]?.url : undefined
}

function NotFound() {
  return (
    <div className="space-y-5">
      <PageHeader title="University not found" back={{ to: '/universities', label: 'University Explorer' }} />
      <Card>
        <p className="text-sm text-slate-700">
          This institution is not in the 2027 University Information files, or the link is mistyped. Only institutions in the official files are listed.
        </p>
        <div className="mt-3">
          <ButtonLink to="/universities">Open the University Explorer</ButtonLink>
        </div>
      </Card>
    </div>
  )
}

function PlanContacts({ plan }: { plan: UniversityTrackPlan }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
      <p className="text-xs font-medium text-slate-500">University Track plan · {UNIVERSITY_TRACK_PROGRAMME_LABELS[plan.programme]}</p>
      <ul className="mt-2 space-y-2 text-sm">
        <li className="flex gap-2">
          <Icon name="phone" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="sr-only">Phone:</span>
          <PhoneLinks printed={plan.phone} />
        </li>
        {plan.emails.map((e) => (
          <li key={e} className="flex gap-2">
            <Icon name="mail" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="sr-only">E-mail:</span>
            <a href={`mailto:${e}`} className="break-all font-medium text-brand-700 underline underline-offset-2">
              {e}
            </a>
          </li>
        ))}
        <li className="flex gap-2">
          <Icon name="map" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="min-w-0">
            <span className="block text-xs text-slate-500">Documents were sent to</span>
            {plan.postalAddress.map((line, i) => (
              <LinkifiedText key={i} text={line} className="block text-slate-800" />
            ))}
          </span>
        </li>
        {plan.callUrls.map((url) => (
          <li key={url} className="flex gap-2">
            <Icon name="link" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="min-w-0">
              <span className="block text-xs text-slate-500">The university’s 2027 call</span>
              <WebLink url={url} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Departments({ u }: { u: UniversityRecord }) {
  const state = useDepartments()
  const { hash } = useLocation()
  const [query, setQuery] = useState('')
  const tokens = useMemo(() => searchTokens(query), [query])
  const ready = state.status === 'ready'
  const groups = useMemo(() => (state.status === 'ready' ? departmentsOf(state.data.departments, u.id) : {}), [state, u.id])
  const urlUse = useMemo(() => (state.status === 'ready' ? urlUseCounts(state.data.departments) : undefined), [state])
  const total = PROGRAMME_ORDER.reduce((n, p) => n + (groups[p]?.length ?? 0), 0)

  // Open and scroll to a department named in the address (#dept-…) once the list has loaded.
  useEffect(() => {
    if (!ready || !hash.startsWith('#dept-')) return
    const el = document.getElementById(decodeURIComponent(hash.slice(1)))
    if (el instanceof HTMLDetailsElement) {
      el.open = true
      el.scrollIntoView({ block: 'start' })
    }
  }, [ready, hash])

  if (state.status === 'loading')
    return (
      <p className="text-sm text-slate-600" role="status">
        Loading the department lists…
      </p>
    )
  if (state.status === 'error')
    return (
      <Callout tone="warn" icon="alert" title="The department lists could not be loaded">
        <p>Check your connection and try again. Once loaded, they also work offline.</p>
        <div className="mt-2">
          <Button variant="secondary" onClick={state.retry}>
            Try again
          </Button>
        </div>
      </Callout>
    )

  const sections = PROGRAMME_ORDER.filter((p) => groups[p]?.length).map((p) => {
    const all = groups[p] ?? []
    return { programme: p, all, list: tokens.length ? all.filter((d) => matchesAll(haystackOf(d.nameEn, d.nameKo, d.college), tokens)) : all }
  })
  const shown = sections.reduce((n, s) => n + s.list.length, 0)

  return (
    <div className="space-y-4">
      {total > 8 && <SearchField id="dept-filter" label="Find a department here" value={query} onChange={setQuery} placeholder="Name in English or Korean" />}
      {tokens.length > 0 && (
        <p className="text-sm text-slate-700" role="status">
          {shown === 0 ? 'No department here matches. The files list only these departments for GKS scholars.' : `${shown} of ${total} departments`}
        </p>
      )}
      {sections.map(({ programme, all, list }) =>
        list.length === 0 ? null : (
          <div key={programme}>
            <h3 className="mb-2 font-semibold text-slate-900">
              {programme === 'embassy' && u.embassyType ? `${PROGRAMME_HEADINGS.embassy} (Type ${u.embassyType})` : PROGRAMME_HEADINGS[programme]}{' '}
              <span className="font-normal text-slate-500">· {all.length}</span>
            </h3>
            <ul className="space-y-2">
              {list.map((d) => (
                <li key={d.id}>
                  <DepartmentItem d={d} checks={state.checks} urlUse={urlUse} />
                </li>
              ))}
            </ul>
          </div>
        ),
      )}
      {state.checks && (
        <p className="text-xs leading-relaxed text-slate-500">
          Every web address in the department lists was opened on {formatDay(state.checks.checked, 'en-GB')} from our research environment;{' '}
          {state.checks.opened} of {state.checks.addresses} opened. A note under an address says what happened when it did not.
        </p>
      )}
    </div>
  )
}

function UniversityProfile({ u }: { u: UniversityRecord }) {
  useEffect(() => {
    document.title = `${u.nameEn} · ${APP_NAME}`
  }, [u])
  const contacts = contactsFor(u.id)
  const overview = overviewContactsFor(u.id)
  const plans = UNIVERSITY_TRACK_PLANS_2027.filter((p) => p.universityId === u.id)
  const choosing = GKSU_2027_REQUIREMENTS.filter((r) => ['U-A03', 'U-A04', 'U-A07', 'U-A08'].includes(r.id) && (u.embassyType || !['U-A03', 'U-A08'].includes(r.id)))

  return (
    <>
      <PageHeader
        title={u.nameEn}
        back={{ to: '/universities', label: 'University Explorer' }}
        intro={
          <>
            <span className="block" lang="ko">
              {u.nameKo}
            </span>
            {u.nameInGuideline && <span className="mt-1 block text-sm">Named in the guideline as “{u.nameInGuideline}”.</span>}
          </>
        }
        meta={
          <>
            <TrustBadge trust="official" />
            <YearBadge label="2027 GKS-U" />
            <CheckedOn date={UNIVERSITY_DATA.lastVerified} />
          </>
        }
      />
      {SaveToggle && (
        <Suspense fallback={null}>
          <SaveToggle target={{ kind: 'university', universityId: u.id, applicationYear: UNIVERSITY_DATA.programYear }} className="-mt-2 mb-5" />
        </Suspense>
      )}

      <div className="space-y-5">
        <div className="space-y-3">
        <Fold id="overview" icon="school" open title="Overview" hint="Programmes, campus, region, departments and websites.">
          <KeyValue
            rows={[
              {
                label: 'GKS programmes',
                value: (
                  <span className="block space-y-2">
                    <ProgrammeBadges u={u} />
                    {programmeNotes(u).map((n) => (
                      <span key={n} className="block text-slate-700">
                        {n}
                      </span>
                    ))}
                  </span>
                ),
              },
              { label: campusList(u).length > 1 ? 'Campuses' : 'Campus', value: campusList(u).join(' · ') },
              { label: 'Region', value: regionsText(u) },
              {
                label: 'Departments listed',
                value: (
                  <span className="flex flex-col gap-1">
                    {PROGRAMME_ORDER.filter((p) => u.departmentCounts[p]).map((p) => (
                      <span key={p}>
                        {PROGRAMME_HEADINGS[p]}: {u.departmentCounts[p]}
                      </span>
                    ))}
                  </span>
                ),
              },
              {
                label: u.links.length > 1 ? 'Websites' : 'Website',
                value: (
                  <span className="block">
                    <UniversityLinks u={u} />
                    {u.linkNote && <span className="mt-1 block text-xs leading-relaxed text-slate-500">Note: {u.linkNote}</span>}
                  </span>
                ),
              },
              ...(u.notes?.length ? [{ label: 'From the file', value: u.notes.join(' ') }] : []),
            ]}
          />
          <Sources ids={['S6', 'S1', 'S5']} />
          <Link to="/tracks" className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
            How the two tracks differ
            <Icon name="chevronRight" className="h-4 w-4" />
          </Link>
        </Fold>

        <Fold id="contacts" icon="mail" title="GKS office contacts" hint="As printed in the guideline and the university’s own files." counts={[{ label: plural(contacts.length + plans.length + overview.length, 'contact entry', 'contact entries'), tone: 'official' }]}>
          <p className="text-sm leading-relaxed text-slate-700">
            As printed in the guideline: Appendix C for the Embassy Track, Appendix D for the University Track. Phone numbers include Korea’s country code.
            {plans.length > 0 && ' The University Track plan gives its own contact details, shown after them; where they differ from Appendix D, both are shown.'}
          </p>
          <div className="mt-3 space-y-2">
            {contacts.map((c) => (
              <UniversityContactBlock key={`${c.list}-${c.row}-${c.office}`} contact={c} />
            ))}
            {plans.map((p) => (
              <PlanContacts key={p.programme} plan={p} />
            ))}
          </div>
          <Sources ids={plans.length ? ['S1', 'S5', 'S3'] : ['S1', 'S5']} />
          {overview.length > 0 && (
            <>
              <h3 className="mt-5 font-semibold text-slate-900">In the university’s own overview</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">
                The contact section of the overview PDF that came with the 2027 files: who to ask, and where to send documents. It often gives another person
                or a general address in the same office. Both lists are shown as published; “Check” marks a number that may be misprinted.
              </p>
              <div className="mt-3 space-y-2">
                {overview.map((c, i) => (
                  <OverviewContactBlock key={i} contact={c} />
                ))}
              </div>
              <Sources ids={['S6']} />
            </>
          )}
          <p className="mt-3 text-sm leading-relaxed text-slate-700">
            Department offices: where a department’s file gives a phone number or an e-mail address, it is in that department’s details below. On the Embassy
            Track in India, questions about the application go to the Korean Education Centre in India.
          </p>
          <Link to="/contacts#india" className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
            Contacts in India and at NIIED
            <Icon name="chevronRight" className="h-4 w-4" />
          </Link>
        </Fold>

        {plans.length > 0 && (
          <Fold id="plan" icon="calendar" title="University Track plan (2027)" hint="How the university ran its 2027 call. These dates have passed." counts={[{ label: 'History · not a deadline' }]}>
            <Callout tone="neutral" icon="clock" title="These dates have passed">
              <p>
                This is how the university ran its 2027 University Track call, in 2026. Use it to see what to expect; the next call will have its own dates and
                may change the method.
              </p>
            </Callout>
            {plans.map((p) => (
              <div key={p.programme} className="mt-4">
                <h3 className="font-semibold text-slate-900">{UNIVERSITY_TRACK_PROGRAMME_LABELS[p.programme]}</h3>
                <PlanDetails plan={p} contacts={false} />
              </div>
            ))}
            <Sources ids={['S3']} />
          </Fold>
        )}

        {u.uicQuotas && u.uicQuotas.length > 0 && (
          <Fold id="uic-places" icon="layers" title="UIC places" counts={[{ label: plural(u.uicQuotas.reduce((n, q) => n + q.quota, 0), 'place'), tone: 'official' }]}>
            <p className="text-sm text-slate-700">Places for UIC scholars in 2027, by department, from the guideline’s table of UIC places (100 in all).</p>
            <table className="mt-3 w-full text-left text-sm">
              <caption className="sr-only">UIC places at {u.nameEn}, 2027 GKS-U</caption>
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                  <th scope="col" className="py-2 pr-2 font-semibold">
                    Department
                  </th>
                  <th scope="col" className="py-2 text-right font-semibold">
                    Places
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {u.uicQuotas.map((q) => (
                  <tr key={q.department}>
                    <td className="py-2 pr-2 text-slate-900">{q.department}</td>
                    <td className="py-2 text-right font-medium text-slate-900">{q.quota}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Sources ids={['S1', 'S5']} />
          </Fold>
        )}

        <Fold
          id="departments"
          icon="book"
          title="Departments"
          hint="Language of teaching, TOPIK, remarks and web address for each."
          counts={PROGRAMME_ORDER.filter((p) => u.departmentCounts[p]).map((p) => ({ label: `${PROGRAMME_HEADINGS[p]}: ${u.departmentCounts[p]}`, tone: 'official' as const }))}
        >
          <p className="mb-3 text-sm leading-relaxed text-slate-700">
            Every department this institution listed for the 2027 GKS-U, in the order of its file. Open one for its language of teaching, TOPIK requirement,
            remarks and web address.
          </p>
          <Departments u={u} />
          <Sources ids={['S6']} />
          <Link to={`/departments?uni=${u.id}`} className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 hover:underline">
            Filter these departments by field, language or TOPIK
            <Icon name="chevronRight" className="h-4 w-4" />
          </Link>
        </Fold>

        <Fold id="choosing" icon="checkCircle" title="Before you choose" hint="The official rules on choosing universities and departments." counts={[{ label: plural(choosing.length, 'official point'), tone: 'official' }]}>
          <ul className="space-y-4">
            {choosing.map((r) => (
              <li key={r.id}>
                <RequirementItem requirement={r} yearLabel="2027 GKS-U" />
              </li>
            ))}
          </ul>
        </Fold>

        <Fold id="files" icon="download" title="Official files" counts={[{ label: plural(u.sourceFiles.length, 'file') }]}>
          <p className="text-sm leading-relaxed text-slate-700">
            The information above comes from these files in the University Information downloads of the 2027 guideline notice. Each institution also wrote an
            overview (PDF) with more about itself, such as its history, its programmes, housing and contacts; the app links to it rather than copying it.
          </p>
          <ul className="mt-3 space-y-3 text-sm">
            {u.sourceFiles.map((f) => {
              const url = zipUrl(f.zip)
              const name = f.file.split('/').pop() ?? f.file
              const year = /\b(20\d\d) GKS-U\b/.exec(name)?.[1]
              return (
                <li key={`${f.zip}/${f.file}`} className="rounded-xl bg-slate-50 p-3">
                  <span className="block text-xs font-medium text-slate-500">{name.toLowerCase().endsWith('.pdf') ? 'Overview (PDF)' : 'Department list (Excel)'}</span>
                  <span className="mt-0.5 block break-words text-slate-900">{name}</span>
                  {year && year !== '2027' && (
                    <span className="mt-1 block text-xs leading-relaxed text-amber-900">
                      The file name says {year}, not 2027: it may be the previous year’s file. Check its content against the 2027 guideline.
                    </span>
                  )}
                  <span className="mt-1 block text-xs text-slate-600">
                    In the zip file {url ? <ExternalLink href={url}>{f.zip}</ExternalLink> : f.zip}
                  </span>
                </li>
              )
            })}
          </ul>
          <Sources ids={['S6']} />
        </Fold>
        </div>

        <NextStep to="/departments" label="Department Explorer" description="Compare departments across all universities." />
      </div>
    </>
  )
}

export function UniversityPage() {
  const { uniId = '' } = useParams()
  const u = getUniversity(uniId)
  if (!u) return <NotFound />
  return <UniversityProfile key={u.id} u={u} />
}
