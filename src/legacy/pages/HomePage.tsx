import { Link } from 'react-router'
import { Icon, type IconName } from '../components/Icon'
import { InstallCard } from '../components/InstallCard'
import { Badge, Card, ProgressBar, SectionTitle } from '../components/ui'
import { CURRENT_CYCLE_BY_PROGRAM, PROGRAM_LABELS } from '../content/cycles'
import { JOURNEY } from '../content/journey'
import { LAST_VERIFIED } from '../content/meta'
import type { ProgramId } from '../content/types'
import { describeCountdown, eventStatus, formatDay, nextEvent } from '../../domain/dates'
import { currentStage, documentProgress, documentsFor, journeyProgress, percent, tasksFor } from '../domain/progress'
import { eventsForTrack, TRACK_LABELS } from '../domain/timeline'
import { setUi, useAppData, useProfile, useTasks } from '../../storage/hooks'
import { useInstall, useNow } from '../../pwa/usePwa'
import { LocalTime } from '../components/LocalTime'

function ProgramPicker({ onPick }: { onPick: (p: ProgramId) => void }) {
  const options: { id: ProgramId; title: string; text: string }[] = [
    { id: 'gks-u', title: 'Undergraduate (GKS-U)', text: "Associate or bachelor's degree. For high-school graduates." },
    { id: 'gks-g', title: 'Graduate (GKS-G)', text: "Master's or doctoral degree, or a research program." },
  ]
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onPick(o.id)}
          className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-brand-300 hover:shadow"
        >
          <span className="block font-semibold text-slate-900">{o.title}</span>
          <span className="mt-1 block text-sm text-slate-600">{o.text}</span>
        </button>
      ))}
    </div>
  )
}

const TOOLS: { to: string; icon: IconName; title: string; text: string }[] = [
  { to: '/eligibility', icon: 'checkCircle', title: 'Eligibility check', text: 'Age, grades, citizenship' },
  { to: '/documents', icon: 'doc', title: 'Documents', text: 'Your personal checklist' },
  { to: '/timeline', icon: 'calendar', title: 'Timeline', text: 'Every date, in your time zone' },
  { to: '/programs', icon: 'layers', title: 'Tracks & universities', text: 'Embassy vs University, Type A/B' },
  { to: '/benefits', icon: 'gift', title: 'Benefits', text: 'Allowance, tuition, airfare' },
  { to: '/faq', icon: 'help', title: 'FAQ', text: 'Common questions answered' },
]

export function HomePage() {
  const data = useAppData()
  const [profile, setProfile] = useProfile()
  const [tasks, setTask] = useTasks()
  const now = useNow()
  const install = useInstall()

  if (!profile.program) {
    return (
      <div className="space-y-5">
        <section className="rounded-3xl bg-gradient-to-br from-brand-900 to-brand-700 p-6 text-white shadow-lg">
          <p className="text-sm font-medium text-brand-200">Global Korea Scholarship</p>
          <h1 className="mt-1 text-2xl font-bold leading-tight sm:text-3xl">Your GKS journey, from first step to arrival in Korea</h1>
          <p className="mt-3 leading-relaxed text-brand-100">
            Check your eligibility, build your document checklist, track every deadline and know what comes next. Every fact is checked against
            the official NIIED guidelines and linked to its source.
          </p>
          <p className="mt-3 text-sm text-brand-200">Free · no account · your progress stays on this device · works offline</p>
        </section>
        <Card>
          <SectionTitle>Which program are you applying for?</SectionTitle>
          <p className="text-sm text-slate-600">You can change this any time in Settings.</p>
          <ProgramPicker onPick={(p) => setProfile({ program: p })} />
        </Card>
      </div>
    )
  }

  const program = profile.program
  const cycle = CURRENT_CYCLE_BY_PROGRAM[program]
  const events = eventsForTrack(cycle, profile.track)
  const upcoming = nextEvent(events, now)
  const journey = journeyProgress(JOURNEY, program, tasks)
  const docs = documentsFor(program, profile.levelId, profile.track)
  const docProg = documentProgress(docs, data.documents)
  const stage = currentStage(JOURNEY, program, tasks)
  const openTasks = tasksFor(stage, program).filter((t) => !tasks[t.id]).slice(0, 3)
  const level = cycle.levels.find((l) => l.id === profile.levelId)
  const showInstall = !data.ui.installHintDismissed && (install.canPrompt || install.iosManual)

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-medium text-brand-700">{PROGRAM_LABELS[program].long}</p>
        <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">Your GKS journey</h1>
        <p className="mt-1 text-sm text-slate-600">
          {level ? level.label : 'Level not chosen'} · {TRACK_LABELS[profile.track]} ·{' '}
          <Link to="/settings" className="font-medium text-brand-700 underline-offset-2 hover:underline">
            Edit
          </Link>
        </p>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={cycle.role === 'current' ? 'brand' : 'warn'}>{cycle.role === 'current' ? 'Current cycle' : 'Latest published rules'}</Badge>
          <span className="text-sm font-semibold text-slate-900">{cycle.shortName}</span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{cycle.statusSummary}</p>
        {upcoming && cycle.role === 'current' ? (
          <div className="mt-4 rounded-xl bg-brand-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
              {eventStatus(upcoming.date, now) === 'ongoing' ? 'Happening now' : 'Next milestone'}
            </p>
            <p className="mt-1 font-semibold text-slate-900">{upcoming.title}</p>
            {upcoming.track !== 'all' && (
              <p className="mt-0.5">
                <Badge>{TRACK_LABELS[upcoming.track]} only</Badge>
              </p>
            )}
            <p className="text-sm text-slate-700">{upcoming.date.display}</p>
            <LocalTime event={upcoming} />
            <p className="mt-1 text-sm font-medium text-brand-800">{describeCountdown(upcoming, now)}</p>
          </div>
        ) : (
          <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
            {cycle.nextCycle[0]?.text}
          </div>
        )}
        <Link to="/timeline" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
          Full timeline <Icon name="chevronRight" className="h-4 w-4" />
        </Link>
      </Card>

      <Card>
        <SectionTitle>Your progress</SectionTitle>
        <div className="space-y-4">
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-medium text-slate-700">Journey steps</span>
              <span className="text-slate-500">
                {journey.done} of {journey.total}
              </span>
            </div>
            <ProgressBar value={percent(journey.done, journey.total)} label="Journey steps completed" />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-medium text-slate-700">Required documents ready</span>
              <span className="text-slate-500">
                {docProg.requiredDone} of {docProg.requiredTotal}
              </span>
            </div>
            <ProgressBar value={percent(docProg.requiredDone, docProg.requiredTotal)} label="Required documents ready" />
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-baseline justify-between gap-2">
          <SectionTitle>
            Up next: {stage.order}. {stage.title}
          </SectionTitle>
        </div>
        {openTasks.length > 0 ? (
          <ul className="space-y-1">
            {openTasks.map((t) => (
              <li key={t.id}>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg px-1 py-2 hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={!!tasks[t.id]}
                    onChange={(e) => setTask(t.id, e.target.checked)}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-brand-700"
                  />
                  <span className="text-slate-800">{t.label}</span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-600">You’ve completed every step in the guide. Well done!</p>
        )}
        <Link to={`/journey/${stage.id}`} className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
          Open this step <Icon name="chevronRight" className="h-4 w-4" />
        </Link>
      </Card>

      {showInstall && <InstallCard onDismiss={() => setUi({ installHintDismissed: true })} />}

      <section>
        <SectionTitle>Tools</SectionTitle>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {TOOLS.map((t) => (
            <li key={t.to}>
              <Link to={t.to} className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-brand-300">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon name={t.icon} />
                </span>
                <span className="mt-3 font-semibold text-slate-900">{t.title}</span>
                <span className="mt-0.5 text-sm text-slate-500">{t.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <p className="flex items-start gap-2 rounded-xl bg-white p-3 text-xs leading-relaxed text-slate-500 ring-1 ring-slate-200">
        <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Content verified against official guidelines on {formatDay(LAST_VERIFIED, 'en-GB')}. Items marked <strong>Verify</strong> were found in only
          one source — confirm them before relying on them.
        </span>
      </p>
    </div>
  )
}
