import { Link, useParams } from 'react-router'
import { FactList } from '../components/Facts'
import { Icon } from '../components/Icon'
import { Badge, Callout, Card, ExternalLink, PageHeader, ProgressBar, SectionTitle } from '../components/ui'
import { cx } from '../components/cx'
import { JOURNEY } from '../content/journey'
import { percent, stageProgress, tasksFor } from '../domain/progress'
import { useAppData, useTasks } from '../../storage/hooks'
import { NotFoundPage } from './NotFoundPage'

export function JourneyPage() {
  const { profile } = useAppData()
  const [tasks] = useTasks()
  const phases = [...new Set(JOURNEY.map((s) => s.phase))]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Your journey"
        intro="The whole GKS process in ten steps, from understanding the scholarship to graduating. Tick off tasks as you go; your progress is saved on this device."
      />
      {phases.map((phase) => (
        <section key={phase} aria-labelledby={`phase-${phase}`}>
          <h2 id={`phase-${phase}`} className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            {phase}
          </h2>
          <ol className="space-y-3">
            {JOURNEY.filter((s) => s.phase === phase).map((stage) => {
              const p = stageProgress(stage, profile.program, tasks)
              const complete = p.total > 0 && p.done === p.total
              return (
                <li key={stage.id}>
                  <Link
                    to={`/journey/${stage.id}`}
                    className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-300"
                  >
                    <span
                      className={cx(
                        'grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold',
                        complete ? 'bg-emerald-600 text-white' : 'bg-brand-50 text-brand-800',
                      )}
                    >
                      {complete ? <Icon name="check" className="h-5 w-5" /> : stage.order}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{stage.title}</span>
                        {stage.depth === 'overview' && <Badge>Key facts</Badge>}
                      </span>
                      <span className="mt-2 flex items-center gap-2">
                        <ProgressBar value={percent(p.done, p.total)} label={`${stage.title} progress`} />
                        <span className="shrink-0 text-xs text-slate-500">
                          {p.done}/{p.total}
                        </span>
                      </span>
                    </span>
                    <Icon name="chevronRight" className="h-5 w-5 text-slate-400" />
                  </Link>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
    </div>
  )
}

export function StagePage() {
  const { stageId } = useParams()
  const { profile } = useAppData()
  const [tasks, setTask] = useTasks()
  const index = JOURNEY.findIndex((s) => s.id === stageId)
  if (index === -1) return <NotFoundPage />
  const stage = JOURNEY[index]
  const prev = JOURNEY[index - 1]
  const next = JOURNEY[index + 1]
  const stageTasks = tasksFor(stage, profile.program)
  const p = stageProgress(stage, profile.program, tasks)

  return (
    <div className="space-y-5">
      <PageHeader
        back={{ to: '/journey', label: 'All steps' }}
        title={`${stage.order}. ${stage.title}`}
        intro={stage.summary}
      />

      {stage.depth === 'overview' && (
        <Callout tone="neutral" title="Key facts for now">
          This step shows verified key facts. Detailed tools for life after selection arrive in a later version of the app.
        </Callout>
      )}

      <Card>
        <div className="mb-3 flex items-center justify-between gap-3">
          <SectionTitle>Your tasks</SectionTitle>
          <span className="text-sm text-slate-500">
            {p.done} of {p.total} done
          </span>
        </div>
        <ul className="space-y-1">
          {stageTasks.map((t) => (
            <li key={t.id} className="rounded-lg hover:bg-slate-50">
              <label className="flex min-h-11 cursor-pointer items-start gap-3 px-1 py-2">
                <input
                  type="checkbox"
                  checked={!!tasks[t.id]}
                  onChange={(e) => setTask(t.id, e.target.checked)}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-brand-700"
                />
                <span className="flex-1">
                  <span className={cx('text-slate-800', tasks[t.id] && 'text-slate-500 line-through')}>{t.label}</span>
                  {t.detail && <span className="mt-0.5 block text-sm text-slate-500">{t.detail}</span>}
                </span>
              </label>
              {(t.to || t.href) && (
                <div className="pb-2 pl-9">
                  {t.to && (
                    <Link to={t.to} className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
                      Open tool <Icon name="chevronRight" className="h-4 w-4" />
                    </Link>
                  )}
                  {t.href && (
                    <ExternalLink href={t.href} className="min-h-9 text-sm">
                      Open official site
                    </ExternalLink>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <SectionTitle>Key facts</SectionTitle>
        <FactList facts={stage.facts} />
      </Card>

      <nav aria-label="Step navigation" className="flex justify-between gap-3">
        {prev ? (
          <Link to={`/journey/${prev.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
            <Icon name="arrowLeft" className="h-4 w-4" /> {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link to={`/journey/${next.id}`} className="inline-flex min-h-11 items-center gap-1 text-right text-sm font-semibold text-brand-700 hover:underline">
            {next.title} <Icon name="chevronRight" className="h-4 w-4" />
          </Link>
        )}
      </nav>
    </div>
  )
}
