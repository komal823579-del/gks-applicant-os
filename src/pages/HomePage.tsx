import { Link } from 'react-router'
import { VISIBLE_SECTIONS } from '../app/nav'
import { CycleStatus } from '../components/CycleStatus'
import { Fold } from '../components/fold'
import { Icon } from '../components/Icon'
import { GksuKeyNumbers } from '../components/keyNumbers'
import { InstallCard } from '../components/InstallCard'
import { StageCard } from '../components/Stage'
import { TRUST_DESCRIPTIONS } from '../components/labels'
import { TrustBadge } from '../components/trust'
import { ButtonLink, Card, LinkRow, SectionTitle } from '../components/ui'
import { getStage } from '../content/stages'
import { useNow } from '../pwa/usePwa'
import { setUi, useAppData } from '../storage/hooks'

const JOURNEY = [
  'Understand GKS',
  'Check eligibility',
  'Choose a track and universities',
  'Collect and authenticate documents',
  'Write your statements',
  'Apply',
  'Selection rounds',
  'After selection',
  'Before departure',
  'Arrival in Korea',
]

export function HomePage() {
  const data = useAppData()
  const now = useNow()
  const stage = data.profile.stage ? getStage(data.profile.stage) : null

  return (
    <div className="space-y-6">
      <section aria-labelledby="home-title">
        <h1 id="home-title" className="text-3xl font-bold tracking-tight text-slate-900">
          Your Global Korea Scholarship journey, step by step
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-700">
          Understand GKS, check the published rules, prepare your documents and plan life in Korea. Every rule shows its official source, its year and the date
          it was checked.
        </p>
        <ul className="mt-3 flex flex-wrap gap-1.5 text-xs font-medium text-slate-700" aria-label="About this app">
          {['GKS-U and GKS-G', 'Extra detail for India', 'Free, no account', 'Works offline', 'Progress stays on this device'].map((t) => (
            <li key={t} className="rounded-full bg-white px-2.5 py-1 ring-1 ring-inset ring-slate-200">
              {t}
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <ButtonLink to="/start">
            <Icon name="flag" className="h-4 w-4" />
            {stage ? 'Change your stage' : 'Start here'}
          </ButtonLink>
          <ButtonLink to="/gks-101" variant="secondary">
            What is GKS?
          </ButtonLink>
        </div>
      </section>

      {stage && (
        <section aria-label="Your stage">
          <p className="mb-2 text-sm text-slate-600">
            Your stage: <span className="font-semibold text-slate-900">{stage.title}</span> ·{' '}
            <Link to="/start" className="font-medium text-brand-700 underline underline-offset-2">
              change
            </Link>
          </p>
          <StageCard stage={stage} now={now} />
        </section>
      )}

      <CycleStatus now={now} />

      <GksuKeyNumbers />

      <Fold id="trust" icon="shield" title="Official information first" hint="Where the rules come from, and how our own advice is labelled.">
        <p className="text-sm leading-relaxed text-slate-700">
          Rules come from NIIED’s own guidelines and notices, the embassy and university files, and government pages. Where the English and Korean guidelines
          differ, the Korean original is followed and both versions are on the{' '}
          <Link to="/differences" className="font-medium text-brand-700 underline underline-offset-2">
            Korean vs English
          </Link>{' '}
          page. Anything we could not confirm is marked, and our own advice is always labelled.
        </p>
        <ul className="space-y-2 text-sm">
          {(['official', 'platform-guidance', 'unverified'] as const).map((t) => (
            <li key={t} className="flex flex-wrap items-center gap-2">
              <TrustBadge trust={t} />
              <span className="text-slate-600">{TRUST_DESCRIPTIONS[t]}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-slate-600">
          This app is independent and not affiliated with NIIED. It never estimates your chance of selection.{' '}
          <Link to="/sources" className="font-medium text-brand-700 underline underline-offset-2">
            See all sources
          </Link>
        </p>
      </Fold>

      <Card>
        <SectionTitle>The journey</SectionTitle>
        <ol className="grid gap-2 sm:grid-cols-2">
          {JOURNEY.map((step, i) => (
            <li key={step} className="flex items-center gap-3 text-sm text-slate-800">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-800">{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>
      </Card>

      {VISIBLE_SECTIONS.filter((s) => s.id !== 'home').map((s) => (
        <Card key={s.id}>
          <SectionTitle>{s.label}</SectionTitle>
          {s.intro && <p className="-mt-1 mb-2 text-sm text-slate-600">{s.intro}</p>}
          <div className="-mx-2">
            {s.pages.map((p) => (
              <LinkRow key={p.to} to={p.to} icon={p.icon} title={p.title} description={p.description} />
            ))}
          </div>
        </Card>
      ))}

      {!data.ui.installHintDismissed && <InstallCard onDismiss={() => setUi({ installHintDismissed: true })} />}
    </div>
  )
}
