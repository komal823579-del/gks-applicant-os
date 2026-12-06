import { useId, useState, type ReactNode } from 'react'
import { cx } from '../components/cx'
import { Icon, type IconName } from '../components/Icon'
import { NextStep } from '../components/NextStep'
import { CheckedOn, FactList, Sources, TrustBadge, YearBadge } from '../components/trust'
import { Button, Callout, Card, ChoiceGroup, PageHeader, SectionTitle, type Tone } from '../components/ui'
import { LAST_VERIFIED, NOT_VERIFIED_MESSAGE } from '../content/config'
import { GPA_SCALES, INTENDED_YEARS, type EducationLevel, type GpaScale } from '../content/eligibility-rules'
import type { ProgramId } from '../content/model'
import { getYear, PROGRAMS } from '../content/programs'
import { formatDay } from '../domain/dates'
import {
  evaluateEligibility,
  meetsMinimum,
  parseGpa,
  rulesFor,
  type CheckStatus,
  type EligibilityAnswers,
  type Outcome,
  type YesNo,
} from '../domain/eligibility'
import { useProfile } from '../storage/hooks'

/**
 * Eligibility Guide (PRD §6.3). Answers live only in this component's state:
 * they are never written to storage or sent anywhere.
 */

const YES_NO: { value: YesNo; label: string }[] = [
  { value: 'no', label: 'No' },
  { value: 'yes', label: 'Yes' },
]

const EDUCATION_LABELS: Record<EducationLevel, string> = {
  'high-school': 'High-school diploma',
  associate: 'Associate degree',
  bachelor: 'Bachelor’s degree',
  master: 'Master’s degree',
}

const STATUS_UI: Record<CheckStatus, { icon: IconName; className: string; label: string }> = {
  meets: { icon: 'checkCircle', className: 'text-emerald-700', label: 'Meets the published rule' },
  verify: { icon: 'alert', className: 'text-amber-700', label: 'Needs verification' },
  'does-not-meet': { icon: 'xCircle', className: 'text-rose-700', label: 'Does not meet the published rule' },
  unanswered: { icon: 'helpCircle', className: 'text-slate-500', label: 'Not answered yet' },
}

const OUTCOME_UI: Record<Outcome, { tone: Tone; icon: IconName; text: string }> = {
  'appears-to-meet': {
    tone: 'good',
    icon: 'checkCircle',
    text: 'Your answers meet every published criterion this guide checks. This is not an official decision and does not mean you will be selected: the embassy, the university and NIIED decide, based on your documents.',
  },
  'verification-required': {
    tone: 'warn',
    icon: 'alert',
    text: 'Nothing you answered rules you out, but at least one point has to be confirmed with the official guideline, your embassy or the university. See the items marked “Needs verification”.',
  },
  'appears-not-to-meet': {
    tone: 'bad',
    icon: 'xCircle',
    text: 'At least one answer does not meet a published criterion. See the items marked “Does not meet”. If you think an exception applies to you, check the guideline or ask your embassy.',
  },
  'insufficient-information': {
    tone: 'neutral',
    icon: 'helpCircle',
    text: 'Answer the remaining questions to see a result.',
  },
}

function Question({ legend, hint, children }: { legend: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 border-t border-slate-100 py-4 first:border-t-0 first:pt-0">
      <legend className="float-left w-full font-medium text-slate-900">{legend}</legend>
      {hint && <div className="clear-left pt-1 text-sm text-slate-600">{hint}</div>}
      <div className="clear-left pt-3">{children}</div>
    </fieldset>
  )
}

function Options<T extends string>({ value, options, onChange }: { value: T | undefined; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const name = useId()
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const checked = value === o.value
        return (
          <label
            key={o.value}
            className={cx(
              'flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium ring-1 ring-inset transition',
              checked ? 'bg-brand-50 text-brand-900 ring-brand-400' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50',
            )}
          >
            <input type="radio" name={name} value={o.value} checked={checked} onChange={() => onChange(o.value)} className="h-4 w-4 shrink-0 accent-brand-700" />
            {o.label}
          </label>
        )
      })}
    </div>
  )
}

function todayKst(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date())
}

function Questionnaire({ program }: { program: ProgramId }) {
  const ids = useId()
  const years = INTENDED_YEARS[program]
  const [a, setA] = useState<EligibilityAnswers>({ program, year: years[0] })
  const set = (patch: Partial<EligibilityAnswers>) => setA((prev) => ({ ...prev, ...patch }))
  const [today] = useState(todayKst)

  const year = a.year ?? years[0]
  const { rules, published } = rulesFor(program, year)
  const result = evaluateEligibility({ ...a, program, year }, today)
  const deadline = formatDay(rules.graduation.deadline, 'en-GB')
  const ex = rules.age.exception
  const level = rules.levels.find((l) => l.id === a.level)

  const scale = a.gpaScale
  const parsed = scale && scale !== 'other' ? parseGpa(a.gpaValue, scale) : null
  const belowMinimum = scale && scale !== 'other' && parsed?.ok === true && !meetsMinimum(parsed.value, rules.grades.minimums[scale])
  const askRank = scale === 'other' || belowMinimum
  const gpaError = parsed?.ok === false && !!a.gpaValue?.trim()
  const outcomeUi = OUTCOME_UI[result.outcome]

  const yearHint = (y: number) => {
    const info = getYear(program, y)
    if (info?.status === 'current' && info.publicationDate) return `Guideline published ${formatDay(info.publicationDate, 'en-GB')}`
    if (info?.status === 'previous') return 'An earlier cycle'
    return `Guideline not yet published: compared with the ${rulesFor(program, y).rules.label} rules`
  }

  return (
    <div className="space-y-5">
      <Card>
        <SectionTitle>Your situation</SectionTitle>
        <p className="-mt-1 mb-4 text-sm text-slate-600">
          Your answers stay on this screen. They are not saved on this device or sent anywhere, and they are cleared when you leave the page.
        </p>

        <div className="pb-4">
          <ChoiceGroup<string>
            legend="When would you start in Korea?"
            description="GKS years are named after the year scholars arrive in Korea."
            value={String(year)}
            onChange={(v) => setA({ program, year: Number(v) })}
            options={years.map((y) => ({ value: String(y), label: `${y} ${PROGRAMS[program].shortName}`, hint: yearHint(y) }))}
            columns={2}
          />
        </div>

        {!published && (
          <div className="pb-4">
            <Callout tone="warn" icon="alert" title={`The ${year} ${PROGRAMS[program].shortName} guideline is not published`}>
              <p>{NOT_VERIFIED_MESSAGE}</p>
              <p className="mt-1">
                Your answers are compared with the {rules.label} rules, the latest published. Rules and dates can change from year to year, so this guide
                cannot confirm that you meet the {year} rules.
              </p>
            </Callout>
          </div>
        )}

        <Question legend="Which degree do you want to apply for?">
          <Options value={a.level} options={rules.levels.map((l) => ({ value: l.id, label: l.label }))} onChange={(v) => set({ level: v })} />
        </Question>

        <Question legend="Which country are you a citizen of?">
          <Options
            value={a.citizenship}
            options={[
              { value: 'IN', label: 'India' },
              { value: 'other', label: 'Another country' },
            ]}
            onChange={(v) => set({ citizenship: v })}
          />
        </Question>

        <Question legend="Do you, or does either of your parents, hold Korean citizenship now, including dual citizenship?">
          <Options value={a.koreanCitizen} options={YES_NO} onChange={(v) => set({ koreanCitizen: v })} />
        </Question>

        <Question legend="Your date of birth" hint={published ? rules.age.text : `For reference, ${rules.label}: ${rules.age.text}`}>
          <label className="block max-w-xs text-sm text-slate-600">
            <span className="sr-only">Date of birth</span>
            <input
              type="date"
              value={a.birthDate ?? ''}
              min="1900-01-01"
              max={today}
              onChange={(e) => set({ birthDate: e.target.value || undefined })}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
            />
          </label>
        </Question>

        {ex && (
          <Question legend={ex.question}>
            <Options value={a.odaProfessor} options={YES_NO} onChange={(v) => set({ odaProfessor: v })} />
          </Question>
        )}

        <Question
          legend="Which qualification are you applying with?"
          hint="The highest one you have completed, or will complete before the deadline. If you are part-way through a later degree, choose the one you have already completed."
        >
          <Options
            value={a.education}
            options={(Object.keys(EDUCATION_LABELS) as EducationLevel[]).map((e) => ({ value: e, label: EDUCATION_LABELS[e] }))}
            onChange={(v) => set({ education: v })}
          />
        </Question>

        <Question
          legend="Have you finished it?"
          hint={published ? `Deadline for expected graduates in the ${rules.label} guideline: ${deadline}.` : `For reference, ${rules.label}: ${rules.graduation.text}`}
        >
          <Options
            value={a.graduation}
            options={
              published
                ? [
                    { value: 'graduated', label: 'Yes, I have graduated' },
                    { value: 'expected-before', label: `Not yet: I will finish by ${deadline}` },
                    { value: 'expected-after', label: `Not yet: I will finish after ${deadline}` },
                  ]
                : [
                    { value: 'graduated', label: 'Yes, I have graduated' },
                    { value: 'expected', label: 'Not yet' },
                  ]
            }
            onChange={(v) => set({ graduation: v })}
          />
        </Question>

        <Question legend="Your grades" hint={`${rules.label}: ${rules.grades.text}`}>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm text-slate-700">
              Grading scale
              <select
                value={scale ?? ''}
                onChange={(e) => set({ gpaScale: (e.target.value || undefined) as GpaScale | 'other' | undefined })}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
              >
                <option value="">Choose…</option>
                {GPA_SCALES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
                <option value="other">Another scale</option>
              </select>
            </label>
            {scale && scale !== 'other' && (
              <label className="flex flex-col gap-1 text-sm text-slate-700">
                {scale === '100' ? 'Your score (%)' : 'Your CGPA'}
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={a.gpaValue ?? ''}
                  onChange={(e) => set({ gpaValue: e.target.value })}
                  aria-invalid={gpaError}
                  aria-describedby={gpaError ? `${ids}-gpa-error` : undefined}
                  placeholder={scale === '100' ? 'e.g. 85' : 'e.g. 3.2'}
                  className="min-h-11 w-32 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900"
                />
              </label>
            )}
          </div>
          {gpaError && parsed?.ok === false && (
            <p id={`${ids}-gpa-error`} className="mt-2 text-sm text-rose-700">
              {parsed.reason}
            </p>
          )}
          <p className="mt-2 text-xs text-slate-500">The guideline asks for the CGPA of the whole programme you completed at your previous school.</p>
          {askRank && (
            <div className="mt-4">
              <p className="mb-2 text-sm font-medium text-slate-800">Are you in the top {rules.grades.topPercent}% of your class?</p>
              <Options
                value={a.topPercent}
                options={[...YES_NO, { value: 'unsure', label: 'Not sure' }]}
                onChange={(v) => set({ topPercent: v })}
              />
            </div>
          )}
        </Question>

        <Question legend={rules.koreanSchooling.question}>
          <Options value={a.koreanSchooling} options={YES_NO} onChange={(v) => set({ koreanSchooling: v })} />
        </Question>
        <Question legend={rules.finalYearInKorea.question}>
          <Options value={a.finalYearInKorea} options={YES_NO} onChange={(v) => set({ finalYearInKorea: v })} />
        </Question>
        <Question legend={rules.previousScholarship.question}>
          <Options value={a.previousScholarship} options={YES_NO} onChange={(v) => set({ previousScholarship: v })} />
        </Question>
        <Question legend={rules.cancelledScholarship.question}>
          <Options value={a.cancelledScholarship} options={YES_NO} onChange={(v) => set({ cancelledScholarship: v })} />
        </Question>
        <Question legend={rules.recentWithdrawal.question}>
          <Options value={a.recentWithdrawal} options={YES_NO} onChange={(v) => set({ recentWithdrawal: v })} />
        </Question>

        <div className="pt-2">
          <Button variant="secondary" onClick={() => setA({ program, year })}>
            Clear answers
          </Button>
        </div>
      </Card>

      <section aria-labelledby={`${ids}-result`} className="space-y-4">
        <div aria-live="polite">
          <Callout tone={outcomeUi.tone} icon={outcomeUi.icon} title={result.outcomeLabel}>
            <p>{outcomeUi.text}</p>
            <p className="mt-1 text-xs">
              Compared with: {result.rulesLabel} rules · {result.answered} of {result.total} checks answered
            </p>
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
                    <p className="font-medium text-slate-900">{c.title}</p>
                    <p className={cx('text-sm font-medium', ui.className)}>{ui.label}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-slate-700">{c.message}</p>
                    {c.caution && (
                      <p className="mt-1 text-sm leading-relaxed text-amber-900">
                        <span className="font-medium">Not verified:</span> {c.caution}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <YearBadge label={result.rulesLabel} tone="neutral" />
                      {c.requirementIds.length > 0 && <span>ref. {c.requirementIds.join(', ')}</span>}
                    </div>
                    <Sources ids={c.sourceIds} />
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>

        {result.notes.length > 0 && (
          <Card>
            <SectionTitle>Good to know</SectionTitle>
            <FactList facts={result.notes} showYear />
          </Card>
        )}

        <Card>
          <SectionTitle>Also required (this guide cannot check these)</SectionTitle>
          <FactList facts={result.alsoRequired} showYear />
          {level && (
            <p className="mt-4 text-sm text-slate-600">
              {level.label} applicants need {level.requiredText}.
            </p>
          )}
        </Card>
      </section>
    </div>
  )
}

export function EligibilityPage() {
  const [profile] = useProfile()
  const [program, setProgram] = useState<ProgramId>(profile.program ?? 'gks-u')

  return (
    <div className="space-y-5">
      <PageHeader
        title="Eligibility Guide"
        intro="Compare your situation with the published eligibility rules, one by one. It does not estimate your chance of selection, and meeting these rules does not guarantee selection."
        meta={
          <>
            <TrustBadge trust="official" />
            <CheckedOn date={LAST_VERIFIED} />
          </>
        }
      />

      <Card>
        <ChoiceGroup<ProgramId>
          legend="Which programme?"
          value={program}
          onChange={setProgram}
          options={[
            { value: 'gks-u', label: 'Undergraduate (GKS-U)', hint: 'Rules from the 2027 guideline' },
            { value: 'gks-g', label: 'Graduate (GKS-G)', hint: 'Latest published rules: 2026 guideline' },
          ]}
          columns={2}
        />
      </Card>

      {/* The key resets every answer when the programme changes, so answers never carry over between rule sets. */}
      <Questionnaire key={program} program={program} />

      <NextStep to="/tracks" label="Compare the Embassy and University Tracks" description="See how the two ways to apply differ." />
    </div>
  )
}
