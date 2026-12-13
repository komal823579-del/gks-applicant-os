import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../app/routes'
import { EXPENSE_CATEGORIES } from '../content/tools/expenses'
import { createMemoryStore, type KeyValueStore } from '../storage/kv'
import { STORAGE_KEY } from '../storage/schema'
import { AppStore, getStore, setStore } from '../storage/store'

let kv: KeyValueStore

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-13T12:00:00+09:00'))
  kv = { ...createMemoryStore(), persistent: true }
  setStore(new AppStore(kv))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

async function renderPlanner() {
  const router = createMemoryRouter(routes, { initialEntries: ['/expenses'] })
  const view = render(<RouterProvider router={router} />)
  await screen.findByRole('heading', { level: 1, name: 'Expense planner' }, { timeout: 5000 })
  return view
}

const amount = (name: string, currency = 'INR') => screen.getByRole('textbox', { name: `Your estimate for ${name} (${currency})` })
const totals = () => document.getElementById('totals')!.closest('section')!
const item = (id: string) => document.getElementById(`expense-${id}`)!
const total = () => within(totals()).getByText(/^Total of your estimates:/)

describe('Expense planner (PRD §6.9)', () => {
  it('lists the PRD categories by phase with coverage tags and official figures with sources', async () => {
    await renderPlanner()
    expect(screen.getByRole('heading', { level: 2, name: 'Before you apply' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'After selection' })).toBeInTheDocument()
    for (const c of EXPENSE_CATEGORIES) expect(screen.getByRole('heading', { level: 3, name: c.title })).toBeInTheDocument()
    expect(within(item('flight')).getByText('Covered by GKS')).toBeInTheDocument()
    expect(within(item('accommodation')).getByText('From your monthly allowance')).toBeInTheDocument()
    expect(within(item('passport')).getByText('Not covered')).toBeInTheDocument()
    expect(within(item('visa')).getByText('Not stated')).toBeInTheDocument()

    // Official figures, labelled, with their sources.
    expect(within(item('visa')).getByText('General D-2/D-4 fees; GKS cases not verified')).toBeInTheDocument()
    expect(within(item('apostille')).getByText('India only')).toBeInTheDocument()
    expect(within(item('apostille')).getByText(/MEA fee Rs 50 per apostille sticker; OSP service charge Rs 84 per document; scanning charge Rs 3 per page/)).toBeInTheDocument()
    expect(screen.getByText(/“Approx\. 750,000–1,000,000 KRW” a month/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What GKS pays' })).toBeInTheDocument()
    expect(screen.getByText(/KRW 13,560,000 per year/)).toBeInTheDocument()
    expect(screen.getAllByText(/^Source:/).length).toBeGreaterThan(10)
  })

  it('totals the estimates, leaves out lines marked not needed, and saves them', async () => {
    const user = userEvent.setup()
    const { unmount } = await renderPlanner()
    await user.type(amount('Passport'), '1500')
    await user.type(amount('Flight'), '40,000')
    await user.type(amount('Translation'), '800')
    await user.click(within(item('translation')).getByRole('checkbox', { name: 'Not needed (Translation)' }))
    expect(amount('Translation')).toBeDisabled()

    const t = totals()
    expect(total()).toHaveTextContent('Total of your estimates: INR 41,500')
    expect(within(t).getByText('2 lines with an amount, 16 without an amount, 1 not needed.')).toBeInTheDocument()
    const coverage = within(t).getByRole('heading', { name: 'By coverage' }).parentElement!
    expect(within(coverage).getByText('Covered by GKS').nextSibling).toHaveTextContent('INR 40,000')
    expect(within(coverage).getByText('Not covered').nextSibling).toHaveTextContent('INR 1,500')
    const phase = within(t).getByRole('heading', { name: 'By phase' }).parentElement!
    expect(within(phase).getByText('Before you apply').nextSibling).toHaveTextContent('INR 1,500')
    expect(within(phase).getByText('After selection').nextSibling).toHaveTextContent('INR 40,000')

    expect(JSON.parse(kv.get(STORAGE_KEY)!).expenses.lines).toEqual({
      passport: { amount: 1500 },
      flight: { amount: 40000 },
      translation: { amount: 800, skip: true },
    })
    unmount()
    await renderPlanner()
    expect(amount('Flight')).toHaveValue('40,000')
  })

  it('shows an error for an amount it cannot read, and does not save it', async () => {
    const user = userEvent.setup()
    await renderPlanner()
    await user.type(amount('SIM'), '12abc')
    expect(amount('SIM')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Enter a number, for example 1500 or 1500.50.')).toBeInTheDocument()
    expect(getStore().getSnapshot().expenses.lines.sim).toEqual({ amount: 12 })
    await user.clear(amount('SIM'))
    expect(getStore().getSnapshot().expenses.lines.sim).toBeUndefined()
  })

  it('changes the currency without converting the amounts', async () => {
    const user = userEvent.setup()
    getStore().update((d) => ({ ...d, expenses: { currency: 'INR', lines: { food: { amount: 300000 } } } }))
    await renderPlanner()
    expect(total()).toHaveTextContent('Total of your estimates: INR 3,00,000')
    await user.click(screen.getByRole('button', { name: 'KRW' }))
    expect(getStore().getSnapshot().expenses).toEqual({ currency: 'KRW', lines: { food: { amount: 300000 } } })
    expect(total()).toHaveTextContent('Total of your estimates: KRW 300,000')
    expect(amount('Initial food', 'KRW')).toHaveValue('300,000')
    expect(screen.getByText(/it does not convert them/)).toBeInTheDocument()
  })

  it('adds, renames and removes lines of the user’s own', async () => {
    const user = userEvent.setup()
    await renderPlanner()
    const add = screen.getByRole('button', { name: 'Add expense' })
    await user.click(add)
    expect(screen.getByText('Enter a name for the expense first.')).toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: 'Name of a new expense' }), 'Medical check-up')
    await user.click(add)
    expect(getStore().getSnapshot().expenses.lines['custom-1']).toEqual({ label: 'Medical check-up', amount: null })
    // The new line's amount box has the focus.
    expect(amount('Medical check-up')).toHaveFocus()
    await user.keyboard('2500')
    expect(total()).toHaveTextContent('Total of your estimates: INR 2,500')
    const own = within(totals()).getByRole('heading', { name: 'By phase' }).parentElement!
    expect(within(own).getByText('Your own lines').nextSibling).toHaveTextContent('INR 2,500')

    const name = screen.getByRole('textbox', { name: 'Name of the expense' })
    await user.clear(name)
    await user.type(name, 'Medical test ')
    await user.tab()
    expect(getStore().getSnapshot().expenses.lines['custom-1']).toEqual({ label: 'Medical test', amount: 2500 })
    await user.clear(name)
    await user.tab()
    expect(getStore().getSnapshot().expenses.lines['custom-1'].label).toBe('Medical test')

    await user.type(screen.getByRole('textbox', { name: 'Name of a new expense' }), 'Gifts')
    await user.click(add)
    expect(getStore().getSnapshot().expenses.lines['custom-2']).toEqual({ label: 'Gifts', amount: null })

    await user.click(screen.getByRole('button', { name: 'Remove Medical test' }))
    expect(getStore().getSnapshot().expenses.lines['custom-1']).toBeUndefined()
    expect(total()).toHaveTextContent('Total of your estimates: INR 0')
  })

  it('exports the budget and clears it after confirmation', async () => {
    const user = userEvent.setup()
    let blob: Blob | undefined
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      blob = b as Blob
      return 'blob:test'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    getStore().update((d) => ({ ...d, expenses: { currency: 'USD', lines: { visa: { amount: 60 }, 'custom-1': { label: 'Bank fees', amount: 5.5 } } } }))
    await renderPlanner()

    await user.click(screen.getByRole('button', { name: 'Download budget (.txt)' }))
    const text = await blob!.text()
    expect(text).toContain('- Visa-related expenses [Required; Not stated]: USD 60')
    expect(text).toContain('- Bank fees: USD 5.5')
    expect(text).toContain('Total: USD 65.5')
    expect(text).toContain('Exported on 13 December 2026.')

    await user.click(screen.getByRole('button', { name: 'Copy budget' }))
    expect(await navigator.clipboard.readText()).toBe(text)

    await user.click(screen.getByRole('button', { name: 'Clear all estimates' }))
    expect(confirm).toHaveBeenCalled()
    expect(getStore().getSnapshot().expenses).toEqual({ currency: 'USD', lines: {} })
    expect(screen.getByRole('button', { name: 'Download budget (.txt)' })).toBeDisabled()
  })
})
