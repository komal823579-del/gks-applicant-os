import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PRACTICE_QUESTIONS } from '../content/guides/interview'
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
})

/** Journeys through several pages, each loaded on demand. */
const JOURNEY_TIMEOUT = 60_000

const findPage = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name }, { timeout: 15_000 })
const step = (name: RegExp) => screen.getByRole('heading', { level: 2, name }).closest('section')!

describe('Flow E: applicant preparing an application (PRD §7)', () => {
  it('goes Home → Application guide → Personal Statement and Study Plan workspace → Checklist → Interview preparation', async () => {
    const user = userEvent.setup()
    const router = createMemoryRouter(routes, { initialEntries: ['/'] })
    render(<RouterProvider router={router} />)
    await waitFor(() => expect(router.state.initialized).toBe(true), { timeout: 15_000 })
    await findPage(/^Your Global Korea Scholarship journey/)

    await user.click(screen.getByRole('link', { name: /^Application guide/ }))
    await findPage('Application guide')
    const personalStatement = step(/Write your Personal Statement/)
    expect(within(personalStatement).getByRole('heading', { level: 3, name: 'Official requirement' })).toBeInTheDocument()
    expect(within(personalStatement).getByRole('heading', { level: 3, name: 'Our advice' })).toBeInTheDocument()

    // The Writing workspace is built separately: only check that the links lead there.
    await user.click(within(personalStatement).getByRole('link', { name: 'Writing workspace' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/writing'))

    await act(async () => {
      await router.navigate(-1)
    })
    await findPage('Application guide')
    const studyPlan = step(/Write your Study Plan/)
    await user.click(within(studyPlan).getByRole('link', { name: 'Writing workspace' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/writing'))

    await act(async () => {
      await router.navigate(-1)
    })
    await findPage('Application guide')
    await user.click(within(step(/Write your Study Plan/)).getByRole('link', { name: 'Checklist: study plan' }))
    await waitFor(() => expect(router.state.location.pathname + router.state.location.hash).toBe('/checklist#study-plan'), { timeout: 15_000 })
    await findPage('Master Checklist')
    expect(router.state.location.hash).toBe('#study-plan')

    // From the checklist, the Prepare section leads to Interview preparation.
    await user.click(within(screen.getAllByRole('navigation', { name: 'Main' })[0]).getByRole('link', { name: 'Prepare' }))
    await findPage('Prepare')
    await user.click(screen.getByRole('link', { name: /^Interview preparation/ }))
    await findPage('Interview preparation')

    const [question] = PRACTICE_QUESTIONS
    await user.click(screen.getByRole('checkbox', { name: `Practised: ${question.text}` }))
    await user.type(screen.getByRole('textbox', { name: `Your notes: ${question.text}` }), 'Points to remember')
    await user.tab()
    expect(getStore().getSnapshot().interview).toEqual({ notes: { [question.id]: 'Points to remember' }, practised: { [question.id]: true } })
    expect(screen.getByText(`1 of ${PRACTICE_QUESTIONS.length}`)).toBeInTheDocument()
  }, JOURNEY_TIMEOUT)
})
