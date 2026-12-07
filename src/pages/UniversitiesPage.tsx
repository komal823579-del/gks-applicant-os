import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ProgrammeBadges } from '../components/explorer'
import { Icon } from '../components/Icon'
import { NextStep } from '../components/NextStep'
import { CheckedOn, Sources, TrustBadge, YearBadge } from '../components/trust'
import { Button, ButtonLink, Callout, Card, PageHeader, SearchField, SelectField } from '../components/ui'
import { REGION_LABELS, UNIVERSITIES, UNIVERSITY_DATA, type UniversityRecord } from '../content/universities'
import {
  activeFilterCount,
  campusList,
  departmentCountText,
  filterUniversities,
  parseUniversityQuery,
  PROGRAMME_FILTER_LABELS,
  queryParams,
  REGION_IDS,
  UNIVERSITY_PROGRAMMES,
  type UniversityQuery,
} from '../domain/explorer'

function UniversityCard({ u }: { u: UniversityRecord }) {
  return (
    <li>
      <Link
        to={`/universities/${u.id}`}
        className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-brand-300 hover:bg-slate-50"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-slate-900">{u.nameEn}</span>
          <span className="block text-sm text-slate-500" lang="ko">
            {u.nameKo}
          </span>
          <span className="mt-2 block">
            <ProgrammeBadges u={u} />
          </span>
          <span className="mt-2 flex items-start gap-1.5 text-sm text-slate-700">
            <Icon name="map" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span>{campusList(u).join(' · ')}</span>
          </span>
          <span className="mt-1 block text-sm text-slate-600">{departmentCountText(u)}</span>
        </span>
        <Icon name="chevronRight" className="mt-1 h-5 w-5 shrink-0 text-slate-400" />
      </Link>
    </li>
  )
}

export function UniversitiesPage() {
  const [params, setParams] = useSearchParams()
  const query = useMemo(() => parseUniversityQuery(params), [params])
  const results = useMemo(() => filterUniversities(UNIVERSITIES, query), [query])
  const filters = activeFilterCount(query)
  const update = (patch: Partial<UniversityQuery>) => setParams(queryParams({ ...query, ...patch }), { replace: true })

  return (
    <>
      <PageHeader
        title="University Explorer"
        intro={`The ${UNIVERSITIES.length} institutions in the official University Information files of the 2027 GKS-U. Each profile has the institution’s website, its GKS office contacts and every department it listed.`}
        meta={
          <>
            <TrustBadge trust="official" />
            <YearBadge label="2027 GKS-U" />
            <CheckedOn date={UNIVERSITY_DATA.lastVerified} />
          </>
        }
      />

      <div className="space-y-5">
        <Callout tone="brand" icon="info" title="Only what the official files list">
          <p>
            These are the files NIIED published with the 2027 guideline on 9 September 2026. Universities, departments and requirements can change each year:
            check the files of the next guideline when it is published.
          </p>
          <Sources ids={['S6', 'S1']} />
        </Callout>

        <Card>
          <div className="space-y-3">
            <SearchField id="uni-search" label="Find a university" value={query.q} onChange={(q) => update({ q })} placeholder="Name in English or Korean, or a city" />
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                id="uni-programme"
                label="Programme"
                value={query.programme}
                options={UNIVERSITY_PROGRAMMES.map((p) => ({ value: p, label: PROGRAMME_FILTER_LABELS[p] }))}
                onChange={(programme) => update({ programme })}
              />
              <SelectField
                id="uni-region"
                label="Region"
                value={query.region}
                options={[{ value: '', label: 'All regions' }, ...REGION_IDS.map((r) => ({ value: r, label: REGION_LABELS[r] }))]}
                onChange={(region) => update({ region })}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-700" role="status">
                {results.length === UNIVERSITIES.length ? `All ${results.length} institutions` : `${results.length} of ${UNIVERSITIES.length} institutions`}
              </p>
              {(filters > 0 || query.q) && (
                <Button variant="ghost" onClick={() => setParams({}, { replace: true })}>
                  Clear search and filters
                </Button>
              )}
            </div>
          </div>
        </Card>

        <ButtonLink to="/departments" variant="secondary" className="w-full">
          <Icon name="search" className="h-4 w-4" />
          Search departments in every university
        </ButtonLink>

        {results.length > 0 ? (
          <ul className="space-y-3">
            {results.map((u) => (
              <UniversityCard key={u.id} u={u} />
            ))}
          </ul>
        ) : (
          <Callout tone="neutral" icon="search" title="No institution matches">
            <p>
              None of the {UNIVERSITIES.length} institutions in the 2027 files matches this search and these filters. Try fewer words, the Korean name, or
              another region.
            </p>
          </Callout>
        )}

        <NextStep to="/departments" label="Department Explorer" description="Search every listed department by name, field, language and TOPIK level." />
      </div>
    </>
  )
}
