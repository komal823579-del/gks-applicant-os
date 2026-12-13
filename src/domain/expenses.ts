import type { Coverage } from '../content/model'
import {
  COVERAGE_LABELS,
  COVERAGE_ORDER,
  EXPENSE_CATEGORIES,
  PHASES,
  TYPE_LABELS,
  YEAR_LABEL,
  type ExpensePhase,
  type ExpenseType,
  type PlannerCategory,
} from '../content/tools/expenses'
import { MAX_AMOUNT, MAX_ENTRIES, type Currency, type ExpensePlan } from '../storage/schema'

/**
 * Expense planner logic (PRD §6.9): the user's budget lines, their totals and
 * the plain-text export. Amounts are the user's own estimates in one currency;
 * the app has no exchange rates and never converts them.
 */

export const CUSTOM_PREFIX = 'custom-'

/**
 * Lines the user may add. Storage keeps at most MAX_ENTRIES lines, and every
 * planner category must still fit, so the user's own lines get what is left.
 */
export const MAX_CUSTOM_LINES = MAX_ENTRIES - EXPENSE_CATEGORIES.length

/** Lines the user added are grouped on their own: the app does not classify them. */
export type Group<T extends string> = T | 'custom'

export interface BudgetLine {
  id: string
  label: string
  custom: boolean
  /** Null for lines the user added. */
  category: PlannerCategory | null
  amount: number | null
  skip: boolean
}

export interface BudgetTotals {
  /** Sum of every amount entered on a line that is not marked "not needed". */
  total: number
  byPhase: Record<Group<ExpensePhase>, number>
  byType: Record<Group<ExpenseType>, number>
  byCoverage: Record<Group<Coverage>, number>
  /** Lines with an amount that count towards the total. */
  entered: number
  /** Lines that are needed but have no amount yet. */
  missing: number
  /** Lines marked "not needed". */
  skipped: number
}

export const isCustomId = (id: string) => id.startsWith(CUSTOM_PREFIX)

function customNumber(id: string): number {
  const n = Number(id.slice(CUSTOM_PREFIX.length))
  return Number.isInteger(n) && n > 0 ? n : 0
}

/** Ids of the lines the user added, oldest first. */
export function customIds(plan: ExpensePlan): string[] {
  return Object.keys(plan.lines)
    .filter(isCustomId)
    .sort((a, b) => customNumber(a) - customNumber(b))
}

/** The id for a new line the user adds: "custom-<n>", one above the highest in use. */
export function nextCustomId(plan: ExpensePlan): string {
  const highest = Math.max(0, ...customIds(plan).map(customNumber))
  return `${CUSTOM_PREFIX}${highest + 1}`
}

/** Whether the user can add another line of their own. */
export function canAddCustom(plan: ExpensePlan): boolean {
  return customIds(plan).length < MAX_CUSTOM_LINES
}

/** Planner categories in order, then the user's own lines in the order they were added. */
export function budgetLines(plan: ExpensePlan, categories: PlannerCategory[] = EXPENSE_CATEGORIES): BudgetLine[] {
  const planned = categories.map((c): BudgetLine => {
    const line = plan.lines[c.id]
    return { id: c.id, label: c.title, custom: false, category: c, amount: line?.amount ?? null, skip: line?.skip === true }
  })
  const custom = customIds(plan).map((id): BudgetLine => {
    const line = plan.lines[id]
    return { id, label: line.label ?? '', custom: true, category: null, amount: line.amount, skip: line.skip === true }
  })
  return [...planned, ...custom]
}

/** Amounts are added in hundredths, so 0.1 + 0.2 is 0.3. */
const toCents = (n: number) => Math.round(n * 100)
const fromCents = (n: number) => n / 100

export function budgetTotals(lines: BudgetLine[]): BudgetTotals {
  const cents = {
    total: 0,
    byPhase: { 'before-application': 0, 'after-selection': 0, custom: 0 } as Record<Group<ExpensePhase>, number>,
    byType: { required: 0, optional: 0, custom: 0 } as Record<Group<ExpenseType>, number>,
    byCoverage: { covered: 0, 'potentially-covered': 0, 'not-covered': 0, unknown: 0, custom: 0 } as Record<Group<Coverage>, number>,
  }
  let entered = 0
  let missing = 0
  let skipped = 0
  for (const line of lines) {
    if (line.skip) {
      skipped++
      continue
    }
    if (line.amount === null) {
      missing++
      continue
    }
    const a = toCents(line.amount)
    entered++
    cents.total += a
    const c = line.category
    cents.byPhase[c ? c.phase : 'custom'] += a
    cents.byType[c ? c.expenseType : 'custom'] += a
    cents.byCoverage[c ? c.coverage : 'custom'] += a
  }
  const convert = <K extends string>(r: Record<K, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, fromCents(v as number)])) as Record<K, number>
  return {
    total: fromCents(cents.total),
    byPhase: convert(cents.byPhase),
    byType: convert(cents.byType),
    byCoverage: convert(cents.byCoverage),
    entered,
    missing,
    skipped,
  }
}

export type AmountInput = { ok: true; amount: number | null } | { ok: false; error: string }

/**
 * Reads an amount typed by the user. Spaces and thousands separators
 * (1,50,000 or 150,000) are ignored; up to two decimals. Empty means "no amount".
 */
export function parseAmount(input: string): AmountInput {
  const cleaned = input.replace(/[\s,_]/g, '')
  if (cleaned === '') return { ok: true, amount: null }
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return { ok: false, error: 'Enter a number, for example 1500 or 1500.50.' }
  const amount = Number(cleaned)
  if (amount > MAX_AMOUNT) return { ok: false, error: `Enter at most ${new Intl.NumberFormat('en-GB').format(MAX_AMOUNT)}.` }
  return { ok: true, amount }
}

/** "1,00,000" for rupees (Indian grouping); "100,000" otherwise. */
export function formatNumber(amount: number, currency: Currency): string {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-GB', { maximumFractionDigits: 2 }).format(amount)
}

/** "INR 1,00,000", "KRW 750,000", "USD 40.5". The currency code avoids any doubt about symbols. */
export function formatAmount(amount: number, currency: Currency): string {
  return `${currency} ${formatNumber(amount, currency)}`
}

const OWN_LINES = 'Your own lines'

export const GROUP_LABELS = {
  phase: { 'before-application': PHASES[0].title, 'after-selection': PHASES[1].title, custom: OWN_LINES },
  type: { required: TYPE_LABELS.required, optional: TYPE_LABELS.optional, custom: OWN_LINES },
  coverage: { ...COVERAGE_LABELS, custom: `${OWN_LINES} (not tagged)` },
} as const

const PHASE_ORDER: Group<ExpensePhase>[] = ['before-application', 'after-selection', 'custom']
const TYPE_ORDER: Group<ExpenseType>[] = ['required', 'optional', 'custom']
const COVERAGE_GROUPS: Group<Coverage>[] = [...COVERAGE_ORDER, 'custom']

export interface Breakdown {
  id: 'phase' | 'type' | 'coverage'
  title: string
  rows: { key: string; label: string; amount: number }[]
}

/** Rows of each breakdown, in display order, for the page and the export. */
export function breakdowns(totals: BudgetTotals): Breakdown[] {
  return [
    { id: 'phase', title: 'By phase', rows: PHASE_ORDER.map((k) => ({ key: k, label: GROUP_LABELS.phase[k], amount: totals.byPhase[k] })) },
    { id: 'type', title: 'Required and optional', rows: TYPE_ORDER.map((k) => ({ key: k, label: GROUP_LABELS.type[k], amount: totals.byType[k] })) },
    { id: 'coverage', title: 'By coverage', rows: COVERAGE_GROUPS.map((k) => ({ key: k, label: GROUP_LABELS.coverage[k], amount: totals.byCoverage[k] })) },
  ]
}

function lineText(line: BudgetLine, currency: Currency): string {
  const value = line.skip ? 'not needed' : line.amount === null ? 'no amount yet' : formatAmount(line.amount, currency)
  const tags = line.category ? ` [${TYPE_LABELS[line.category.expenseType]}; ${COVERAGE_LABELS[line.category.coverage]}]` : ''
  return `- ${line.label}${tags}: ${value}`
}

/**
 * The budget as plain text, for download or the clipboard. `exportedOn` is
 * the date written at the top (already formatted).
 */
export function budgetText(plan: ExpensePlan, exportedOn: string, categories: PlannerCategory[] = EXPENSE_CATEGORIES): string {
  const lines = budgetLines(plan, categories)
  const totals = budgetTotals(lines)
  const { currency } = plan
  const out: string[] = [
    'GKS Applicant OS: my expense plan',
    `Exported on ${exportedOn}.`,
    `Currency: ${currency}. Every amount is my own estimate, not an official figure. No amounts were converted between currencies.`,
    '',
  ]
  for (const phase of PHASES) {
    out.push(phase.title.toUpperCase())
    for (const line of lines.filter((l) => l.category?.phase === phase.id)) out.push(lineText(line, currency))
    out.push('')
  }
  const custom = lines.filter((l) => l.custom)
  if (custom.length) {
    out.push(OWN_LINES.toUpperCase())
    for (const line of custom) out.push(lineText(line, currency))
    out.push('')
  }
  out.push('TOTALS (my estimates entered so far)')
  out.push(`Total: ${formatAmount(totals.total, currency)}`)
  for (const b of breakdowns(totals)) {
    out.push(`${b.title}:`)
    for (const row of b.rows) out.push(`  ${row.label}: ${formatAmount(row.amount, currency)}`)
  }
  out.push(`Lines with an amount: ${totals.entered}. Lines without an amount: ${totals.missing}. Lines marked not needed: ${totals.skipped}.`)
  out.push('')
  out.push(
    `Coverage tags follow the ${YEAR_LABEL} guideline (section VII, the Korean text where the editions differ). Required and Optional are the app's planning groups, not official rules. Check the official guideline and your embassy's or university's notices before relying on them.`,
  )
  return out.join('\n') + '\n'
}

/** Whether the plan holds anything worth exporting or clearing. */
export function hasBudget(plan: ExpensePlan): boolean {
  return Object.keys(plan.lines).length > 0
}
