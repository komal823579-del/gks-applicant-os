import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOT_VERIFIED_MESSAGE } from '../content/config'
import { AFTER_SELECTION } from '../content/guides/after-selection'
import { ARRIVAL } from '../content/guides/arrival'
import { createMemoryStore } from '../storage/kv'
import { AppStore, getStore, setStore } from '../storage/store'
import { routes } from './routes'

beforeEach(() => {
  // Only Date is faked, so timers and user events run normally.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-13T12:00:00+09:00'))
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
  await screen.findByRole('heading', { level: 1 }, { timeout: 15_000 })
  return { router, ...view }
}

const JOURNEY_TIMEOUT = 60_000
const findPage = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name }, { timeout: 15_000 })
const section = (id: string) => document.getElementById(id)!.closest('section')!

describe('After selection (PRD §6.17)', () => {
  it('shows every section, the official records and the upcoming dates', async () => {
    await renderAt('/after-selection')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    for (const s of AFTER_SELECTION.sections) expect(screen.getByRole('heading', { level: 2, name: s.title })).toBeInTheDocument()

    const choice = section('final-choice')
    expect(within(choice).getByText('Final university choice by 29 December 2026, 18:00')).toBeInTheDocument()
    expect(within(choice).getByText(/Upcoming/)).toBeInTheDocument()
    expect(within(choice).getByText('Make sure the status shows “Selection Completed”.')).toBeInTheDocument()

    const docs = section('documents')
    expect(within(docs).getByRole('link', { name: /New TOPIK 5 or 6 certificate/ })).toHaveAttribute('href', '/documents/topik-update')
    expect(within(docs).getByRole('link', { name: /Final graduation certificate and transcript/ })).toHaveAttribute('href', '/documents/final-graduation')
    expect(within(section('results')).getAllByText('Tentative').length).toBeGreaterThan(0)
    expect(within(section('medical')).getByRole('link', { name: /Personal Medical Assessment \(Form 6\)/ })).toHaveAttribute('href', '/documents/form-6')
    expect(within(section('invitation')).getByText(/^“Send invitation letters and entry guidelines: Within January, 2027\./)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Full timeline' })[0]).toHaveAttribute('href', '/timeline')
  })

  it('tells graduate (GKS-G) users that the guide follows GKS-U', async () => {
    getStore().update((d) => ({ ...d, profile: { ...d.profile, program: 'gks-g' } }))
    await renderAt('/after-selection')
    expect(screen.getByText('This guide follows GKS-U')).toBeInTheDocument()
  })

  it('marks the visa, tuberculosis and entry-guideline gaps as not verified, and keeps general visa information labelled', async () => {
    await renderAt('/after-selection')
    expect(screen.getAllByText(NOT_VERIFIED_MESSAGE).length).toBeGreaterThanOrEqual(5)
    const visa = section('visa')
    expect(within(visa).getByText('The visa for GKS scholars')).toBeInTheDocument()
    expect(within(visa).getByRole('heading', { level: 3, name: 'General information, not specific to GKS' })).toBeInTheDocument()
    expect(within(section('medical')).getByText('Tuberculosis test for Indian nationals')).toBeInTheDocument()
    expect(within(section('invitation')).getByText('What the 2027 entry guidelines say')).toBeInTheDocument()
  })

  it('keeps our advice in separate boxes marked Platform guidance', async () => {
    await renderAt('/after-selection')
    const travel = section('travel')
    expect(within(travel).getByRole('heading', { level: 3, name: 'Our advice (not an official list)' })).toBeInTheDocument()
    expect(within(travel).getAllByText('Platform guidance').length).toBeGreaterThan(0)
    expect(within(travel).queryByText('Official')).not.toBeInTheDocument()
  })

  it('shows past dates as history once they have passed', async () => {
    vi.setSystemTime(new Date('2027-01-20T12:00:00+09:00'))
    await renderAt('/after-selection')
    expect(within(section('final-choice')).getByText('Past · history')).toBeInTheDocument()
    expect(within(section('documents')).getAllByText('Past · history')).toHaveLength(2)
    // The final results stay marked tentative, as published, once the date has passed.
    const results = section('results')
    expect(within(results).getAllByText('Tentative').length).toBeGreaterThan(0)
    expect(within(results).queryByText(/^Upcoming/)).not.toBeInTheDocument()
  })
})

describe('Korea arrival (PRD §6.18)', () => {
  it('shows the PRD sections with official steps and labelled advice', async () => {
    await renderAt('/arrival')
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    for (const s of ARRIVAL.sections) expect(screen.getByRole('heading', { level: 2, name: s.title })).toBeInTheDocument()
    expect(within(section('airport')).getByText('Arriving at the airport')).toBeInTheDocument()
    expect(within(section('registration')).getByText('Foreigner registration within 90 days')).toBeInTheDocument()
    expect(within(section('registration')).getByText('Report a new address within 15 days')).toBeInTheDocument()
    expect(within(section('first-week')).getByText('Platform guidance')).toBeInTheDocument()
  })

  it('labels the GKS scholar rules as the 2024 edition', async () => {
    await renderAt('/arrival')
    const rules = section('gks-rules')
    expect(within(rules).getByText('2024 edition; rules may have changed', { selector: 'p' })).toBeInTheDocument()
    expect(within(rules).getAllByText('2024 edition').length).toBeGreaterThanOrEqual(4)
    expect(within(rules).getByText('Warnings')).toBeInTheDocument()
  })

  it('lists the emergency numbers and the basic Korean phrases', async () => {
    await renderAt('/arrival')
    const emergency = section('emergency')
    for (const n of [/^112: police/, /^119: fire/, /^110: /, /^182: /, /^1345: Immigration Contact Center/]) expect(within(emergency).getByText(n)).toBeInTheDocument()
    const korean = section('basic-korean')
    expect(within(korean).getByText('감사합니다')).toHaveAttribute('lang', 'ko')
    expect(within(korean).getByText('gamsahamnida')).toBeInTheDocument()
    expect(within(section('orientation')).getByText(NOT_VERIFIED_MESSAGE)).toBeInTheDocument()
  })
})

describe('Flow F: selected applicant (PRD §7)', () => {
  it('goes Home → Selected stage → After selection → Before departure → Korea arrival', async () => {
    const user = userEvent.setup()
    const { router } = await renderAt('/')
    await user.click(screen.getAllByRole('link', { name: /Start here/ })[0])
    await findPage('Start here')
    await user.click(screen.getByRole('radio', { name: /Selected for GKS/ }))
    expect(getStore().getSnapshot().profile.stage).toBe('selected')

    await user.click(screen.getByRole('link', { name: 'After selection' }))
    await findPage('After selection')
    // Sections are folded to one line; tapping the title opens one.
    const before = section('pre-departure')
    const fold = before.querySelector('details')!
    expect(fold.open).toBe(false)
    await user.click(screen.getByRole('heading', { level: 2, name: 'Before departure' }))
    expect(fold.open).toBe(true)
    expect(within(before).getByText('Airfare')).toBeInTheDocument()
    expect(within(before).getByText('How the entry ticket is arranged')).toBeInTheDocument()

    await user.click(within(before).getByRole('link', { name: 'Korea arrival guide: before departure' }))
    await findPage('Korea arrival')
    expect(router.state.location).toMatchObject({ pathname: '/arrival', hash: '#before-departure' })
    expect(screen.getByRole('heading', { level: 2, name: 'Before departure' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Registration and health insurance' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Emergency numbers' })).toBeInTheDocument()
  }, JOURNEY_TIMEOUT)
})
