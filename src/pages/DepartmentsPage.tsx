import { lazy, Suspense, useDeferredValue, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { DepartmentItem } from '../components/explorer'
import { NextStep } from '../components/NextStep'
import { CheckedOn, Sources, TrustBadge, YearBadge } from '../components/trust'
import { useDepartments } from '../components/useDepartments'
import { Button, Callout, Card, PageHeader, SearchField, SelectField } from '../components/ui'
import { FIELD_LABELS, REGION_LABELS, UNIVERSITIES, UNIVERSITY_DATA } from '../content/universities'
import {
  activeFilterCount,
  DEPARTMENT_PROGRAMMES,
  ENGLISH_FILTER_LABELS,
  ENGLISH_FILTERS,
  FIELD_IDS,
  parseDepartmentQuery,
  PROGRAMME_FILTER_LABELS,
  queryParams,
  REGION_IDS,
  searchDepartments,
  TOPIK_FILTER_LABELS,
  TOPIK_FILTERS,
  urlUseCounts,
  type DepartmentQuery,
} from '../domain/explorer'

const PAGE_SIZE = 25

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

const UNIVERSITY_OPTIONS = [
  { value: '', label: 'All universities' },
  ...[...UNIVERSITIES].sort((a, b) => a.nameEn.localeCompare(b.nameEn, 'en')).map((u) => ({ value: u.id, label: u.nameEn })),
]

export function DepartmentsPage() {
  const [params, setParams] = useSearchParams()
  const query = useMemo(() => parseDepartmentQuery(params), [params])
  const deferred = useDeferredValue(query)
  const state = useDepartments()
  const update = (patch: Partial<DepartmentQuery>) => setParams(queryParams({ ...query, ...patch }), { replace: true })
  const filters = activeFilterCount(query)
  // Open the filter panel at first when the address sets filters; after that it is the reader's to open or close.
  const [filtersOpenAtFirst] = useState(filters > 0)

  const matches = useMemo(() => (state.status === 'ready' ? searchDepartments(state.data.departments, deferred) : []), [state, deferred])
  const urlUse = useMemo(() => (state.status === 'ready' ? urlUseCounts(state.data.departments) : undefined), [state])
  const queryKey = JSON.stringify(deferred)
  const [paging, setPaging] = useState({ key: queryKey, limit: PAGE_SIZE })
  const limit = paging.key === queryKey ? paging.limit : PAGE_SIZE
  const shown = matches.slice(0, limit)
  const total = state.status === 'ready' ? state.data.departments.length : 3089

  return (
    <>
      <PageHeader
        title="Department Explorer"
        intro={`Search the ${total.toLocaleString('en')} department entries of the 2027 University Information files by name in English or Korean, and filter by programme, field, region, language of teaching and TOPIK level.`}
        meta={
          <>
            <TrustBadge trust="official" />
            <YearBadge label="2027 GKS-U" />
            <CheckedOn date={UNIVERSITY_DATA.lastVerified} />
          </>
        }
      />

      <div className="space-y-5">
        <Callout tone="brand" icon="info" title="Only listed departments can be chosen">
          <p>
            The files list what each university offers GKS scholars in 2027. If a major is not here, it is not offered through the 2027 GKS-U under that
            name, even if the university teaches it. Choose only listed departments and write their names as listed.
          </p>
          <Sources ids={['S6', 'S1']} />
        </Callout>

        <Card>
          <div className="space-y-3">
            <SearchField
              id="dept-search"
              label="Department or major"
              value={query.q}
              onChange={(q) => update({ q })}
              placeholder="e.g. computer, nursing, 경영"
            />
            <details className="group rounded-xl ring-1 ring-slate-200" open={filtersOpenAtFirst || undefined}>
              <summary className="flex min-h-11 cursor-pointer items-center justify-between px-3 text-sm font-medium text-slate-800">
                <span>Filters{filters > 0 && ` (${filters} on)`}</span>
                <span aria-hidden="true" className="text-slate-400 transition group-open:rotate-90">
                  ›
                </span>
              </summary>
              <div className="grid gap-3 px-3 pb-3 sm:grid-cols-2">
                <SelectField
                  id="dept-programme"
                  label="Programme"
                  value={query.programme}
                  options={DEPARTMENT_PROGRAMMES.map((p) => ({ value: p, label: PROGRAMME_FILTER_LABELS[p] }))}
                  onChange={(programme) => update({ programme })}
                />
                <SelectField
                  id="dept-field"
                  label="Field"
                  value={query.field}
                  options={[{ value: '', label: 'All fields' }, ...FIELD_IDS.map((f) => ({ value: f, label: FIELD_LABELS[f] }))]}
                  onChange={(field) => update({ field })}
                  hint="The field each university gave the department in its file."
                />
                <SelectField
                  id="dept-region"
                  label="Region"
                  value={query.region}
                  options={[{ value: '', label: 'All regions' }, ...REGION_IDS.map((r) => ({ value: r, label: REGION_LABELS[r] }))]}
                  onChange={(region) => update({ region })}
                />
                <SelectField
                  id="dept-uni"
                  label="University"
                  value={query.uni}
                  options={UNIVERSITY_OPTIONS}
                  onChange={(uni) => update({ uni })}
                />
                <SelectField
                  id="dept-english"
                  label="Language of teaching"
                  value={query.english}
                  options={ENGLISH_FILTERS.map((e) => ({ value: e, label: ENGLISH_FILTER_LABELS[e] }))}
                  onChange={(english) => update({ english })}
                  hint="From the share of English the file gives; most departments teach in Korean."
                />
                <SelectField
                  id="dept-topik"
                  label="TOPIK requirement"
                  value={query.topik}
                  options={TOPIK_FILTERS.map((t) => ({ value: t, label: TOPIK_FILTER_LABELS[t] }))}
                  onChange={(topik) => update({ topik })}
                  hint="Departments whose requirement names no TOPIK level are always included: read their requirement."
                />
              </div>
            </details>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-700" role="status">
                {state.status !== 'ready'
                  ? ''
                  : matches.length === total
                    ? `All ${total.toLocaleString('en')} departments`
                    : `${matches.length.toLocaleString('en')} of ${total.toLocaleString('en')} departments`}
              </p>
              {(filters > 0 || query.q) && (
                <Button variant="ghost" onClick={() => setParams({}, { replace: true })}>
                  Clear search and filters
                </Button>
              )}
            </div>
          </div>
        </Card>

        {state.status === 'loading' && (
          <p className="text-sm text-slate-600" role="status">
            Loading the department lists…
          </p>
        )}
        {state.status === 'error' && (
          <Callout tone="warn" icon="alert" title="The department lists could not be loaded">
            <p>Check your connection and try again. Once loaded, they also work offline.</p>
            <div className="mt-2">
              <Button variant="secondary" onClick={state.retry}>
                Try again
              </Button>
            </div>
          </Callout>
        )}

        {state.status === 'ready' &&
          (matches.length === 0 ? (
            <Callout tone="neutral" icon="search" title="No listed department matches">
              <p>
                No department in the 2027 University Information files matches this search and these filters. A university may still teach the subject: it is
                just not offered to GKS scholars under that name in 2027. Try fewer or other words (the Korean name too), or a broader field.
              </p>
            </Callout>
          ) : (
            <>
              <ul className="space-y-2">
                {shown.map((m) => (
                  <li key={m.department.id}>
                    <DepartmentItem d={m.department} checks={state.checks} urlUse={urlUse} showUniversity matchedOptions={m.viaOptions} />
                    {SaveToggle && (
                      <Suspense fallback={null}>
                        <SaveToggle
                          target={{ kind: 'department', departmentId: m.department.id, universityId: m.department.uni, applicationYear: state.data.programYear }}
                          name={m.department.nameEn}
                          align="end"
                          className="mt-1.5"
                        />
                      </Suspense>
                    )}
                  </li>
                ))}
              </ul>
              {matches.length > shown.length && (
                <Button variant="secondary" className="w-full" onClick={() => setPaging({ key: queryKey, limit: limit + PAGE_SIZE })}>
                  Show {Math.min(PAGE_SIZE, matches.length - shown.length)} more ({(matches.length - shown.length).toLocaleString('en')} left)
                </Button>
              )}
            </>
          ))}

        <NextStep to="/universities" label="University Explorer" description="Each institution’s profile, GKS contacts and website." />
      </div>
    </>
  )
}
