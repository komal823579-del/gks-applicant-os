import { render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../app/routes'
import { NOT_VERIFIED_MESSAGE } from '../content/config'
import { APPLY_STEPS } from '../content/guides/apply'
import { createMemoryStore } from '../storage/kv'
import { AppStore, setStore } from '../storage/store'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-13T12:00:00+09:00'))
  setStore(new AppStore(createMemoryStore()))
})

afterEach(() => {
  vi.useRealTimers()
})

async function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  await waitFor(() => expect(router.state.initialized).toBe(true), { timeout: 5000 })
  await screen.findByRole('heading', { level: 1, name: 'Application guide' }, { timeout: 5000 })
  return router
}

describe('Application guide page (PRD §6.12)', () => {
  it('says the 2027 periods have closed, gives past guideline dates as history and sends dates to the Timeline', async () => {
    await renderAt('/apply')
    const notice = screen.getByText('The 2027 application periods have closed').closest('[role="note"]') as HTMLElement
    expect(within(notice).getByRole('link', { name: 'Timeline' })).toHaveAttribute('href', '/timeline')
    expect(notice).toHaveTextContent('the 2026 GKS-U guideline was posted on 5 September 2025')
    expect(notice).toHaveTextContent('the 2027 GKS-U guideline was posted on 9 September 2026')
    expect(notice).toHaveTextContent('does not predict it')
    expect(screen.getByText('Applying for 2028?')).toBeInTheDocument()
  })

  it('shows every step with the official requirement and our advice in separate, labelled boxes', async () => {
    await renderAt('/apply')
    for (const step of APPLY_STEPS) {
      const heading = screen.getByRole('heading', { level: 2, name: new RegExp(step.title.replace(/[()]/g, '.')) })
      const article = heading.closest('article')!
      const official = article.querySelector('[data-trust="official"]') as HTMLElement
      const advice = article.querySelector('[data-trust="platform-guidance"]') as HTMLElement
      expect(within(official).getByRole('heading', { level: 3, name: 'Official requirement' })).toBeInTheDocument()
      expect(within(official).getByText('Official')).toBeInTheDocument()
      expect(within(advice).getByRole('heading', { level: 3, name: 'Our advice' })).toBeInTheDocument()
      expect(within(advice).getByText('Platform guidance')).toBeInTheDocument()
      for (const id of step.official.requirementIds) expect(within(official).getByText(new RegExp(`ref\\. ${id}$`)), `${step.id} ${id}`).toBeInTheDocument()
      for (const a of step.advice) expect(within(official).queryByText(a.text), step.id).not.toBeInTheDocument()
    }
  })

  it('covers both tracks and the programmes the guideline describes', async () => {
    await renderAt('/apply')
    expect(screen.getAllByText('Embassy Track only').length).toBeGreaterThan(0)
    expect(screen.getAllByText('University Track only').length).toBeGreaterThan(0)
    const overview = screen.getByRole('heading', { level: 2, name: 'How selection works' }).closest('section')!
    for (const name of ['General', 'R-GKS (regional)', 'Overseas Koreans & Adoptees', 'UIC (University–Industry Cooperation)', 'Associate Degree']) {
      expect(within(overview).getByText(name)).toBeInTheDocument()
    }
  })

  it('links steps to the pages that help', async () => {
    await renderAt('/apply')
    for (const href of ['/documents/form-1', '/writing', '/checklist#submission', '/tracks', '/timeline', '/universities', '/interview', '/contacts']) {
      expect(document.querySelector(`a[href="${href}"]`), href).not.toBeNull()
    }
  })

  it('marks where the Korean original is followed and where only one source says something', async () => {
    await renderAt('/apply')
    const forms = screen.getByRole('heading', { level: 2, name: /Complete the application forms/ }).closest('article')!
    expect(within(forms).getByText(/one original of each form, with a handwritten signature in every signature field/)).toBeInTheDocument()
    expect(within(forms).getAllByText('Our translation of the Korean').length).toBeGreaterThan(0)
    // The difference itself is on the Korean vs English page; the step only carries a flag.
    const flags = within(forms).getAllByRole('link', { name: 'Korean and English differ: see both versions' })
    expect(flags.map((l) => l.getAttribute('href'))).toContain('/differences#signatures')
    const confirmation = screen.getByRole('heading', { level: 2, name: /first-round result/ }).closest('article')!
    expect(within(confirmation).getByText('One official source')).toBeInTheDocument()
    const englishOnly = within(confirmation).getAllByRole('link', { name: 'Only in the English version: see both versions' })
    expect(englishOnly.map((l) => l.getAttribute('href'))).toContain('/differences#results-notification')
  })

  it('says what is not verified in the steps, with the people to ask', async () => {
    await renderAt('/apply')
    const followUp = screen.getByRole('heading', { level: 2, name: /Follow up through the selection rounds/ }).closest('article')!
    expect(within(followUp).getAllByText(NOT_VERIFIED_MESSAGE).length).toBeGreaterThan(0)
    expect(within(followUp).getByText(/first-round interview format and dates, and how and when originals were handed in, were not published/)).toBeInTheDocument()
    expect(within(followUp).getByRole('link', { name: 'KEC India' })).toHaveAttribute('href', '/contacts#kec-india')
    expect(within(followUp).getByRole('link', { name: 'Embassy of Korea in India' })).toHaveAttribute('href', '/contacts#embassy-india')
    // Records that hold for one track carry its label.
    const submission = screen.getByRole('heading', { level: 2, name: /Submit the application/ }).closest('article')!
    expect(within(submission).getByText(/ref\. U-A01$/).closest('li')).toHaveTextContent('Embassy Track only')
    expect(within(submission).getByText(/ref\. U-A02$/).closest('li')).toHaveTextContent('University Track only')
  })

  it('keeps India’s unpublished procedure marked Not verified, with the contacts', async () => {
    await renderAt('/apply')
    const india = screen.getByRole('heading', { level: 2, name: 'Applying from India' }).closest('section')!
    expect(within(india).getAllByText(NOT_VERIFIED_MESSAGE).length).toBeGreaterThan(0)
    expect(within(india).getByText(/interview format and dates, and how and when first-round passers handed in their originals, were not published/)).toBeInTheDocument()
    expect(within(india).getAllByRole('link', { name: 'KEC India' })[0]).toHaveAttribute('href', '/contacts#kec-india')
    expect(within(india).getAllByRole('link', { name: 'Embassy of Korea in India' })[0]).toHaveAttribute('href', '/contacts#embassy-india')
    for (const ref of ['I-01', 'I-02', 'I-03', 'I-04', 'I-05']) expect(within(india).getByText(new RegExp(`ref\\. ${ref}$`))).toBeInTheDocument()
  })
})
