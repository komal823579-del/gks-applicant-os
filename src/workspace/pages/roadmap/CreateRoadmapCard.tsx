import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import { Button, ButtonLink } from '../../../components/ui'
import type { RoadmapActions } from '../../data/useRoadmap'
import { PROGRAMME_SHORT } from '../../domain/officialDates'
import type { ProfileFields } from '../../domain/profile'
import { FIELD_LABELS, valueLabel } from '../../domain/profileView'
import { chooseTemplate, entryStage, groupByStage, leftOutByReason, planRoadmap, STAGE_TITLES, type RoadmapTemplate } from '../../domain/roadmapTemplate'
import { TASK_STAGES } from '../../domain/tasks'
import { Chip, WorkspaceCard } from '../../ui/parts'
import { dayLabel, LINK_CLASS } from './format'
import { NoticeLine, type Notice } from './parts'

/**
 * "Create your roadmap" (PRD §19.3; D25–D28): which checklist it comes from, the planning details it uses (missing
 * ones marked), a preview of the tasks by stage, what is left out and why, then one button. Only a checklist the app
 * has is ever used; anything else gets an honest message and the way to My profile.
 */
export function CreateRoadmapCard({
  profile,
  actions,
  onCreated,
}: {
  profile: ProfileFields
  actions: RoadmapActions
  onCreated: (outcome: 'created' | 'existing') => void
}) {
  const choice = chooseTemplate(profile)
  if (choice.kind === 'needs-profile')
    return (
      <WorkspaceCard icon="route" title="Create your roadmap" subtitle="Your tasks, made from the app’s Master Checklist for your programme and GKS year.">
        <ButtonLink to="/workspace/profile" className="w-full sm:w-auto">
          Add your programme and GKS year in My profile
        </ButtonLink>
      </WorkspaceCard>
    )
  if (choice.kind === 'no-template')
    return (
      <WorkspaceCard icon="route" tone="amber" title="No checklist for your plan yet">
        <p className="text-sm text-slate-700">The app has a checklist for 2027 GKS-U only.</p>
        <p className="text-sm text-slate-700">{`Your profile says ${choice.year} ${PROGRAMME_SHORT[choice.programme]}. You can still add your own tasks.`}</p>
        <ButtonLink to="/workspace/profile" variant="secondary" className="w-full sm:w-auto">
          Open My profile
        </ButtonLink>
      </WorkspaceCard>
    )
  return <Preview template={choice.template} profile={profile} actions={actions} onCreated={onCreated} />
}

/** The planning details shown on the preview, in this order. */
const DETAILS = ['programme', 'intendedYear', 'intendedLevel', 'track', 'citizenshipCountry', 'stage'] as const

function Preview({
  template,
  profile,
  actions,
  onCreated,
}: {
  template: RoadmapTemplate
  profile: ProfileFields
  actions: RoadmapActions
  onCreated: (outcome: 'created' | 'existing') => void
}) {
  const plan = useMemo(() => planRoadmap(template, profile), [template, profile])
  const groups = groupByStage(plan.tasks.map((t) => ({ ...t, stage: t.fields.stage })))
  const review = plan.tasks.filter((t) => t.fields.needsReview).length
  const reasons = leftOutByReason(plan.leftOut)
  const entry = entryStage(profile.stage)
  const earlier = entry !== null && groups.some((g) => TASK_STAGES.indexOf(g.stage) < TASK_STAGES.indexOf(entry))
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const running = useRef(false)

  const create = async () => {
    if (running.current) return
    running.current = true
    setBusy(true)
    setNotice(null)
    const result = await actions.createRoadmap(plan)
    running.current = false
    setBusy(false)
    if (result.ok) onCreated(result.value)
    else setNotice({ tone: 'error', text: result.message })
  }

  return (
    <WorkspaceCard
      icon="route"
      title="Create your roadmap"
      subtitle={
        <>
          Made from the{' '}
          <Link to="/checklist" className={LINK_CLASS}>
            2027 GKS-U Master Checklist
          </Link>
          , checked {dayLabel(template.version)}.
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

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-900">{`Your roadmap: ${plan.tasks.length} tasks`}</h3>
        <ol className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {groups.map((g) => {
            const needs = g.tasks.filter((t) => t.fields.needsReview).length
            return (
              <li key={g.stage} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-700 text-xs font-bold text-white" aria-hidden="true">
                  {TASK_STAGES.indexOf(g.stage) + 1}
                </span>
                <span className="min-w-0 flex-1 font-medium text-slate-900">
                  <span className="sr-only">{`Stage ${TASK_STAGES.indexOf(g.stage) + 1}: `}</span>
                  {STAGE_TITLES[g.stage]}
                </span>
                <span className="text-slate-600">{g.tasks.length === 1 ? '1 task' : `${g.tasks.length} tasks`}</span>
                {needs > 0 && <Chip tone="amber">{`${needs} to review`}</Chip>}
                {g.stage === entry && (
                  <Chip tone="brand" icon="target">
                    Your stage
                  </Chip>
                )}
              </li>
            )
          })}
        </ol>
        {review > 0 && (
          <p className="text-sm text-slate-700">
            {`${review === 1 ? '1 task needs' : `${review} tasks need`} review: it’s for a group your profile doesn’t say yet, such as Embassy Track only.`}
          </p>
        )}
      </div>

      {plan.leftOut.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">{`Left out: ${plan.leftOut.length === 1 ? '1 item' : `${plan.leftOut.length} items`}`}</h3>
          <ul className="flex flex-wrap gap-1.5">
            {reasons.map((r) => (
              <li key={r.reason}>
                <Chip tone="slate">{`${r.reason}: ${r.count}`}</Chip>
              </li>
            ))}
          </ul>
          <details className="text-sm text-slate-700">
            <summary className="min-h-11 cursor-pointer py-2 font-medium text-brand-700">See which items</summary>
            <ul className="list-disc space-y-1 pl-5">
              {plan.leftOut.map((l) => (
                <li key={l.item.id}>
                  {l.item.title} <span className="text-slate-500">({l.reasons.join(', ')})</span>
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}

      <ul className="space-y-1.5 text-sm text-slate-700">
        <li className="flex gap-2">
          <Icon name="clock" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <span>
            Every task starts as Not started, with no dates: you set them.
            {earlier && ' Mark what you’ve already done in earlier stages.'}
          </span>
        </li>
        <li className="flex gap-2">
          <Icon name="phone" className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <span>Marks saved on this device in the public Roadmap and Checklist aren’t copied: your account roadmap starts fresh.</span>
        </li>
      </ul>

      <NoticeLine notice={notice} busy={busy} />
      <Button onClick={() => void create()} disabled={busy} className="w-full sm:w-auto">
        <Icon name="route" className="h-4 w-4" />
        {busy ? 'Creating…' : 'Create my roadmap'}
      </Button>
    </WorkspaceCard>
  )
}
