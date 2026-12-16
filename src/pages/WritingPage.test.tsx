import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../app/routes'
import { createMemoryStore, type KeyValueStore } from '../storage/kv'
import { STORAGE_KEY } from '../storage/schema'
import { AppStore, getStore, setStore } from '../storage/store'

let kv: KeyValueStore

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-13T12:00:00+09:00'))
  // A store that behaves like localStorage that works.
  kv = { ...createMemoryStore(), persistent: true }
  setStore(new AppStore(kv))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

async function renderWriting() {
  const router = createMemoryRouter(routes, { initialEntries: ['/writing'] })
  const view = render(<RouterProvider router={router} />)
  await screen.findByRole('heading', { level: 1, name: 'Writing workspace' }, { timeout: 5000 })
  return view
}

const box = (topic: string) => screen.getByRole('textbox', { name: `Your draft for “${topic}”` })
const formCard = (n: 2 | 3) => document.getElementById(`form-${n}`)!.closest('section')!

describe('Writing workspace (PRD §6.13)', () => {
  it('shows the official form texts, the rules and our prompts, labelled', async () => {
    await renderWriting()
    expect(screen.getByRole('heading', { level: 2, name: 'Personal Statement (Form 2)' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Study Plan (Form 3)' })).toBeInTheDocument()
    expect(screen.getByText('FORM 2. PERSONAL STATEMENT')).toBeInTheDocument()
    expect(screen.getByText('FORM 3. STUDY PLAN')).toBeInTheDocument()
    expect(screen.getAllByText(/must not exceed THREE \(3\) Pages/).length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('Misprint in the form')).toBeInTheDocument()
    expect(screen.getAllByText('Our prompts, not NIIED’s questions')).toHaveLength(8)
    expect(screen.getAllByRole('textbox')).toHaveLength(8)
    expect(screen.getByText(/This app has no AI/)).toBeInTheDocument()
    expect(screen.getByText(/Do not invent or exaggerate/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Document Guide: Personal Statement (Form 2)' })).toHaveAttribute('href', '/documents/form-2')
    expect(screen.getByRole('link', { name: 'Document Guide: Study Plan (Form 3)' })).toHaveAttribute('href', '/documents/form-3')
    expect(screen.getByRole('heading', { name: 'Official rules for Forms 2 and 3' })).toBeInTheDocument()
    const flags = screen.getAllByRole('link', { name: 'Korean and English differ: see both versions' }).map((l) => l.getAttribute('href'))
    expect(flags).toEqual(expect.arrayContaining(['/differences#signatures', '/differences#missing-signatures']))
  })

  it('saves a draft when the box loses focus, counts it and restores it later', async () => {
    const user = userEvent.setup()
    const { unmount } = await renderWriting()
    await user.type(box('Educational background'), 'I studied physics and maths.')
    await user.tab()
    expect(getStore().getSnapshot().writing['ps-education']).toBe('I studied physics and maths.')
    expect(JSON.parse(kv.get(STORAGE_KEY)!).writing['ps-education']).toBe('I studied physics and maths.')
    const card = formCard(2)
    expect(within(card).getByText('5 words, 28 characters')).toBeInTheDocument()
    expect(within(card).getByText('Form 2 in total: 5 words, 28 characters')).toBeInTheDocument()
    expect(within(card).getAllByText('Saved on this device').length).toBeGreaterThan(0)
    unmount()

    await renderWriting()
    expect(box('Educational background')).toHaveValue('I studied physics and maths.')
  })

  it('saves after a short pause while typing, and on leaving the page', async () => {
    const user = userEvent.setup()
    const { unmount } = await renderWriting()
    await user.type(box('Language Study Plan'), 'TOPIK classes')
    await waitFor(() => expect(getStore().getSnapshot().writing['sp-language']).toBe('TOPIK classes'), { timeout: 2000 })

    await user.type(box('Future Plan after Completion of the GKS Program'), 'Work')
    unmount()
    expect(getStore().getSnapshot().writing['sp-future']).toBe('Work')
  })

  it('exports a form as a text file and copies both forms', async () => {
    const user = userEvent.setup()
    let blob: Blob | undefined
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      blob = b as Blob
      return 'blob:test'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    getStore().update((d) => ({ ...d, writing: { 'ps-motivation': 'I want to build bridges.' } }))
    await renderWriting()

    await user.click(within(formCard(2)).getByRole('button', { name: 'Download Form 2 (.txt)' }))
    const text = await blob!.text()
    expect(text).toContain('Exported on 13 December 2026.')
    expect(text).toContain('## Motivations with which you apply for this program\n\nI want to build bridges.')
    expect(text).not.toContain('Study Plan (Form 3)')
    expect(within(formCard(2)).getByText(/Download started: gks-personal-statement-2026-12-13\.txt/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Copy both forms' }))
    const copied = await navigator.clipboard.readText()
    expect(copied).toContain('Personal Statement (Form 2): my draft')
    expect(copied).toContain('Study Plan (Form 3): my draft')
    expect(screen.getByText('Copied both forms to the clipboard.')).toBeInTheDocument()
  })

  it('clears a form only after confirmation', async () => {
    const user = userEvent.setup()
    getStore().update((d) => ({ ...d, writing: { 'sp-study': 'Robotics', 'ps-education': 'School' } }))
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await renderWriting()
    const clear = screen.getByRole('button', { name: 'Clear Form 3' })
    await user.click(clear)
    expect(confirm).toHaveBeenCalled()
    expect(getStore().getSnapshot().writing['sp-study']).toBe('Robotics')

    confirm.mockReturnValue(true)
    await user.click(clear)
    expect(getStore().getSnapshot().writing['sp-study']).toBeUndefined()
    expect(getStore().getSnapshot().writing['ps-education']).toBe('School')
    expect(box('Study Goals and Detailed Study Plan')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Clear Form 3' })).toBeDisabled()
  })

  it('warns when the browser blocks storage', async () => {
    setStore(new AppStore(createMemoryStore()))
    const user = userEvent.setup()
    await renderWriting()
    expect(screen.getByText('Your drafts are not being saved')).toBeInTheDocument()
    await user.type(box('Educational background'), 'Text')
    await act(async () => {
      await user.tab()
    })
    expect(within(formCard(2)).getAllByText('Not saved: this browser blocks storage').length).toBeGreaterThan(0)
  })
})
