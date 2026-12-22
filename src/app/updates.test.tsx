import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getSource } from '../content/sources'
import { UPDATES } from '../content/updates'
import { createMemoryStore } from '../storage/kv'
import { AppStore, setStore } from '../storage/store'
import { routes } from './routes'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-11T12:00:00+09:00'))
  setStore(new AppStore(createMemoryStore()))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

async function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const view = render(<RouterProvider router={router} />)
  await waitFor(() => expect(router.state.initialized).toBe(true), { timeout: 15_000 })
  await screen.findByRole('heading', { level: 1, name: 'Official updates' }, { timeout: 15_000 })
  return { router, ...view }
}

const noticeList = () => screen.getByRole('heading', { name: 'Notices' }).closest('section')!
const entryTitles = () => within(noticeList()).queryAllByRole('heading', { level: 3 }).map((h) => h.textContent)

describe('Official updates page (PRD §6.15)', () => {
  it('says it is updated by hand, when it was checked, and that nothing is monitored automatically', async () => {
    await renderAt('/updates')
    expect(screen.getByText('Updated by hand; last checked 16 December 2026')).toBeInTheDocument()
    expect(screen.getByText('No automatic monitoring')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /GKS notice board on Study in Korea/ })).toHaveAttribute('href', getSource('S4').url)
    expect(screen.getByRole('link', { name: /Korean Education Centre in India: announcements/ })).toHaveAttribute('href', getSource('S27').url)
  })

  it('lists every notice newest first, with all PRD fields and a link to the official notice', async () => {
    await renderAt('/updates')
    expect(entryTitles()).toEqual(UPDATES.map((u) => u.title))
    for (const u of UPDATES) {
      const card = screen.getByRole('heading', { level: 3, name: u.title }).closest('article')!
      const c = within(card)
      for (const label of ['Published', 'Source', 'Applies to', 'Country or institution', 'Type', 'Verification']) {
        expect(c.getByText(label), `${u.id} ${label}`).toBeInTheDocument()
      }
      expect(c.getByText(u.summary)).toBeInTheDocument()
      expect(c.getByText(u.scope)).toBeInTheDocument()
      const link = c.getByRole('link', { name: /Open the official notice/ })
      expect(link).toHaveAttribute('href', u.url)
      expect(link).toHaveAttribute('target', '_blank')
    }
  })

  it('shows past cycles as history', async () => {
    await renderAt('/updates')
    const card = screen.getByRole('heading', { level: 3, name: '2026 GKS-G Final Result Announcement' }).closest('article')!
    expect(within(card).getByText('History')).toBeInTheDocument()
    expect(within(card).getByText('1 July 2026')).toBeInTheDocument()
  })

  it('filters by programme and by type, and can show everything again', async () => {
    const user = userEvent.setup()
    await renderAt('/updates')
    await user.selectOptions(screen.getByLabelText('Programme'), 'gks-g')
    const gksg = UPDATES.filter((u) => u.program === 'gks-g')
    expect(entryTitles()).toEqual(gksg.map((u) => u.title))
    expect(screen.getByText(`Showing ${gksg.length} of ${UPDATES.length} notices.`)).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Type of notice'), 'safety')
    expect(entryTitles()).toEqual([])
    expect(screen.getByText('No notices match these filters.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show all notices' }))
    expect(entryTitles()).toHaveLength(UPDATES.length)

    await user.selectOptions(screen.getByLabelText('Type of notice'), 'safety')
    expect(entryTitles()).toEqual(['Important Notice for GKS Prospective Applicants'])
  })

  it('links steps that are expected but not published to the Timeline instead of listing them', async () => {
    const user = userEvent.setup()
    const { router } = await renderAt('/updates')
    const expected = screen.getByRole('heading', { name: 'Expected, not yet published' }).closest('section')!
    expect(within(expected).getByText('Final results')).toBeInTheDocument()
    expect(within(expected).getByText(/7 January 2027/)).toBeInTheDocument()
    expect(within(expected).getByText('2027 GKS-G guideline (graduate)')).toBeInTheDocument()
    expect(within(expected).queryByText(/This date has passed/)).not.toBeInTheDocument()
    expect(entryTitles()).not.toContain('Final results')
    await user.click(within(expected).getByRole('link', { name: 'See every date on the Timeline' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/timeline'), { timeout: 15_000 })
  })

  it('warns when an expected date has passed without a notice entered here', async () => {
    vi.setSystemTime(new Date('2027-01-08T12:00:00+09:00'))
    await renderAt('/updates')
    const expected = screen.getByRole('heading', { name: 'Expected, not yet published' }).closest('section')!
    expect(within(expected).getAllByText(/This date has passed/).length).toBeGreaterThan(0)
  })
})
