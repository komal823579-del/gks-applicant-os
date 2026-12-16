import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ProgrammeBadges } from '../components/explorer'
import { HeadsUp } from '../components/fold'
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

/** Up to two capital letters from the English name, for the card's monogram ("Ajou University" → "AU"). */
function initials(name: string): string {
  const words = name.replace(/[()]/g, ' ').split(/\s+/).filter((w) => /^[A-Z]/.test(w) && !['University', 'College', 'Institute', 'National', 'of', 'and'].includes(w))
  return (words.length ? words : name.split(/\s+/)).slice(0, 2).map((w) => w[0]).join('')
}

function UniversityCard({ u }: { u: UniversityRecord }) {
  return (
    <li>
      <Link
        to={`/universities/${u.id}`}
        className="flex h-full items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm hover:border-brand-300 hover:bg-slate-50"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-sm font-bold text-brand-800" aria-hidden="true">
          {initials(u.nameEn)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-slate-900">{u.nameEn}</span>
          <span className="block text-sm text-slate-500" lang="ko">
            {u.nameKo}
          </span>
          <span className="mt-1.5 block">
            <ProgrammeBadges u={u} />
          </span>
          <span className="mt-1.5 flex items-start gap-1.5 text-sm text-slate-700">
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
        intro={`The ${UNIVERSITIES.length} institutions in the 2027 GKS-U University Information files, with websites, GKS office contacts and every department listed.`}
        meta={
          <>
            <TrustBadge trust="official" />
            <YearBadge label="2027 GKS-U" />
            <CheckedOn date={UNIVERSITY_DATA.lastVerified} />
          </>
        }
      />

      <div className="space-y-5">
        <HeadsUp
          items={[
            {
              key: 'official',
              icon: 'info',
              tone: 'brand',
              title: 'Only what the official 2027 files list',
              children: (
                <>
                  <p>
                    These are the files NIIED published with the 2027 guideline on 9 September 2026. Universities, departments and requirements can change each
                    year: check the files of the next guideline when it is published.
                  </p>
                  <Sources ids={['S6', 'S1']} />
                </>
              ),
            },
          ]}
        />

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
          <ul className="grid gap-2.5 sm:grid-cols-2">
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
