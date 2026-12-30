import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { EMPTY_DEADLINES_SUMMARY, type DeadlinesSummaryLoad } from '../../data/useDeadlinesSummary'
import { EMPTY_DOCUMENTS_SUMMARY, type DocumentsSummaryLoad } from '../../data/useDocumentsSummary'
import type { RemindersLoad } from '../../data/useReminders'
import { DEFAULT_REMINDER_SETTINGS } from '../../domain/reminders'
import { DeadlinesCard } from './DeadlinesCard'
import { DocumentsCard } from './DocumentsCard'
import { RemindersCard } from './RemindersCard'

type Kind = 'reminders' | 'documents' | 'deadlines'
type Load = RemindersLoad | DocumentsSummaryLoad | DeadlinesSummaryLoad

const REMINDERS_LOADED: RemindersLoad = {
  state: 'loaded',
  current: [],
  dismissed: [],
  history: [],
  settings: DEFAULT_REMINDER_SETTINGS,
  stored: null,
  zone: 'Asia/Kolkata',
  today: '2026-12-22',
}

/** A card whose records are read again on "Try again"; `answer` gives the new read's result. */
function setUp(kind: Kind, first: Load) {
  let answer: (load: Load) => void = () => {}
  let reads = 0
  function Harness() {
    const [load, setLoad] = useState(first)
    const reload = () => {
      reads++
      setLoad({ state: 'loading' })
      answer = setLoad
    }
    if (kind === 'reminders') return <RemindersCard load={load as RemindersLoad} reload={reload} />
    if (kind === 'documents') return <DocumentsCard load={load as DocumentsSummaryLoad} reload={reload} />
    return <DeadlinesCard load={load as DeadlinesSummaryLoad} reload={reload} />
  }
  const router = createMemoryRouter([{ path: '*', element: <Harness /> }])
  render(<RouterProvider router={router} />)
  return { answer: (load: Load) => act(() => answer(load)), reads: () => reads }
}

describe('reminders, documents and deadlines cards: “Try again”', () => {
  it.each([
    ['reminders', 'Reminders', 'Opening your reminders…', REMINDERS_LOADED],
    ['documents', 'My documents', 'Opening your documents…', { state: 'loaded', summary: EMPTY_DOCUMENTS_SUMMARY }],
    ['deadlines', 'My deadlines', 'Opening your deadlines…', { state: 'loaded', summary: EMPTY_DEADLINES_SUMMARY }],
  ] as const)('%s: reads again, then moves focus to the card’s heading', async (kind, heading, opening, loaded) => {
    const card = setUp(kind, { state: 'error', message: 'Couldn’t be opened.' })
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t be opened.')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(card.reads()).toBe(1)
    expect(screen.getByRole('status')).toHaveTextContent(opening)
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    card.answer(loaded as Load)
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: heading })).toHaveFocus())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('moves focus to the heading too when the read fails again, with the new message', async () => {
    const card = setUp('deadlines', { state: 'error', message: 'Couldn’t be opened.' })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    card.answer({ state: 'error', message: 'Still couldn’t be opened.' })
    const heading = screen.getByRole('heading', { level: 2, name: 'My deadlines' })
    await waitFor(() => expect(heading).toHaveFocus())
    expect(within(heading.closest('section')!).getByRole('alert')).toHaveTextContent('Still couldn’t be opened.')
  })

  it('a deadline list with none active says so, and leads to My deadlines', () => {
    setUp('deadlines', { state: 'loaded', summary: { ...EMPTY_DEADLINES_SUMMARY, total: 2 } })
    expect(screen.getByText('Nothing coming up.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open my deadlines' })).toHaveAttribute('href', '/workspace/deadlines')
    expect(screen.queryByRole('link', { name: 'Add an official date' })).not.toBeInTheDocument()
  })

  it('leaves focus alone when nobody pressed “Try again”', () => {
    setUp('reminders', REMINDERS_LOADED)
    expect(screen.getByRole('heading', { level: 2, name: 'Reminders' })).not.toHaveFocus()
  })
})
