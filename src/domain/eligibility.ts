import { NOT_VERIFIED_MESSAGE } from '../content/config'
import {
  GPA_SCALES,
  RULE_SETS,
  type EducationLevel,
  type EligibilityRuleSet,
  type GpaScale,
  type YesNoRule,
} from '../content/eligibility-rules'
import type { Fact, LevelId, ProgramId, SourceId } from '../content/model'
import { compareYmd, formatDay, parseYmd } from './dates'

/**
 * Eligibility Guide logic (PRD §6.3). Compares answers only with published
 * rules and returns one of the four PRD outcomes. It never estimates the
 * chance of selection. Answers are not stored anywhere.
 */

export type YesNo = 'yes' | 'no'

export interface EligibilityAnswers {
  program?: ProgramId
  /** Intended year of entry to Korea. */
  year?: number
  level?: LevelId
  citizenship?: 'IN' | 'other'
  /** Applicant or either parent holds Korean citizenship now, including dual citizenship. */
  koreanCitizen?: YesNo
  birthDate?: string
  /** GKS-G only: a current academic professor from an ODA-recipient country. */
  odaProfessor?: YesNo
  education?: EducationLevel
  /** expected: finishing, but the deadline for the intended year is not published. */
  graduation?: 'graduated' | 'expected-before' | 'expected-after' | 'expected'
  gpaScale?: GpaScale | 'other'
  gpaValue?: string
  topPercent?: YesNo | 'unsure'
  koreanSchooling?: YesNo
  finalYearInKorea?: YesNo
  previousScholarship?: YesNo
  cancelledScholarship?: YesNo
  recentWithdrawal?: YesNo
}

export type CheckStatus = 'meets' | 'verify' | 'does-not-meet' | 'unanswered'

export type Outcome = 'appears-to-meet' | 'verification-required' | 'appears-not-to-meet' | 'insufficient-information'

/** PRD §6.3 wording. */
export const OUTCOME_LABELS: Record<Outcome, string> = {
  'appears-to-meet': 'Appears to meet the published criteria',
  'verification-required': 'Potentially eligible; additional verification required',
  'appears-not-to-meet': 'Appears not to meet a published criterion',
  'insufficient-information': 'Insufficient information',
}

export interface CheckResult {
  id: string
  title: string
  status: CheckStatus
  message: string
  /** Extra caution that does not change the status. */
  caution?: string
  requirementIds: string[]
  sourceIds: SourceId[]
}

export interface EligibilityResult {
  outcome: Outcome
  outcomeLabel: string
  program: ProgramId
  intendedYear: number
  /** The rule set the answers were compared with. */
  rules: EligibilityRuleSet
  /** False when the intended year has no published guideline yet. */
  rulesPublished: boolean
  /** Label such as "2027 GKS-U" or "2027 GKS-U (latest published)". */
  rulesLabel: string
  checks: CheckResult[]
  notes: Fact[]
  alsoRequired: Fact[]
  answered: number
  total: number
}

export type GpaParse = { ok: true; value: number } | { ok: false; reason: string }

export function parseGpa(raw: string | undefined, scale: GpaScale): GpaParse {
  if (raw === undefined || raw.trim() === '') return { ok: false, reason: 'Enter your grade.' }
  const normalised = raw.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(normalised)) return { ok: false, reason: 'Use numbers only, for example 3.2 or 85.' }
  const value = Number(normalised)
  const max = GPA_SCALES.find((s) => s.id === scale)?.max ?? 100
  if (value < 0 || value > max) return { ok: false, reason: `Enter a number between 0 and ${max}.` }
  return { ok: true, value }
}

export function meetsMinimum(value: number, minimum: number): boolean {
  // Compare in thousandths to avoid floating-point surprises (2.8 stored as 2.7999…).
  return Math.round(value * 1000) >= Math.round(minimum * 1000)
}

/** The rule set for the intended year, or the latest published one as reference. */
export function rulesFor(program: ProgramId, year: number): { rules: EligibilityRuleSet; published: boolean } {
  const sets = RULE_SETS[program]
  const exact = sets.find((r) => r.year === year)
  if (exact) return { rules: exact, published: true }
  const latest = [...sets].sort((a, b) => b.year - a.year)[0]
  return { rules: latest, published: false }
}

const scaleLabel = (scale: GpaScale) => (scale === '100' ? '%' : `/${scale}`)

function check(
  id: string,
  title: string,
  ref: { requirementIds: string[]; sourceIds: SourceId[] },
  status: CheckStatus,
  message: string,
  caution?: string,
): CheckResult {
  return { id, title, status, message, caution, requirementIds: ref.requirementIds, sourceIds: ref.sourceIds }
}

function checkCitizenship(a: EligibilityAnswers, r: EligibilityRuleSet): CheckResult {
  const title = 'Citizenship'
  if (a.koreanCitizen === 'yes') return check('citizenship', title, r.citizenship, 'does-not-meet', r.citizenship.text)
  if (a.koreanCitizen === undefined || a.citizenship === undefined) {
    return check('citizenship', title, r.citizenship, 'unanswered', 'Answer both citizenship questions.')
  }
  const renounce =
    'If you or a parent held Korean citizenship in the past, you will need Korean government proof that it was given up.'
  if (a.citizenship === 'IN') {
    return check('citizenship', title, r.citizenship, 'meets', `India is an invited country, and neither you nor your parents hold Korean citizenship. ${renounce}`)
  }
  return check('citizenship', title, r.citizenship, 'verify', r.citizenship.otherCountryText)
}

function checkAge(a: EligibilityAnswers, r: EligibilityRuleSet, published: boolean, today: string): CheckResult {
  const title = 'Age'
  if (!a.birthDate) return check('age', title, r.age, 'unanswered', 'Enter your date of birth.')
  if (!parseYmd(a.birthDate) || compareYmd(a.birthDate, today) > 0 || a.birthDate < '1900-01-01') {
    return check('age', title, r.age, 'unanswered', 'Enter a valid date of birth.')
  }
  if (!published) {
    return check(
      'age',
      title,
      r.age,
      'verify',
      `The age limit for your year is not published. For reference, the ${r.label} rule was: ${r.age.text} Do not assume the same date applies to a later year.`,
    )
  }
  if (compareYmd(a.birthDate, r.age.bornOnOrAfter) >= 0) {
    return check('age', title, r.age, 'meets', `Born ${formatDay(a.birthDate, 'en-GB')}. Rule: ${r.age.text}`)
  }
  const ex = r.age.exception
  if (ex) {
    if (a.odaProfessor === 'yes' && compareYmd(a.birthDate, ex.bornOnOrAfter) >= 0) {
      return check('age', title, r.age, 'meets', `${ex.text} You will need proof of your current position.`)
    }
    if (a.odaProfessor === undefined && compareYmd(a.birthDate, ex.bornOnOrAfter) >= 0) {
      return check('age', title, r.age, 'unanswered', `You are above the general limit. Answer whether you are one of the ${ex.who}.`)
    }
  }
  return check('age', title, r.age, 'does-not-meet', `Born ${formatDay(a.birthDate, 'en-GB')}. Rule: ${r.age.text}${ex ? ` ${ex.text}` : ''}`)
}

function checkEducation(a: EligibilityAnswers, r: EligibilityRuleSet, published: boolean): CheckResult {
  const title = 'Education and graduation'
  const level = r.levels.find((l) => l.id === a.level)
  if (!level) return check('education', title, r.education, 'unanswered', 'Choose the degree level you want to apply for.')
  if (!a.education) return check('education', title, r.education, 'unanswered', 'Choose your highest qualification.')

  if (r.program === 'gks-u' && (a.education === 'bachelor' || a.education === 'master')) {
    return check(
      'education',
      title,
      r.education,
      'does-not-meet',
      'Holders of a bachelor’s degree cannot apply to GKS-U. If you are still studying for a bachelor’s degree, answer with the qualification you have already completed.',
    )
  }
  if (!level.accepts.includes(a.education)) {
    const why =
      r.program === 'gks-u' && a.education === 'associate'
        ? 'Associate-degree holders can apply only to a bachelor’s programme.'
        : `${level.label} applicants need ${level.requiredText}.`
    return check('education', title, r.education, 'does-not-meet', why)
  }

  const deadline = formatDay(r.graduation.deadline, 'en-GB')
  const ref = { requirementIds: [...r.education.requirementIds, ...r.graduation.requirementIds], sourceIds: r.education.sourceIds }
  switch (a.graduation) {
    case 'graduated':
      return check('education', title, ref, 'meets', `You hold ${level.requiredText}, which ${level.label.toLowerCase()} applicants need.`)
    case 'expected-before':
      if (!published) break
      return check(
        'education',
        title,
        ref,
        'meets',
        `You expect to graduate by ${deadline}. Apply with a certificate of expected graduation. ${r.graduation.text}`,
      )
    case 'expected-after':
      if (!published) break
      return check('education', title, ref, 'does-not-meet', `Graduating after ${deadline} does not meet the ${r.label} rule. ${r.graduation.text}`)
    case 'expected':
      break
    default:
      return check('education', title, ref, 'unanswered', 'Tell us whether you have finished this qualification.')
  }
  return check(
    'education',
    title,
    ref,
    'verify',
    `The graduation deadline for your year is not published. For reference, the ${r.label} rule was: ${r.graduation.text}`,
  )
}

function checkGrades(a: EligibilityAnswers, r: EligibilityRuleSet): CheckResult {
  const title = 'Grades'
  const g = r.grades
  const top = a.topPercent
  const india =
    a.citizenship === 'IN' && a.gpaScale === '100'
      ? 'Which Indian marks count as the CGPA of your whole high-school programme (for example Class 10 and 12 board results) is not stated in the guideline. Ask the embassy.'
      : undefined
  const topText = `top ${g.topPercent}% of your class`

  if (!a.gpaScale) {
    if (top === 'yes') return check('grades', title, g, 'meets', `You are in the ${topText}. You will need an official document showing your rank.`)
    return check('grades', title, g, 'unanswered', 'Choose your grading scale.')
  }
  if (a.gpaScale === 'other') {
    if (top === 'yes') return check('grades', title, g, 'meets', `You are in the ${topText}. You will need an official document showing your rank.`)
    return check(
      'grades',
      title,
      g,
      'verify',
      'Your scale is not one of the accepted ones (100, 4.0, 4.3, 4.5, 5.0). Ask your school for an official document describing its grading system and a converted grade it confirms. Converter websites count only if the school confirms the result.',
    )
  }
  const parsed = parseGpa(a.gpaValue, a.gpaScale)
  if (!parsed.ok) {
    if (top === 'yes') return check('grades', title, g, 'meets', `You are in the ${topText}. You will need an official document showing your rank.`)
    return check('grades', title, g, 'unanswered', parsed.reason)
  }
  const unit = scaleLabel(a.gpaScale)
  const minimum = g.minimums[a.gpaScale]
  if (meetsMinimum(parsed.value, minimum)) {
    return check('grades', title, g, 'meets', `${parsed.value}${unit} meets the minimum of ${minimum}${unit}.`, india)
  }
  if (top === 'yes') {
    return check(
      'grades',
      title,
      g,
      'meets',
      `${parsed.value}${unit} is below ${minimum}${unit}, but being in the ${topText} also meets the rule. You will need an official document showing your rank.`,
      india,
    )
  }
  if (top === 'no') {
    return check('grades', title, g, 'does-not-meet', `${parsed.value}${unit} is below ${minimum}${unit}, and you are not in the ${topText}.`, india)
  }
  if (top === 'unsure') {
    return check(
      'grades',
      title,
      g,
      'verify',
      `${parsed.value}${unit} is below ${minimum}${unit}. You would meet the rule only if you are in the ${topText}. Ask your school for an official rank.`,
      india,
    )
  }
  return check('grades', title, g, 'unanswered', `${parsed.value}${unit} is below ${minimum}${unit}. Are you in the ${topText}?`, india)
}

function checkYesNo(id: string, title: string, answer: YesNo | undefined, rule: YesNoRule, passText: string): CheckResult {
  if (answer === undefined) return check(id, title, rule, 'unanswered', 'Answer this question.')
  if (answer === 'yes') return check(id, title, rule, 'does-not-meet', rule.text)
  return check(id, title, rule, 'meets', passText)
}

export function combineOutcome(checks: CheckResult[], rulesPublished: boolean): Outcome {
  if (checks.some((c) => c.status === 'does-not-meet')) return 'appears-not-to-meet'
  if (checks.some((c) => c.status === 'unanswered')) return 'insufficient-information'
  if (!rulesPublished || checks.some((c) => c.status === 'verify')) return 'verification-required'
  return 'appears-to-meet'
}

const todayKst = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date())

export function evaluateEligibility(a: EligibilityAnswers, today: string = todayKst()): EligibilityResult {
  const program = a.program ?? 'gks-u'
  const intendedYear = a.year ?? RULE_SETS[program][0].year
  const { rules, published } = rulesFor(program, intendedYear)

  const checks: CheckResult[] = [
    checkCitizenship(a, rules),
    checkAge(a, rules, published, today),
    checkEducation(a, rules, published),
    checkGrades(a, rules),
    checkYesNo('korean-schooling', 'Schooling in Korea', a.koreanSchooling, rules.koreanSchooling, 'You did not study at a school or university in Korea.'),
    checkYesNo('final-year-korea', 'Final year in Korea', a.finalYearInKorea, rules.finalYearInKorea, 'You are not in a final year of study in Korea.'),
    checkYesNo(
      'previous-scholarship',
      'Earlier Korean government scholarship',
      a.previousScholarship,
      rules.previousScholarship,
      'You have not received a Korean government scholarship for a degree.',
    ),
    checkYesNo(
      'cancelled-scholarship',
      'Cancelled GKS scholarship',
      a.cancelledScholarship,
      rules.cancelledScholarship,
      'No GKS scholarship of yours was cancelled after it began.',
    ),
    checkYesNo(
      'recent-withdrawal',
      'Withdrawal in the last three years',
      a.recentWithdrawal,
      rules.recentWithdrawal,
      'You did not give up a GKS selection in the last three years.',
    ),
  ]

  const notes: Fact[] = [...rules.notes]
  if (!published) {
    notes.unshift({
      text: `${NOT_VERIFIED_MESSAGE} Your answers were compared with the ${rules.label} rules, the latest published.`,
      trust: 'platform-guidance',
      sourceIds: [],
    })
  }

  const outcome = combineOutcome(checks, published)
  return {
    outcome,
    outcomeLabel: OUTCOME_LABELS[outcome],
    program,
    intendedYear,
    rules,
    rulesPublished: published,
    rulesLabel: published ? rules.label : `${rules.label} (latest published)`,
    checks,
    notes,
    alsoRequired: rules.alsoRequired,
    answered: checks.filter((c) => c.status !== 'unanswered').length,
    total: checks.length,
  }
}
