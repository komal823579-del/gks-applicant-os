import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { EMPTY_ROADMAP_SUMMARY, type RoadmapSummaryLoad } from '../../data/useRoadmapSummary'
import { EMPTY_SAVED_SUMMARY, type SavedSummaryLoad } from '../../data/useSavedSummary'
import { emptyProfileFields } from '../../domain/profile'
import { RoadmapCard } from './RoadmapCard'
import { UniversitiesCard } from './UniversitiesCard'

/** A card whose records are read again on "Try again"; `answer` gives the new read's result. */
function setUp(kind: 'roadmap' | 'saved', first: RoadmapSummaryLoad | SavedSummaryLoad) {
  let answer: (load: RoadmapSummaryLoad | SavedSummaryLoad) => void = () => {}
  let reads = 0
  function Harness() {
    const [load, setLoad] = useState(first)
    const reload = () => {
      reads++
      setLoad({ state: 'loading' })
      answer = setLoad
    }
    return kind === 'roadmap' ? (
      <RoadmapCard fields={emptyProfileFields()} load={load as RoadmapSummaryLoad} reload={reload} today="2026-12-22" />
    ) : (
      <UniversitiesCard load={load as SavedSummaryLoad} reload={reload} />
    )
  }
  const router = createMemoryRouter([{ path: '*', element: <Harness /> }])
  render(<RouterProvider router={router} />)
  return { answer: (load: RoadmapSummaryLoad | SavedSummaryLoad) => act(() => answer(load)), reads: () => reads }
}

describe('dashboard cards: “Try again”', () => {
  it.each([
    ['roadmap', 'My roadmap', 'Opening your roadmap…', { state: 'loaded', summary: EMPTY_ROADMAP_SUMMARY }],
    ['saved', 'My universities', 'Opening your saved universities…', { state: 'loaded', summary: EMPTY_SAVED_SUMMARY }],
  ] as const)('%s: reads again, then moves focus to the card’s heading', async (kind, heading, opening, loaded) => {
    const card = setUp(kind, { state: 'error', message: 'Couldn’t be opened.' })
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t be opened.')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(card.reads()).toBe(1)
    expect(screen.getByRole('status')).toHaveTextContent(opening)
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
    card.answer(loaded)
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: heading })).toHaveFocus())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('moves focus to the heading too when the read fails again, with the new message', async () => {
    const card = setUp('saved', { state: 'error', message: 'Couldn’t be opened.' })
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    card.answer({ state: 'error', message: 'Still couldn’t be opened.' })
    const heading = screen.getByRole('heading', { level: 2, name: 'My universities' })
    await waitFor(() => expect(heading).toHaveFocus())
    expect(within(heading.closest('section')!).getByRole('alert')).toHaveTextContent('Still couldn’t be opened.')
  })

  it('leaves focus alone when nobody pressed “Try again”', () => {
    setUp('roadmap', { state: 'loaded', summary: EMPTY_ROADMAP_SUMMARY })
    expect(screen.getByRole('heading', { level: 2, name: 'My roadmap' })).not.toHaveFocus()
  })
})
