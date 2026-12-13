import { describe, expect, it } from 'vitest'
import { EXPENSE_CATEGORIES } from '../content/tools/expenses'
import { MAX_ENTRIES, type ExpensePlan } from '../storage/schema'
import {
  MAX_CUSTOM_LINES,
  breakdowns,
  budgetLines,
  budgetText,
  budgetTotals,
  canAddCustom,
  customIds,
  formatAmount,
  hasBudget,
  nextCustomId,
  parseAmount,
} from './expenses'

const plan = (lines: ExpensePlan['lines'], currency: ExpensePlan['currency'] = 'INR'): ExpensePlan => ({ currency, lines })

describe('budget lines', () => {
  it('lists every category, then the user’s own lines oldest first', () => {
    const lines = budgetLines(plan({ 'custom-10': { label: 'Ten', amount: 1 }, 'custom-2': { label: 'Two', amount: null }, passport: { amount: 1500 } }))
    expect(lines).toHaveLength(EXPENSE_CATEGORIES.length + 2)
    expect(lines[0]).toMatchObject({ id: 'passport', label: 'Passport', amount: 1500, custom: false })
    expect(lines.slice(-2).map((l) => l.label)).toEqual(['Two', 'Ten'])
    expect(customIds(plan({ 'custom-10': { label: 'a', amount: 1 }, 'custom-2': { label: 'b', amount: 1 } }))).toEqual(['custom-2', 'custom-10'])
  })

  it('numbers new lines one above the highest in use', () => {
    expect(nextCustomId(plan({}))).toBe('custom-1')
    expect(nextCustomId(plan({ 'custom-1': { label: 'a', amount: null }, 'custom-7': { label: 'b', amount: null } }))).toBe('custom-8')
  })

  it('keeps room for every category when the user adds lines', () => {
    expect(MAX_CUSTOM_LINES).toBe(MAX_ENTRIES - EXPENSE_CATEGORIES.length)
    const full: ExpensePlan['lines'] = {}
    for (let i = 1; i <= MAX_CUSTOM_LINES; i++) full[`custom-${i}`] = { label: `Line ${i}`, amount: null }
    expect(canAddCustom(plan(full))).toBe(false)
    delete full['custom-1']
    expect(canAddCustom(plan(full))).toBe(true)
  })
})

describe('budget totals', () => {
  const p = plan({
    passport: { amount: 1500 }, // before, required, not covered
    translation: { amount: 999, skip: true }, // not needed: left out
    flight: { amount: 40000 }, // after, required, covered
    clothing: { amount: 0.1 }, // after, optional, from the allowance
    luggage: { amount: 0.2 }, // after, optional, not stated
    'custom-1': { label: 'Medical check-up', amount: 2000 },
    'custom-2': { label: 'Gift', amount: null },
  })
  const t = budgetTotals(budgetLines(p))

  it('adds the amounts of needed lines only, without rounding errors', () => {
    expect(t.total).toBe(43500.3)
    expect(t.entered).toBe(5)
    expect(t.skipped).toBe(1)
    expect(t.missing).toBe(EXPENSE_CATEGORIES.length - 5 + 1)
  })

  it('splits the total by phase, required or optional, and coverage', () => {
    expect(t.byPhase).toEqual({ 'before-application': 1500, 'after-selection': 40000.3, custom: 2000 })
    expect(t.byType).toEqual({ required: 41500, optional: 0.3, custom: 2000 })
    expect(t.byCoverage).toEqual({ covered: 40000, 'potentially-covered': 0.1, 'not-covered': 1500, unknown: 0.2, custom: 2000 })
    const rows = breakdowns(t)
    expect(rows.map((b) => b.title)).toEqual(['By phase', 'Required and optional', 'By coverage'])
    for (const b of rows) expect(b.rows.reduce((s, r) => s + Math.round(r.amount * 100), 0) / 100).toBe(t.total)
  })

  it('is zero for an empty plan', () => {
    const empty = budgetTotals(budgetLines(plan({})))
    expect(empty.total).toBe(0)
    expect(empty.missing).toBe(EXPENSE_CATEGORIES.length)
    expect(hasBudget(plan({}))).toBe(false)
  })
})

describe('amounts', () => {
  it('reads what the user types', () => {
    expect(parseAmount('')).toEqual({ ok: true, amount: null })
    expect(parseAmount(' 1,50,000 ')).toEqual({ ok: true, amount: 150000 })
    expect(parseAmount('1 500.50')).toEqual({ ok: true, amount: 1500.5 })
    expect(parseAmount('-5').ok).toBe(false)
    expect(parseAmount('12.345').ok).toBe(false)
    expect(parseAmount('Rs 50').ok).toBe(false)
    expect(parseAmount('2000000000').ok).toBe(false)
  })

  it('writes the currency code, with Indian grouping for rupees', () => {
    expect(formatAmount(150000, 'INR')).toBe('INR 1,50,000')
    expect(formatAmount(750000, 'KRW')).toBe('KRW 750,000')
    expect(formatAmount(40.5, 'USD')).toBe('USD 40.5')
  })
})

describe('budget export', () => {
  it('lists every line with its tags, the totals and the estimate notice', () => {
    const text = budgetText(
      plan({ passport: { amount: 1500 }, translation: { amount: null, skip: true }, 'custom-1': { label: 'Medical check-up', amount: 2000 } }, 'KRW'),
      '13 December 2026',
    )
    expect(text).toContain('Exported on 13 December 2026.')
    expect(text).toContain('Currency: KRW. Every amount is my own estimate, not an official figure. No amounts were converted between currencies.')
    expect(text).toContain('BEFORE YOU APPLY\n- Passport [Required; Not covered]: KRW 1,500')
    expect(text).toContain('- Translation [Optional; Not covered]: not needed')
    expect(text).toContain('- Flight [Required; Covered by GKS]: no amount yet')
    expect(text).toContain('YOUR OWN LINES\n- Medical check-up: KRW 2,000')
    expect(text).toContain('Total: KRW 3,500')
    expect(text).toContain('  Your own lines (not tagged): KRW 2,000')
    expect(text).toContain('Lines with an amount: 2. Lines without an amount: 17. Lines marked not needed: 1.')
    expect(text).toContain('Coverage tags follow the 2027 GKS-U guideline')
  })
})
