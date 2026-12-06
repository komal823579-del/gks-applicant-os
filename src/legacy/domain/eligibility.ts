import { ELIGIBILITY, GPA_SCALE_MAX, type EligibilityConfig, type GpaScale } from '../content/eligibility'
import type { ProgramId, SourceId, Verification } from '../content/types'
import { ageOn, compareYmd, formatDay, parseYmd } from '../../domain/dates'

export type YesNo = 'yes' | 'no'

export interface EligibilityAnswers {
  levelId?: string
  applicantKorean?: YesNo
  parentKorean?: YesNo
  birthDate?: string
  graduation?: 'graduated' | 'expected-before' | 'expected-after'
  gpaScale?: GpaScale | 'other'
  gpaValue?: string
  topRank?: YesNo
  hasBachelor?: YesNo
  koreanEducation?: YesNo
  previousScholarship?: YesNo
  withdrawnRecently?: YesNo
}

export type CheckStatus = 'pass' | 'fail' | 'check' | 'unanswered'

export interface CheckResult {
  id: string
  title: string
  status: CheckStatus
  message: string
  sourceIds: SourceId[]
  verification: Verification
}

export type Overall = 'likely-eligible' | 'not-eligible' | 'needs-review' | 'incomplete'

export interface EligibilityResult {
  overall: Overall
  checks: CheckResult[]
  answered: number
  total: number
}

const today = () => new Date().toISOString().slice(0, 10)

export type GpaParse = { ok: true; value: number } | { ok: false; reason: string }

export function parseGpa(raw: string | undefined, scale: GpaScale): GpaParse {
  if (raw === undefined || raw.trim() === '') return { ok: false, reason: 'Enter your grade.' }
  const normalised = raw.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(normalised)) return { ok: false, reason: 'Use numbers only, for example 3.2 or 85.' }
  const value = Number(normalised)
  const max = GPA_SCALE_MAX[scale]
  if (value < 0 || value > max) return { ok: false, reason: `Must be between 0 and ${max}.` }
  return { ok: true, value }
}

export function meetsGpaMinimum(value: number, scale: GpaScale, config: EligibilityConfig): boolean {
  // Round to avoid binary floating point surprises such as 2.8 being stored as 2.7999…
  return Math.round(value * 1000) >= Math.round(config.gpa.minimums[scale] * 1000)
}

function checkCitizenship(a: EligibilityAnswers, c: EligibilityConfig): CheckResult {
  const base = { id: 'citizenship', title: 'Citizenship', sourceIds: c.citizenship.sourceIds, verification: 'confirmed' as const }
  if (a.applicantKorean === 'yes' || a.parentKorean === 'yes') {
    return { ...base, status: 'fail', message: c.citizenship.text }
  }
  if (a.applicantKorean === 'no' && a.parentKorean === 'no') {
    return {
      ...base,
      status: 'pass',
      message:
        'Neither you nor your parents hold Korean citizenship. If anyone in your family ever held it, you will need official proof that it was lost.',
    }
  }
  return { ...base, status: 'unanswered', message: 'Answer both citizenship questions.' }
}

function checkAge(a: EligibilityAnswers, c: EligibilityConfig, todayYmd: string): CheckResult {
  const base = { id: 'age', title: 'Age', sourceIds: c.age.sourceIds, verification: 'confirmed' as const }
  if (!a.birthDate) return { ...base, status: 'unanswered', message: 'Enter your date of birth.' }
  if (!parseYmd(a.birthDate) || compareYmd(a.birthDate, todayYmd) > 0 || a.birthDate < '1900-01-01') {
    return { ...base, status: 'unanswered', message: 'Enter a valid date of birth.' }
  }
  const age = ageOn(a.birthDate, c.age.asOf)
  const ageText = `You will be ${age} on ${formatDay(c.age.asOf, 'en-GB')}.`
  const cmp = compareYmd(a.birthDate, c.age.bornAfter)
  if (cmp > 0) return { ...base, status: 'pass', message: `${ageText} Rule: ${c.age.text}` }
  if (cmp === 0) {
    return {
      ...base,
      status: 'check',
      message: `You were born exactly on the cut-off date. The rule reads “${c.age.text}” — confirm with your embassy or NIIED.`,
    }
  }
  const exception = c.age.exceptionNote ? ` ${c.age.exceptionNote}` : ''
  return { ...base, status: 'fail', message: `${ageText} Rule: ${c.age.text}${exception}` }
}

function checkEducation(a: EligibilityAnswers, c: EligibilityConfig): CheckResult {
  const base = { id: 'education', title: 'Education and graduation date', sourceIds: c.graduation.sourceIds, verification: 'confirmed' as const }
  const level = c.levels.find((l) => l.id === a.levelId)
  if (!level) return { ...base, status: 'unanswered', message: 'Choose the program you are applying for.' }
  if (c.higherDegreeBar && a.hasBachelor === 'yes') {
    return { ...base, sourceIds: c.higherDegreeBar.sourceIds, status: 'fail', message: c.higherDegreeBar.text }
  }
  if (c.higherDegreeBar && a.hasBachelor === undefined) {
    return { ...base, status: 'unanswered', message: "Tell us whether you already hold a bachelor's degree." }
  }
  const deadline = formatDay(c.graduation.deadline, 'en-GB')
  switch (a.graduation) {
    case 'graduated':
      return { ...base, status: 'pass', message: `You already hold your ${level.qualification}.` }
    case 'expected-before':
      return {
        ...base,
        status: 'pass',
        message: `You expect to complete your ${level.qualification} by ${deadline}. Apply with a certificate of expected graduation. ${c.graduation.text}`,
      }
    case 'expected-after':
      return { ...base, status: 'fail', message: `Graduating after ${deadline} is not eligible in this cycle. ${c.graduation.text}` }
    default:
      return { ...base, status: 'unanswered', message: 'Tell us when you complete your current qualification.' }
  }
}

function checkGrades(a: EligibilityAnswers, c: EligibilityConfig): CheckResult {
  const base = { id: 'grades', title: 'Grades', sourceIds: c.gpa.sourceIds, verification: 'confirmed' as const }
  const rankPass = a.topRank === 'yes'
  if (!a.gpaScale) {
    if (rankPass) return { ...base, status: 'pass', message: `You rank within the top ${c.gpa.classRankTopPercent}% of your class. ${c.gpa.text}` }
    return { ...base, status: 'unanswered', message: 'Choose your grading scale.' }
  }
  if (a.gpaScale === 'other') {
    if (rankPass) return { ...base, status: 'pass', message: `You rank within the top ${c.gpa.classRankTopPercent}% of your class.` }
    return {
      ...base,
      status: 'check',
      message:
        'Your scale is not one of the accepted ones (4.0, 4.3, 4.5, 5.0, 100). Convert your CGPA to one of them, or show a top-20% class rank, and include the converted transcript as a supplementary document.',
    }
  }
  const parsed = parseGpa(a.gpaValue, a.gpaScale)
  if (!parsed.ok) {
    if (rankPass) return { ...base, status: 'pass', message: `You rank within the top ${c.gpa.classRankTopPercent}% of your class.` }
    return { ...base, status: 'unanswered', message: parsed.reason }
  }
  const minimum = c.gpa.minimums[a.gpaScale]
  const scaleLabel = a.gpaScale === '100' ? '%' : `/${a.gpaScale}`
  if (meetsGpaMinimum(parsed.value, a.gpaScale, c)) {
    return {
      ...base,
      status: 'pass',
      message: `${parsed.value}${scaleLabel} meets the minimum of ${minimum}${scaleLabel}.`,
    }
  }
  if (rankPass) {
    return {
      ...base,
      status: 'pass',
      message: `${parsed.value}${scaleLabel} is below ${minimum}${scaleLabel}, but a top-${c.gpa.classRankTopPercent}% class rank meets the requirement. You will need official proof of your rank.`,
    }
  }
  if (a.topRank === 'no') {
    return {
      ...base,
      status: 'fail',
      message: `${parsed.value}${scaleLabel} is below the minimum of ${minimum}${scaleLabel}, and you are not in the top ${c.gpa.classRankTopPercent}% of your class.`,
    }
  }
  return {
    ...base,
    status: 'unanswered',
    message: `${parsed.value}${scaleLabel} is below ${minimum}${scaleLabel}. Are you in the top ${c.gpa.classRankTopPercent}% of your class?`,
  }
}

function yesNoCheck(
  id: string,
  title: string,
  answer: YesNo | undefined,
  rule: { text: string; sourceIds: SourceId[]; verification: Verification },
  onYes: 'fail' | 'check',
  passMessage: string,
): CheckResult {
  const base = { id, title, sourceIds: rule.sourceIds, verification: rule.verification }
  if (answer === undefined) return { ...base, status: 'unanswered', message: 'Answer this question.' }
  if (answer === 'no') return { ...base, status: 'pass', message: passMessage }
  // A rule we could only confirm in one source never produces a hard "fail".
  const status = rule.verification === 'verify' ? 'check' : onYes
  return { ...base, status, message: rule.text }
}

export function evaluateEligibility(
  program: ProgramId,
  answers: EligibilityAnswers,
  todayYmd: string = today(),
): EligibilityResult {
  const c = ELIGIBILITY[program]
  const checks: CheckResult[] = [
    checkCitizenship(answers, c),
    checkAge(answers, c, todayYmd),
    checkEducation(answers, c),
    checkGrades(answers, c),
    yesNoCheck(
      'korean-education',
      'Studies in Korea',
      answers.koreanEducation,
      c.koreanEducation,
      'fail',
      'No previous graduation from a Korean school or university.',
    ),
    yesNoCheck(
      'previous-scholarship',
      'Previous Korean government scholarship',
      answers.previousScholarship,
      c.previousScholarship,
      'check',
      'No previous Korean government scholarship.',
    ),
    yesNoCheck(
      'withdrawn',
      'Previous GKS withdrawal or disqualification',
      answers.withdrawnRecently,
      c.withdrawnRecently,
      'fail',
      'No withdrawal or disqualification as a GKS final candidate in the past 3 years.',
    ),
  ]

  const answered = checks.filter((ch) => ch.status !== 'unanswered').length
  let overall: Overall = 'likely-eligible'
  if (checks.some((ch) => ch.status === 'fail')) overall = 'not-eligible'
  else if (checks.some((ch) => ch.status === 'unanswered')) overall = 'incomplete'
  else if (checks.some((ch) => ch.status === 'check')) overall = 'needs-review'

  return { overall, checks, answered, total: checks.length }
}
