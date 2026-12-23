import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ProgrammeBadges } from '../../../components/explorer'
import { Icon } from '../../../components/Icon'
import { Button, ButtonLink, Card, Segmented, SelectField } from '../../../components/ui'
import type { DepartmentRecord } from '../../../content/departments'
import { FIELD_LABELS, getUniversity, UNIVERSITY_DATA } from '../../../content/universities'
import { departmentAnchor, departmentProgrammeLabel, formatYears, regionsText } from '../../../domain/explorer'
import { findEntry, useSavedList, type SavedEntry, type SavedListLoad } from '../../data/savedStore'
import { useDepartmentData } from '../../data/useDepartmentData'
import { useProfileRecord } from '../../data/useProfileRecord'
import {
  choicesFromDraft,
  COMPARE_MAX,
  DEGREE_FILTER_LABELS,
  DEGREE_FILTERS,
  DEGREE_LABELS,
  departmentCompareRows,
  departmentFilterCount,
  departmentFit,
  departmentMatches,
  draftChanged,
  draftOf,
  NO_DEPARTMENT_FILTERS,
  NO_UNIVERSITY_FILTERS,
  profileYearNote,
  SAVED_ENGLISH_FILTERS,
  SAVED_ENGLISH_LABELS,
  SAVED_PROGRAMME_LABELS,
  SAVED_UNIVERSITY_PROGRAMMES,
  sortByName,
  STATUS_FILTER_LABELS,
  STATUS_FILTERS,
  UNAVAILABLE_DEPARTMENT,
  UNAVAILABLE_UNIVERSITY,
  universityCompareRows,
  universityFilterCount,
  universityFit,
  universityMatches,
  type DepartmentFilters,
  type FitProfile,
  type SavedDraft,
  type SavedKind,
  type UniversityFilters,
} from '../../domain/savedView'
import { LeaveGuard } from '../../ui/LeaveGuard'
import { EmptyState, IconBadge } from '../../ui/parts'
import { CompareView } from './CompareView'
import { SavedCard, type SavedCardProps } from './SavedCard'

/**
 * The body of My universities (docs/phase-2/stage-3-plan.md §4; PRD §8, §19.2): the person's saved universities and
 * departments as two views, each entry with the current public data from the app's files, the person's own status,
 * priority and note, filters, a compare view and labels where an entry doesn't fit the profile.
 */

type View = 'universities' | 'departments'

const YEAR = UNIVERSITY_DATA.programYear
const keyOf = (kind: SavedKind, id: string) => `${kind}:${id}`

function entryOfKey(load: SavedListLoad, key: string): SavedEntry | undefined {
  const [kind, id] = key.split(':') as [SavedKind, string]
  return findEntry(load, kind, id)
}

export function SavedWorkspace({ uid }: { uid: string }) {
  const { load, reload, update, remove } = useSavedList(uid)
  const profileRecord = useProfileRecord(uid).load
  const profile: FitProfile | null = profileRecord.state === 'loaded' ? profileRecord.profile : null
  const [view, setView] = useState<View>('universities')
  // Edits not saved yet, by entry: kept here so switching views or filters never loses them.
  const [drafts, setDrafts] = useState<Record<string, SavedDraft>>({})
  const [uniFilters, setUniFilters] = useState<UniversityFilters>(NO_UNIVERSITY_FILTERS)
  const [deptFilters, setDeptFilters] = useState<DepartmentFilters>(NO_DEPARTMENT_FILTERS)
  const [chosen, setChosen] = useState<Record<View, string[]>>({ universities: [], departments: [] })
  const [comparing, setComparing] = useState<Record<View, boolean>>({ universities: false, departments: false })
  const [pageNotice, setPageNotice] = useState('')
  const listHeading = useRef<HTMLHeadingElement>(null)
  const region = useRef<HTMLDivElement>(null)
  const retried = useRef(false)
  useEffect(() => {
    if (!retried.current || load.state === 'loading') return
    retried.current = false
    region.current?.focus()
  }, [load.state])
  // After a removal the card is gone: focus goes to the list's heading, or to the page when nothing is left.
  const [removed, setRemoved] = useState(0)
  useEffect(() => {
    if (removed > 0) (listHeading.current ?? region.current)?.focus()
  }, [removed])

  const loaded = load.state === 'loaded' ? load : null
  const { departments, retry } = useDepartmentData(view === 'departments' && (loaded?.departments.length ?? 0) > 0)
  const unsaved = Object.entries(drafts).some(([key, draft]) => {
    const entry = entryOfKey(load, key)
    return entry !== undefined && draftChanged(draft, entry)
  })

  /** What a card needs to edit, save and remove its entry. */
  const actions = (entry: SavedEntry, name: string | undefined): Pick<SavedCardProps, 'draft' | 'onEdit' | 'onDraft' | 'onClose' | 'onSave' | 'onRemove'> => {
    const key = keyOf(entry.kind, entry.id)
    const draft = drafts[key]
    const drop = () =>
      setDrafts((d) => {
        const next = { ...d }
        delete next[key]
        return next
      })
    return {
      draft,
      onEdit: () => {
        setPageNotice('')
        setDrafts((d) => ({ ...d, [key]: draftOf(entry) }))
      },
      onDraft: (patch) => setDrafts((d) => (d[key] ? { ...d, [key]: { ...d[key], ...patch } } : d)),
      onClose: drop,
      onSave: () => update(entry.kind, entry.id, choicesFromDraft(draft ?? draftOf(entry))),
      onRemove: async () => {
        const result = await remove(entry.kind, entry.id)
        if (result.ok) {
          drop()
          const list = entry.kind === 'university' ? 'universities' : 'departments'
          setChosen((c) => ({ ...c, [list]: c[list].filter((id) => id !== entry.id) }))
          setPageNotice(name ? `Removed ${name}.` : 'Removed.')
          setRemoved((n) => n + 1)
        }
        return result
      },
    }
  }

  const compareChoice = (list: View, id: string) => ({
    checked: chosen[list].includes(id),
    full: chosen[list].length >= COMPARE_MAX,
    onToggle: () =>
      setChosen((c) => {
        const ids = c[list]
        if (ids.includes(id)) return { ...c, [list]: ids.filter((x) => x !== id) }
        return ids.length >= COMPARE_MAX ? c : { ...c, [list]: [...ids, id] }
      }),
  })

  if (load.state === 'loading')
    return (
      <Card>
        <p role="status" className="flex items-center gap-2 text-slate-700">
          <Icon name="clock" className="h-5 w-5 shrink-0 text-brand-700" />
          Opening your saved universities…
        </p>
      </Card>
    )

  if (load.state === 'error')
    return (
      <div ref={region} tabIndex={-1} className="outline-none">
        <Card className="space-y-3">
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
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
      </div>
    )

  const { universities, departments: savedDepartments } = load
  if (universities.length === 0 && savedDepartments.length === 0)
    return (
      <div ref={region} tabIndex={-1} className="space-y-4 outline-none">
        <Notice text={pageNotice} />
        <EmptyState icon="bookmark" title="Nothing saved yet">
          <p>Tap Save on a university or department page to keep it here.</p>
          <ExplorerLinks />
        </EmptyState>
      </div>
    )

  const yearNote = profileYearNote(profile, YEAR)
  const isUniversities = view === 'universities'

  return (
    <div ref={region} tabIndex={-1} className="space-y-4 outline-none">
      <Segmented
        label="Show"
        value={view}
        options={[
          { value: 'universities', label: `Universities (${universities.length})` },
          { value: 'departments', label: `Departments (${savedDepartments.length})` },
        ]}
        onChange={(v) => {
          setPageNotice('')
          setView(v)
        }}
      />
      <p className="flex items-start gap-2 text-sm text-slate-600">
        <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
        A saved entry doesn’t reserve a place or confirm eligibility.
      </p>
      {yearNote && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">{yearNote}</p>}
      {profileRecord.state === 'error' && <p className="text-sm text-slate-600">Your profile couldn’t be read, so entries aren’t checked against it.</p>}

      <div className="flex items-center gap-3">
        <IconBadge icon={isUniversities ? 'school' : 'book'} />
        <h2 ref={listHeading} tabIndex={-1} className="text-lg font-semibold text-slate-900 outline-none">
          {isUniversities ? 'Saved universities' : 'Saved departments'}
        </h2>
      </div>
      <Notice text={pageNotice} />

      {isUniversities ? (
        <UniversityList
          entries={universities}
          filters={uniFilters}
          setFilters={setUniFilters}
          profile={profile}
          drafts={drafts}
          actions={actions}
          chosen={chosen.universities}
          compareChoice={(id) => compareChoice('universities', id)}
          comparing={comparing.universities}
          setComparing={(on) => setComparing((c) => ({ ...c, universities: on }))}
        />
      ) : departments.state === 'ready' || savedDepartments.length === 0 ? (
        <DepartmentList
          entries={savedDepartments}
          byId={departments.state === 'ready' ? departments.byId : new Map()}
          filters={deptFilters}
          setFilters={setDeptFilters}
          profile={profile}
          drafts={drafts}
          actions={actions}
          chosen={chosen.departments}
          compareChoice={(id) => compareChoice('departments', id)}
          comparing={comparing.departments}
          setComparing={(on) => setComparing((c) => ({ ...c, departments: on }))}
        />
      ) : departments.state === 'error' ? (
        <Card className="space-y-3">
          <p role="alert" className="text-sm text-rose-800">
            We couldn’t load the department information. Check your connection and try again.
          </p>
          <Button variant="secondary" onClick={retry}>
            Try again
          </Button>
        </Card>
      ) : (
        <p role="status" className="text-sm text-slate-600">
          Loading the department information…
        </p>
      )}

      <LeaveGuard active={unsaved} />
    </div>
  )
}

/** What just happened on the page, e.g. "Removed Ajou University.", as a status message. */
function Notice({ text }: { text: string }) {
  return (
    <p role="status" className={text ? 'flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900 ring-1 ring-inset ring-emerald-200' : 'sr-only'}>
      {text && <Icon name="checkCircle" className="h-4 w-4 shrink-0" />}
      {text}
    </p>
  )
}

function ExplorerLinks() {
  return (
    <span className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-center">
      <ButtonLink to="/universities" variant="secondary">
        University Explorer
      </ButtonLink>
      <ButtonLink to="/departments" variant="secondary">
        Department Explorer
      </ButtonLink>
    </span>
  )
}

/** Facts from the app's files, as label and value. */
function Facts({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
      {rows.map((r) => (
        <div key={r.label} className="min-w-0">
          <dt className="text-xs font-medium text-slate-500">{r.label}</dt>
          <dd className="break-words text-slate-900">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** The filters of a view, folded away on phones like the explorers'. */
function FilterPanel({ count, onClear, children }: { count: number; onClear: () => void; children: ReactNode }) {
  return (
    <details className="group rounded-xl bg-white ring-1 ring-slate-200">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-medium text-slate-800 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <Icon name="filter" className="h-4 w-4 text-slate-500" />
          Filters{count > 0 && ` (${count} on)`}
        </span>
        <Icon name="chevronDown" className="h-4 w-4 text-slate-500 group-open:rotate-180 motion-safe:transition" />
      </summary>
      <div className="space-y-3 px-3 pb-3">
        <div className="grid gap-3 sm:grid-cols-2">{children}</div>
        {count > 0 && (
          <Button variant="ghost" onClick={onClear} className="px-2">
            Clear filters
          </Button>
        )}
      </div>
    </details>
  )
}

/** "Tick Compare on 2 or 3", the count chosen, and the button that opens the compare view. */
function CompareBar({ chosen, noun, onShow }: { chosen: number; noun: string; onShow: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-violet-50 px-3 py-2 ring-1 ring-inset ring-violet-200">
      <p className="text-sm text-violet-900">
        {chosen === 0 ? `Tick Compare on 2 or 3 ${noun} to see them side by side.` : `${chosen} chosen, up to ${COMPARE_MAX}.`}
      </p>
      {chosen >= 2 && (
        <Button variant="secondary" onClick={onShow}>
          <Icon name="columns" className="h-4 w-4" />
          Show comparison
        </Button>
      )}
    </div>
  )
}

function NoMatch({ onClear }: { onClear: () => void }) {
  return (
    <EmptyState icon="filter" title="Nothing here matches these filters">
      <Button variant="ghost" onClick={onClear}>
        Clear filters
      </Button>
    </EmptyState>
  )
}

interface ListProps<F> {
  entries: SavedEntry[]
  filters: F
  setFilters: (f: F) => void
  profile: FitProfile | null
  drafts: Record<string, SavedDraft>
  actions: (entry: SavedEntry, name: string | undefined) => Pick<SavedCardProps, 'draft' | 'onEdit' | 'onDraft' | 'onClose' | 'onSave' | 'onRemove'>
  chosen: string[]
  compareChoice: (id: string) => SavedCardProps['compare']
  comparing: boolean
  setComparing: (on: boolean) => void
}

function UniversityList({ entries, filters, setFilters, profile, drafts, actions, chosen, compareChoice, comparing, setComparing }: ListProps<UniversityFilters>) {
  if (entries.length === 0)
    return (
      <EmptyState icon="school" title="No universities saved yet">
        <p>Tap Save on a university’s page in the University Explorer.</p>
        <span className="mt-3 flex justify-center">
          <ButtonLink to="/universities" variant="secondary">
            University Explorer
          </ButtonLink>
        </span>
      </EmptyState>
    )
  const sorted = sortByName(entries, (e) => getUniversity(e.id)?.nameEn)
  // An entry being edited stays shown whatever the filters, so its edits stay in view.
  const shown = sorted.filter((e) => drafts[keyOf(e.kind, e.id)] || universityMatches(e, getUniversity(e.id), filters))
  const count = universityFilterCount(filters)
  const available = sorted.filter((e) => getUniversity(e.id))
  const picked = chosen.map((id) => available.find((e) => e.id === id)).filter((e): e is SavedEntry => e !== undefined)
  const clear = () => setFilters(NO_UNIVERSITY_FILTERS)

  return (
    <div className="space-y-3">
      <FilterPanel count={count} onClear={clear}>
        <SelectField id="saved-uni-status" label="Status" value={filters.status} options={STATUS_FILTERS.map((s) => ({ value: s, label: STATUS_FILTER_LABELS[s] }))} onChange={(status) => setFilters({ ...filters, status })} />
        <SelectField
          id="saved-uni-programme"
          label="Programme"
          value={filters.programme}
          options={SAVED_UNIVERSITY_PROGRAMMES.map((p) => ({ value: p, label: SAVED_PROGRAMME_LABELS[p] }))}
          onChange={(programme) => setFilters({ ...filters, programme })}
        />
      </FilterPanel>
      <p role="status" className="text-sm text-slate-600">
        {count > 0 ? `${shown.length} of ${sorted.length} shown` : ''}
      </p>
      {available.length >= 2 && <CompareBar chosen={picked.length} noun="universities" onShow={() => setComparing(true)} />}
      {comparing && picked.length >= 2 && (
        <CompareView
          title={`Comparing ${picked.length} universities`}
          names={picked.map((e) => getUniversity(e.id)!.nameEn)}
          rows={universityCompareRows(picked.map((entry) => ({ entry, u: getUniversity(entry.id)! })), YEAR)}
          onClose={() => setComparing(false)}
        />
      )}
      {shown.length === 0 ? (
        <NoMatch onClear={clear} />
      ) : (
        <ul className="space-y-3">
          {shown.map((entry) => {
            const u = getUniversity(entry.id)
            return (
              <li key={entry.id}>
                {u ? (
                  <SavedCard
                    entry={entry}
                    icon="school"
                    title={u.nameEn}
                    to={`/universities/${u.id}`}
                    subtitle={
                      <>
                        <span className="block" lang="ko">
                          {u.nameKo}
                        </span>
                        <span className="flex items-center gap-1">
                          <Icon name="map" className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          {regionsText(u)}
                        </span>
                        <SavedFrom entry={entry} />
                      </>
                    }
                    fit={universityFit(u, profile, YEAR)}
                    compare={compareChoice(entry.id)}
                    {...actions(entry, u.nameEn)}
                  >
                    <ProgrammeBadges u={u} />
                  </SavedCard>
                ) : (
                  <SavedCard entry={entry} icon="school" title={UNAVAILABLE_UNIVERSITY} subtitle={<span>Saved as “{entry.id}”. Your status and note are kept.</span>} fit={[]} {...actions(entry, undefined)} />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function DepartmentList({
  entries,
  byId,
  filters,
  setFilters,
  profile,
  drafts,
  actions,
  chosen,
  compareChoice,
  comparing,
  setComparing,
}: ListProps<DepartmentFilters> & { byId: ReadonlyMap<string, DepartmentRecord> }) {
  if (entries.length === 0)
    return (
      <EmptyState icon="book" title="No departments saved yet">
        <p>Tap Save on a department in the Department Explorer.</p>
        <span className="mt-3 flex justify-center">
          <ButtonLink to="/departments" variant="secondary">
            Department Explorer
          </ButtonLink>
        </span>
      </EmptyState>
    )
  const sorted = sortByName(entries, (e) => byId.get(e.id)?.nameEn)
  const shown = sorted.filter((e) => drafts[keyOf(e.kind, e.id)] || departmentMatches(e, byId.get(e.id), filters))
  const count = departmentFilterCount(filters)
  const available = sorted.filter((e) => byId.has(e.id))
  const picked = chosen.map((id) => available.find((e) => e.id === id)).filter((e): e is SavedEntry => e !== undefined)
  const clear = () => setFilters(NO_DEPARTMENT_FILTERS)
  const pickedName = (e: SavedEntry) => {
    const d = byId.get(e.id)!
    return `${d.nameEn} (${getUniversity(d.uni)?.nameEn ?? d.uni})`
  }

  return (
    <div className="space-y-3">
      <FilterPanel count={count} onClear={clear}>
        <SelectField id="saved-dept-status" label="Status" value={filters.status} options={STATUS_FILTERS.map((s) => ({ value: s, label: STATUS_FILTER_LABELS[s] }))} onChange={(status) => setFilters({ ...filters, status })} />
        <SelectField
          id="saved-dept-english"
          label="Language of teaching"
          value={filters.english}
          options={SAVED_ENGLISH_FILTERS.map((e) => ({ value: e, label: SAVED_ENGLISH_LABELS[e] }))}
          onChange={(english) => setFilters({ ...filters, english })}
          hint="From the share of English the file gives."
        />
        <SelectField id="saved-dept-degree" label="Degree" value={filters.degree} options={DEGREE_FILTERS.map((d) => ({ value: d, label: DEGREE_FILTER_LABELS[d] }))} onChange={(degree) => setFilters({ ...filters, degree })} />
      </FilterPanel>
      <p role="status" className="text-sm text-slate-600">
        {count > 0 ? `${shown.length} of ${sorted.length} shown` : ''}
      </p>
      {available.length >= 2 && <CompareBar chosen={picked.length} noun="departments" onShow={() => setComparing(true)} />}
      {comparing && picked.length >= 2 && (
        <CompareView
          title={`Comparing ${picked.length} departments`}
          names={picked.map(pickedName)}
          rows={departmentCompareRows(picked.map((entry) => ({ entry, d: byId.get(entry.id)! })))}
          onClose={() => setComparing(false)}
        />
      )}
      {shown.length === 0 ? (
        <NoMatch onClear={clear} />
      ) : (
        <ul className="space-y-3">
          {shown.map((entry) => {
            const d = byId.get(entry.id)
            const u = getUniversity(d?.uni ?? entry.universityId)
            return (
              <li key={entry.id}>
                {d ? (
                  <SavedCard
                    entry={entry}
                    icon="book"
                    title={d.nameEn}
                    to={`/universities/${d.uni}#${departmentAnchor(d)}`}
                    subtitle={
                      <>
                        {d.nameKo && (
                          <span className="block" lang="ko">
                            {d.nameKo}
                          </span>
                        )}
                        <span className="block font-medium text-slate-700">
                          {u ? (
                            <Link to={`/universities/${u.id}`} className="text-brand-700 underline underline-offset-2">
                              {u.nameEn}
                            </Link>
                          ) : (
                            UNAVAILABLE_UNIVERSITY
                          )}
                        </span>
                        <span className="block">{departmentProgrammeLabel(d)}</span>
                        <SavedFrom entry={entry} />
                      </>
                    }
                    fit={departmentFit(d, profile)}
                    compare={compareChoice(entry.id)}
                    {...actions(entry, `${d.nameEn}${u ? ` at ${u.nameEn}` : ''}`)}
                  >
                    <Facts
                      rows={[
                        ...(d.college ? [{ label: 'College', value: d.college }] : []),
                        { label: 'Field (as listed)', value: FIELD_LABELS[d.field] ?? d.field },
                        { label: 'Degree', value: `${DEGREE_LABELS[d.degree]}, ${formatYears(d.years)}` },
                        { label: 'Taught in', value: d.medium },
                        { label: 'Language requirement', value: d.topik },
                        { label: 'Entry', value: d.starts },
                      ]}
                    />
                  </SavedCard>
                ) : (
                  <SavedCard
                    entry={entry}
                    icon="book"
                    title={UNAVAILABLE_DEPARTMENT}
                    subtitle={
                      <>
                        <span className="block">Saved as “{entry.id}”{u ? ` at ${u.nameEn}` : ''}.</span>
                        <span className="block">Your status and note are kept.</span>
                      </>
                    }
                    fit={[]}
                    {...actions(entry, undefined)}
                  />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/** Said only when an entry was saved from another year's files than the ones the app has now. */
function SavedFrom({ entry }: { entry: SavedEntry }) {
  if (entry.applicationYear === YEAR) return null
  return <span className="block text-amber-900">Saved from the {entry.applicationYear} files; shown with the {YEAR} information.</span>
}
