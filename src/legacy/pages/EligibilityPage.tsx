import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { SourceChips, VerifyBadge } from '../components/Facts'
import { Icon, type IconName } from '../components/Icon'
import { ProgramSwitcher } from '../components/ProgramSwitcher'
import { useProgramView } from '../components/useProgramView'
import { Button, Callout, Card, PageHeader, SectionTitle } from '../components/ui'
import { cx } from '../components/cx'
import { ELIGIBILITY, GPA_SCALE_LABELS, type GpaScale } from '../content/eligibility'
import type { ProgramId } from '../content/types'
import { formatDay } from '../../domain/dates'
import {
  evaluateEligibility,
  meetsGpaMinimum,
  parseGpa,
  type CheckStatus,
  type EligibilityAnswers,
  type Overall,
  type YesNo,
} from '../domain/eligibility'

function Question({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="border-t border-slate-100 py-4 first:border-t-0 first:pt-0">
      <legend className="float-left w-full font-medium text-slate-900">{label}</legend>
      {hint && <p className="clear-left pt-1 text-sm text-slate-500">{hint}</p>}
      <div className="clear-left pt-3">{children}</div>
    </fieldset>
  )
}

function Choice<T extends string>({ name, value, options, onChange }: { name: string; value: T | undefined; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const checked = value === o.value
        return (
          <label
            key={o.value}
            className={cx(
              'flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 text-sm font-medium ring-1 ring-inset transition',
              checked ? 'bg-brand-50 text-brand-900 ring-brand-400' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50',
            )}
          >
            <input type="radio" name={name} value={o.value} checked={checked} onChange={() => onChange(o.value)} className="h-4 w-4 accent-brand-700" />
            {o.label}
          </label>
        )
      })}
    </div>
  )
}

const YES_NO: { value: YesNo; label: string }[] = [
  { value: 'no', label: 'No' },
  { value: 'yes', label: 'Yes' },
]

const STATUS_UI: Record<CheckStatus, { icon: IconName; className: string; label: string }> = {
  pass: { icon: 'checkCircle', className: 'text-emerald-700', label: 'Meets' },
  fail: { icon: 'x', className: 'text-rose-700', label: 'Does not meet' },
  check: { icon: 'alert', className: 'text-amber-700', label: 'Needs checking' },
  unanswered: { icon: 'help', className: 'text-slate-400', label: 'Not answered' },
}

const OVERALL_UI: Record<Overall, { tone: 'good' | 'bad' | 'warn' | 'neutral'; title: string; text: string }> = {
  'likely-eligible': {
    tone: 'good',
    title: 'You appear to meet the basic requirements',
    text: 'Based on your answers. Final eligibility is decided by your embassy, university and NIIED, and depends on documents you submit.',
  },
  'not-eligible': {
    tone: 'bad',
    title: 'You do not appear to meet at least one requirement',
    text: 'See the items marked “Does not meet”. If you think your situation is an exception, check the guideline or ask your embassy.',
  },
  'needs-review': {
    tone: 'warn',
    title: 'Some answers need checking against the guideline',
    text: 'Nothing rules you out yet, but at least one item depends on details only the guideline or your embassy can confirm.',
  },
  incomplete: {
    tone: 'neutral',
    title: 'Answer every question to see your result',
    text: 'Your answers stay in this browser tab and are never saved or sent anywhere.',
  },
}

function Checker({ program }: { program: ProgramId }) {
  const config = ELIGIBILITY[program]
  const [a, setA] = useState<EligibilityAnswers>({})
  const set = (patch: Partial<EligibilityAnswers>) => setA((prev) => ({ ...prev, ...patch }))
  const ids = useId()
  const [todayYmd] = useState(() => new Date().toISOString().slice(0, 10))
  const result = evaluateEligibility(program, a)
  const level = config.levels.find((l) => l.id === a.levelId)
  const deadline = formatDay(config.graduation.deadline, 'en-GB')

  const gpaParsed = a.gpaScale && a.gpaScale !== 'other' ? parseGpa(a.gpaValue, a.gpaScale) : null
  const scale = a.gpaScale
  const showRank =
    scale === 'other' || (scale !== undefined && gpaParsed?.ok === true && !meetsGpaMinimum(gpaParsed.value, scale, config))
  const overall = OVERALL_UI[result.overall]

  return (
    <div className="space-y-5">
      <Callout tone={program === 'gks-g' ? 'warn' : 'brand'} icon={program === 'gks-g' ? 'alert' : 'info'} title={config.rulesLabel}>
        {config.notice}
      </Callout>

      <Card>
        <SectionTitle>Your situation</SectionTitle>
        <p className="-mt-1 mb-3 text-sm text-slate-500">Nothing you enter here is saved or sent anywhere.</p>

        <Question label="Which program are you applying for?">
          <Choice name={`${ids}-level`} value={a.levelId} options={config.levels.map((l) => ({ value: l.id, label: l.label }))} onChange={(v) => set({ levelId: v })} />
        </Question>

        <Question label="Do you hold Korean citizenship, including dual citizenship?">
          <Choice name={`${ids}-ak`} value={a.applicantKorean} options={YES_NO} onChange={(v) => set({ applicantKorean: v })} />
        </Question>

        <Question label="Does either of your parents hold Korean citizenship, including dual citizenship?">
          <Choice name={`${ids}-pk`} value={a.parentKorean} options={YES_NO} onChange={(v) => set({ parentKorean: v })} />
        </Question>

        <Question label="Date of birth" hint={config.age.text}>
          <input
            type="date"
            value={a.birthDate ?? ''}
            min="1900-01-01"
            max={todayYmd}
            onChange={(e) => set({ birthDate: e.target.value || undefined })}
            aria-label="Date of birth"
            className="min-h-11 w-full max-w-xs rounded-xl border border-slate-300 bg-white px-3 text-base"
          />
        </Question>

        {config.higherDegreeBar && (
          <Question label="Do you already hold a bachelor’s degree or higher?">
            <Choice name={`${ids}-hb`} value={a.hasBachelor} options={YES_NO} onChange={(v) => set({ hasBachelor: v })} />
          </Question>
        )}

        <Question
          label={level ? `When do you complete your ${level.qualification}?` : 'When do you complete your current qualification?'}
          hint={`Deadline in this guideline: ${deadline}.`}
        >
          <Choice
            name={`${ids}-grad`}
            value={a.graduation}
            options={[
              { value: 'graduated', label: 'Already completed' },
              { value: 'expected-before', label: `By ${deadline}` },
              { value: 'expected-after', label: `After ${deadline}` },
            ]}
            onChange={(v) => set({ graduation: v })}
          />
        </Question>

        <Question label="Your grades" hint={config.gpa.text}>
          <div className="flex flex-wrap gap-3">
            <label className="flex flex-col gap-1 text-sm text-slate-600">
              Grading scale
              <select
                value={a.gpaScale ?? ''}
                onChange={(e) => set({ gpaScale: (e.target.value || undefined) as GpaScale | 'other' | undefined })}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
              >
                <option value="">Choose…</option>
                {(Object.keys(GPA_SCALE_LABELS) as GpaScale[]).map((s) => (
                  <option key={s} value={s}>
                    {GPA_SCALE_LABELS[s]}
                  </option>
                ))}
                <option value="other">Another scale</option>
              </select>
            </label>
            {a.gpaScale && a.gpaScale !== 'other' && (
              <label className="flex flex-col gap-1 text-sm text-slate-600">
                {a.gpaScale === '100' ? 'Your score (%)' : 'Your CGPA'}
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={a.gpaValue ?? ''}
                  onChange={(e) => set({ gpaValue: e.target.value })}
                  aria-invalid={gpaParsed?.ok === false && !!a.gpaValue}
                  aria-describedby={`${ids}-gpa-err`}
                  placeholder={a.gpaScale === '100' ? 'e.g. 85' : 'e.g. 3.2'}
                  className="min-h-11 w-32 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
                />
              </label>
            )}
          </div>
          {gpaParsed?.ok === false && a.gpaValue && (
            <p id={`${ids}-gpa-err`} className="mt-2 text-sm text-rose-700">
              {gpaParsed.reason}
            </p>
          )}
          {showRank && (
            <div className="mt-4">
              <p className="mb-2 text-sm font-medium text-slate-800">Are you ranked within the top {config.gpa.classRankTopPercent}% of your class?</p>
              <Choice name={`${ids}-rank`} value={a.topRank} options={YES_NO} onChange={(v) => set({ topRank: v })} />
            </div>
          )}
        </Question>

        <Question
          label={
            program === 'gks-u'
              ? 'Did you graduate from a Korean high school or a Korean associate degree program?'
              : 'Did you graduate from a Korean high school or Korean university, or are you in the final year of a degree at a Korean university?'
          }
        >
          <Choice name={`${ids}-ke`} value={a.koreanEducation} options={YES_NO} onChange={(v) => set({ koreanEducation: v })} />
        </Question>

        <Question label={program === 'gks-u' ? 'Have you previously received a Korean government scholarship for a degree program?' : 'Have you previously received a scholarship from the Korean government?'}>
          <Choice name={`${ids}-ps`} value={a.previousScholarship} options={YES_NO} onChange={(v) => set({ previousScholarship: v })} />
        </Question>

        <Question label="In the past 3 years, were you a final GKS candidate who withdrew or was disqualified?">
          <Choice name={`${ids}-wd`} value={a.withdrawnRecently} options={YES_NO} onChange={(v) => set({ withdrawnRecently: v })} />
        </Question>

        <div className="pt-2">
          <Button variant="secondary" onClick={() => setA({})}>
            Clear answers
          </Button>
        </div>
      </Card>

      <section aria-labelledby={`${ids}-result`}>
        <div aria-live="polite" className="mb-3">
          <Callout tone={overall.tone} icon={result.overall === 'likely-eligible' ? 'checkCircle' : result.overall === 'incomplete' ? 'help' : 'alert'} title={overall.title}>
            {overall.text}
            <span className="mt-1 block text-xs">
              {result.answered} of {result.total} checks answered
            </span>
          </Callout>
        </div>
        <Card>
          <SectionTitle id={`${ids}-result`}>Check by check</SectionTitle>
          <ul className="divide-y divide-slate-100">
            {result.checks.map((c) => {
              const ui = STATUS_UI[c.status]
              return (
                <li key={c.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                  <Icon name={ui.icon} className={cx('mt-0.5 h-5 w-5 shrink-0', ui.className)} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900">
                      {c.title} <span className={cx('text-sm font-normal', ui.className)}>· {ui.label}</span>
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{c.message}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <VerifyBadge verification={c.verification} />
                      <SourceChips ids={c.sourceIds} />
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      </section>

      <Card>
        <SectionTitle>Also check yourself</SectionTitle>
        <ul className="space-y-3">
          {config.alsoCheck.map((item) => (
            <li key={item.text} className="text-sm leading-relaxed text-slate-700">
              {item.text}
              <SourceChips ids={item.sourceIds} className="mt-1" />
            </li>
          ))}
          {config.age.exceptionNote && (
            <li className="text-sm leading-relaxed text-slate-700">
              {config.age.exceptionNote}
              <SourceChips ids={config.age.sourceIds} className="mt-1" />
            </li>
          )}
        </ul>
        <p className="mt-4 text-sm">
          Next:{' '}
          <Link to="/documents" className="font-semibold text-brand-700 hover:underline">
            build your document checklist
          </Link>
        </p>
      </Card>
    </div>
  )
}

export function EligibilityPage() {
  const [program, setProgram] = useProgramView()
  return (
    <div className="space-y-5">
      <PageHeader
        title="Eligibility check"
        intro="A quick self-check against the official requirements. It is not an official decision — the embassy, university and NIIED decide."
      />
      <ProgramSwitcher value={program} onChange={setProgram} />
      {/* key resets the form when switching program, so answers never leak between rule sets */}
      <Checker key={program} program={program} />
    </div>
  )
}
