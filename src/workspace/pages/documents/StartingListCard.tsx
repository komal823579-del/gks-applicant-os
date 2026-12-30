import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import { Button, ButtonLink } from '../../../components/ui'
import type { DocumentActions } from '../../data/useDocuments'
import { chooseSet, groupByGuideGroup, planStartingList, type DocumentSet, type PlannedDocument } from '../../domain/documentSets'
import { PROGRAMME_SHORT } from '../../domain/officialDates'
import type { ProfileFields } from '../../domain/profile'
import { FIELD_LABELS, valueLabel } from '../../domain/profileView'
import { Chip, WorkspaceCard } from '../../ui/parts'
import { dayLabel, LINK_CLASS } from '../roadmap/format'
import { NoticeLine, type Notice } from '../roadmap/parts'
import { DocumentRequirementChip } from './parts'

/**
 * "Start your document list" (D43, D47): which Document Guide it comes from, the planning details it uses (missing ones
 * marked), the guide's documents by group with a tick each (Required ticked; the rest not, with their condition), what
 * is left out and why, then one button. Only a Document Guide the app has is ever used; anything else gets an honest
 * message and the way to My profile.
 */
export function StartingListCard({ profile, actions, onAdded }: { profile: ProfileFields; actions: DocumentActions; onAdded: (count: number) => void }) {
  const choice = chooseSet(profile)
  if (choice.kind === 'needs-profile')
    return (
      <WorkspaceCard icon="doc" title="Start your document list" subtitle="Made from the app’s Document Guide for your programme and GKS year.">
        <ButtonLink to="/workspace/profile" className="w-full sm:w-auto">
          Add your programme and GKS year in My profile
        </ButtonLink>
      </WorkspaceCard>
    )
  if (choice.kind === 'no-set')
    return (
      <WorkspaceCard icon="doc" tone="amber" title="No Document Guide for your plan yet">
        <p className="text-sm text-slate-700">The app has a Document Guide for 2027 GKS-U only.</p>
        <p className="text-sm text-slate-700">{`Your profile says ${choice.year} ${PROGRAMME_SHORT[choice.programme]}. You can still add your own documents.`}</p>
        <ButtonLink to="/workspace/profile" variant="secondary" className="w-full sm:w-auto">
          Open My profile
        </ButtonLink>
      </WorkspaceCard>
    )
  return <Preview set={choice.set} profile={profile} actions={actions} onAdded={onAdded} />
}

/** The planning details shown on the preview, in this order. */
const DETAILS = ['programme', 'intendedYear', 'intendedLevel', 'track', 'citizenshipCountry'] as const

function Preview({ set, profile, actions, onAdded }: { set: DocumentSet; profile: ProfileFields; actions: DocumentActions; onAdded: (count: number) => void }) {
  const plan = useMemo(() => planStartingList(set, profile), [set, profile])
  const groups = groupByGuideGroup(plan.documents, (d) => d.entry.group)
  // The person's ticks, on top of the plan's (Required ticked).
  const [choices, setChoices] = useState<Readonly<Record<string, boolean>>>({})
  const isTicked = (d: PlannedDocument) => choices[d.id] ?? d.ticked
  const chosen = plan.documents.filter(isTicked)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const running = useRef(false)

  const reasons = new Map<string, number>()
  for (const l of plan.leftOut) for (const r of l.reasons) reasons.set(r, (reasons.get(r) ?? 0) + 1)

  const add = async () => {
    if (running.current) return
    if (chosen.length === 0) {
      setNotice({ tone: 'error', text: 'Tick at least one document to add.' })
      return
    }
    running.current = true
    setBusy(true)
    setNotice(null)
    const result = await actions.addDocuments(chosen.map((d) => ({ id: d.id, fields: d.fields })))
    running.current = false
    setBusy(false)
    if (result.ok) onAdded(result.value.length)
    else setNotice({ tone: 'error', text: result.message })
  }

  const label = chosen.length === 1 ? 'Add 1 document' : `Add ${chosen.length} documents`
  return (
    <WorkspaceCard
      icon="doc"
      title="Start your document list"
      subtitle={
        <>
          Made from the{' '}
          <Link to="/documents" className={LINK_CLASS}>
            {set.title}
          </Link>
          , checked {dayLabel(set.version)}.
        </>
      }
    >
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-900">Planning details used</h3>
        <dl className="grid gap-x-3 gap-y-1.5 text-sm sm:grid-cols-2">
          {DETAILS.map((field) => {
            const value = valueLabel(field, profile)
            return (
              <div key={field} className="flex flex-wrap items-center gap-x-2">
                <dt className="text-slate-600">{FIELD_LABELS[field]}:</dt>
                <dd className="font-medium text-slate-900">
                  {value ?? (
                    <Chip tone="amber" icon="alert">
                      Not added
                    </Chip>
                  )}
                </dd>
              </div>
            )
          })}
        </dl>
        <Link to="/workspace/profile" className={`inline-flex min-h-11 items-center text-sm ${LINK_CLASS}`}>
          Change them in My profile
        </Link>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">{`Documents: ${chosen.length} of ${plan.documents.length} ticked`}</h3>
        <p className="text-sm text-slate-700">Required ones are ticked. Tick the others that apply to you.</p>
        {groups.map((g) => (
          <fieldset key={g.id} className="min-w-0 space-y-1.5">
            <legend className="text-sm font-semibold text-slate-800">{g.title}</legend>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {g.items.map((d) => (
                <PlannedRow key={d.id} doc={d} ticked={isTicked(d)} onChange={(on) => setChoices((c) => ({ ...c, [d.id]: on }))} disabled={busy} />
              ))}
            </ul>
          </fieldset>
        ))}
      </div>

      {plan.leftOut.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">{`Left out: ${plan.leftOut.length}`}</h3>
          <ul className="flex flex-wrap gap-1.5">
            {[...reasons].map(([reason, count]) => (
              <li key={reason}>
                <Chip tone="slate">{`${reason}: ${count}`}</Chip>
              </li>
            ))}
          </ul>
          <details className="text-sm text-slate-700">
            <summary className="min-h-11 cursor-pointer py-2 font-medium text-brand-700">See which documents</summary>
            <ul className="list-disc space-y-1 pl-5">
              {plan.leftOut.map((l) => (
                <li key={l.entry.id}>
                  {l.entry.name} <span className="text-slate-500">({l.reasons.join(', ')})</span>
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}

      <ul className="space-y-1.5 text-sm text-slate-700">
        <li className="flex gap-2">
          <Icon name="shield" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <span>Nothing is uploaded: you track names, statuses and dates.</span>
        </li>
        <li className="flex gap-2">
          <Icon name="clock" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <span>Every document starts as Not started, with no dates: you set them.</span>
        </li>
        <li className="flex gap-2">
          <Icon name="phone" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <span>Statuses saved on this device in the public Document Guide aren’t copied: your account list starts fresh.</span>
        </li>
      </ul>

      <NoticeLine notice={notice} busy={busy} />
      <Button onClick={() => void add()} disabled={busy} className="w-full sm:w-auto">
        <Icon name="plus" className="h-4 w-4" />
        {busy ? 'Adding…' : label}
      </Button>
    </WorkspaceCard>
  )
}

/** One document of the starting list: a tick, its name, its label, and when it is needed. */
function PlannedRow({ doc, ticked, onChange, disabled }: { doc: PlannedDocument; ticked: boolean; onChange: (on: boolean) => void; disabled: boolean }) {
  const id = `start-${doc.entry.id}`
  const condition = doc.entry.requirement !== 'required' ? doc.entry.condition : undefined
  return (
    <li className="px-3 py-1.5">
      <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium leading-snug text-slate-900">
        <input
          id={id}
          type="checkbox"
          checked={ticked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          aria-describedby={`${id}-about`}
          className="h-5 w-5 shrink-0 accent-brand-700"
        />
        <span className="min-w-0">{doc.entry.name}</span>
      </label>
      <div id={`${id}-about`} className="space-y-1 pb-1 pl-8">
        <span className="flex flex-wrap items-center gap-1.5">
          <DocumentRequirementChip requirement={doc.entry.requirement} />
          {doc.fields.needsReview && (
            <Chip tone="amber" icon="alert">
              {`Needs review: ${doc.reasons.join(', ')}`}
            </Chip>
          )}
        </span>
        {condition && <p className="text-xs leading-snug text-slate-600">{condition}</p>}
      </div>
    </li>
  )
}
