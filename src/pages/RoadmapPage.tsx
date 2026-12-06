import { Link } from 'react-router'
import { isAvailable } from '../app/nav'
import { cx } from '../components/cx'
import { Icon } from '../components/Icon'
import { NextStep } from '../components/NextStep'
import { CheckedOn, FactList, NotVerifiedNotice, Sources, TrustBadge, YearBadge } from '../components/trust'
import { Badge, Button, ButtonLink, Card, PageHeader } from '../components/ui'
import { LAST_VERIFIED } from '../content/config'
import { GKSU_2027_CHECKLIST } from '../content/gksu-2027/checklist'
import type { RoadmapStage } from '../content/model'
import { ROADMAP, ROADMAP_ENTRY } from '../content/roadmap'
import { getStage } from '../content/stages'
import { audienceOf, nextStage, summarize, type Audience } from '../domain/checklist'
import { useAppData, useRoadmap } from '../storage/hooks'
import type { ProgressStatus } from '../storage/schema'

function StageChecklist({ stage, audience, statuses }: { stage: RoadmapStage; audience: Audience; statuses: Record<string, ProgressStatus> }) {
  const items = GKSU_2027_CHECKLIST.filter((i) => i.stage === stage.id)
  if (!items.length) return null
  const s = summarize(items, statuses, audience)
  return (
    <p className="text-sm text-slate-700">
      <Link to={`/checklist?stage=${stage.id}`} className="font-medium text-brand-700 underline underline-offset-2">
        Checklist for this stage
      </Link>
      {': '}
      {s.required > 0 ? `${s.requiredDone} of ${s.required} required items marked done` : `${items.length} items, none of them required for every applicant`}.
    </p>
  )
}

function StageCard({
  stage,
  index,
  isNext,
  done,
  onToggle,
  audience,
  statuses,
}: {
  stage: RoadmapStage
  index: number
  isNext: boolean
  done: boolean
  onToggle: () => void
  audience: Audience
  statuses: Record<string, ProgressStatus>
}) {
  const tasks = stage.tasks.filter((t) => !t.to || isAvailable(t.to))
  const after = stage.dependsOn.map((id) => ({ id, n: ROADMAP.findIndex((s) => s.id === id) + 1, title: ROADMAP.find((s) => s.id === id)?.title ?? id }))
  return (
    <Card as="article" className={cx('scroll-mt-20', isNext && 'ring-2 ring-brand-300')}>
      <div className="flex items-start gap-3">
        <span
          className={cx(
            'grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-semibold',
            done ? 'bg-emerald-600 text-white' : isNext ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-600',
          )}
          aria-hidden="true"
        >
          {done ? <Icon name="check" className="h-4 w-4" /> : index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-slate-900">
            <span className="sr-only">Stage {index + 1}: </span>
            {stage.title}
          </h2>
          <div className="mt-1 flex flex-wrap gap-1">
            {done && <Badge tone="good">Marked done</Badge>}
            {isNext && <Badge tone="brand">Next</Badge>}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">{stage.objective}</p>
        </div>
      </div>

      <details className="group mt-3" open={isNext}>
        <summary className="flex min-h-11 cursor-pointer items-center gap-1 text-sm font-semibold text-brand-700">
          Tasks, facts and timing
          <Icon name="chevronDown" className="h-4 w-4 transition group-open:rotate-180" />
        </summary>
        <div className="mt-2 space-y-4">
          <div>
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">What to do</h3>
              <TrustBadge trust="platform-guidance" />
            </div>
            <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700">
              {tasks.map((t) => (
                <li key={t.text}>
                  {t.to ? (
                    <Link to={t.to} className="text-brand-700 underline underline-offset-2">
                      {t.text}
                    </Link>
                  ) : (
                    t.text
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-900">What to know</h3>
            <FactList facts={stage.info} showYear />
          </div>

          {after.length > 0 && (
            <p className="text-sm text-slate-700">
              <span className="font-semibold text-slate-900">Builds on: </span>
              {after.map((a, i) => (
                <span key={a.id}>
                  {i > 0 && ', '}
                  <Link to={{ hash: `#${a.id}` }} className="text-brand-700 underline underline-offset-2">
                    stage {a.n}, {a.title}
                  </Link>
                </span>
              ))}
            </p>
          )}

          <div className="rounded-xl bg-slate-50 p-3">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">When to start</h3>
              <TrustBadge trust="platform-guidance" />
            </div>
            <p className="text-sm leading-relaxed text-slate-700">{stage.timing.text}</p>
            <Sources ids={stage.timing.sourceIds} />
          </div>

          <StageChecklist stage={stage} audience={audience} statuses={statuses} />
          <Sources ids={stage.sourceIds} />
        </div>
      </details>

      <div className="mt-3 border-t border-slate-100 pt-3">
        <Button variant={done ? 'secondary' : 'primary'} onClick={onToggle}>
          {done ? 'Mark as not done' : 'Mark this stage as done'}
        </Button>
      </div>
    </Card>
  )
}

export function RoadmapPage() {
  const data = useAppData()
  const [done, setDone] = useRoadmap()
  const { profile } = data
  const entry = profile.stage ? ROADMAP_ENTRY[profile.stage] : null
  const next = nextStage(ROADMAP, done, entry)
  const nextIndex = ROADMAP.findIndex((s) => s.id === next)
  const audience = audienceOf(profile)
  const doneCount = ROADMAP.filter((s) => done[s.id]).length

  return (
    <div className="space-y-5">
      <PageHeader
        title="Roadmap"
        intro="Ten stages from understanding GKS to settling in Korea. Each stage says what it is for, what to do, what it builds on and when to start, with the official facts behind it."
        meta={
          <>
            <YearBadge label="2027 GKS-U" />
            <CheckedOn date={LAST_VERIFIED} />
          </>
        }
      />

      {profile.program === 'gks-g' && (
        <NotVerifiedNotice title="This roadmap follows GKS-U">
          You chose the graduate programme (GKS-G). It has its own guideline and dates, and the 2027 GKS-G guideline is not published yet. The stages below follow
          the 2027 GKS-U guideline.
        </NotVerifiedNotice>
      )}

      <Card>
        {next ? (
          <>
            <p className="text-sm font-medium text-slate-500">Next for you</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              Stage {nextIndex + 1}: {ROADMAP[nextIndex].title}
            </p>
            <p className="mt-1 text-sm text-slate-700">{ROADMAP[nextIndex].objective}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <ButtonLink to={`/roadmap#${next}`}>Go to stage {nextIndex + 1}</ButtonLink>
              {!profile.stage && (
                <ButtonLink to="/start" variant="secondary">
                  Pick your stage
                </ButtonLink>
              )}
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-700">You have marked every stage as done.</p>
        )}
        <p className="mt-3 text-sm text-slate-600">
          {doneCount} of {ROADMAP.length} stages marked done.
          {profile.stage && ` Your stage in Start Here: ${getStage(profile.stage).title}.`}
        </p>
        <details className="mt-2 text-sm text-slate-600">
          <summary className="min-h-11 cursor-pointer py-2 font-medium text-brand-700">How “next” is chosen</summary>
          <p className="leading-relaxed">
            The next stage is the first one you have not marked done, counting from the stage that matches your answer in Start Here (or from stage 1), then any
            earlier stage left unmarked. Marking a stage done is your own record: the app does not check your work, score it or estimate your chances.
          </p>
        </details>
      </Card>

      <ol className="space-y-4">
        {ROADMAP.map((stage, i) => (
          <li key={stage.id} id={stage.id} className="scroll-mt-20">
            <StageCard
              stage={stage}
              index={i}
              isNext={stage.id === next}
              done={!!done[stage.id]}
              onToggle={() => setDone(stage.id, !done[stage.id])}
              audience={audience}
              statuses={data.checklist}
            />
          </li>
        ))}
      </ol>

      <NextStep to="/checklist" label="Open the Master Checklist" description="Every item to prepare, with its status and official source." />
    </div>
  )
}
