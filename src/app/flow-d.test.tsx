import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryStore } from '../storage/kv'
import { AppStore, getStore, setStore } from '../storage/store'
import { routes } from './routes'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-13T12:00:00+09:00'))
  setStore(new AppStore({ ...createMemoryStore(), persistent: true }))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** Journeys through several pages, each loaded on demand. */
const JOURNEY_TIMEOUT = 60_000

describe('Flow D: applicant calculating expenses (PRD §7)', () => {
  it(
    'goes Home → Expense planner → enter costs → add a custom expense → review the total → copy and export',
    async () => {
      const user = userEvent.setup()
      const router = createMemoryRouter(routes, { initialEntries: ['/'] })
      render(<RouterProvider router={router} />)
      await waitFor(() => expect(router.state.initialized).toBe(true), { timeout: 15_000 })
      await screen.findByRole('heading', { level: 1 }, { timeout: 15_000 })

      // Home → Expense planner
      const prepare = screen.getByRole('heading', { level: 2, name: 'Prepare' }).closest('section')!
      await user.click(within(prepare).getByRole('link', { name: /Expense planner/ }))
      await screen.findByRole('heading', { level: 1, name: 'Expense planner' }, { timeout: 15_000 })
      expect(router.state.location.pathname).toBe('/expenses')

      // Enter costs
      await user.type(screen.getByRole('textbox', { name: 'Your estimate for Passport (INR)' }), '1500')
      await user.type(screen.getByRole('textbox', { name: 'Your estimate for Apostille or legalisation (INR)' }), '1,340')
      await user.type(screen.getByRole('textbox', { name: 'Your estimate for Initial food (INR)' }), '9000')

      // Add a custom expense
      await user.type(screen.getByRole('textbox', { name: 'Name of a new expense' }), 'Medical check-up')
      await user.click(screen.getByRole('button', { name: 'Add expense' }))
      await user.type(screen.getByRole('textbox', { name: 'Your estimate for Medical check-up (INR)' }), '2500')

      // Review the total
      const totals = document.getElementById('totals')!.closest('section')!
      expect(within(totals).getByText(/^Total of your estimates:/)).toHaveTextContent('Total of your estimates: INR 14,340')
      expect(within(totals).getByText('4 lines with an amount, 16 without an amount, 0 not needed.')).toBeInTheDocument()

      // Copy and export
      await user.click(within(totals).getByRole('button', { name: 'Copy budget' }))
      const copied = await navigator.clipboard.readText()
      expect(copied).toContain('- Passport [Required; Not covered]: INR 1,500')
      expect(copied).toContain('- Medical check-up: INR 2,500')
      expect(copied).toContain('Total: INR 14,340')
      expect(within(totals).getByText('Copied budget to the clipboard.')).toBeInTheDocument()

      let blob: Blob | undefined
      vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
        blob = b as Blob
        return 'blob:test'
      })
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
      await user.click(within(totals).getByRole('button', { name: 'Download budget (.txt)' }))
      expect(await blob!.text()).toBe(copied)
      expect(within(totals).getByText('Download started: gks-expense-plan-2026-12-13.txt')).toBeInTheDocument()

      // The budget stays on the device.
      expect(Object.keys(getStore().getSnapshot().expenses.lines).sort()).toEqual(['apostille', 'custom-1', 'food', 'passport'])
    },
    JOURNEY_TIMEOUT,
  )
})
