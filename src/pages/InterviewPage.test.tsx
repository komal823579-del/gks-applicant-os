import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../app/routes'
import { NOT_VERIFIED_MESSAGE } from '../content/config'
import { APPLICANT_EXPERIENCES_EMPTY, PRACTICE_QUESTIONS, PRACTICE_THEMES, PREPARATION_CHECKLIST } from '../content/guides/interview'
import { createMemoryStore } from '../storage/kv'
import { MAX_NOTE_CHARS } from '../storage/schema'
import { AppStore, getStore, setStore } from '../storage/store'

beforeEach(() => {
  // Only Date is faked, so the save delay and user events run normally.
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
  await waitFor(() => expect(router.state.initialized).toBe(true), { timeout: 5000 })
  await screen.findByRole('heading', { level: 1, name: 'Interview preparation' }, { timeout: 5000 })
  return { router, ...view }
}

const [first, second] = PRACTICE_QUESTIONS
const noteBox = (text: string) => screen.getByRole('textbox', { name: `Your notes: ${text}` })
const practisedBox = (text: string) => screen.getByRole('checkbox', { name: `Practised: ${text}` })
const interview = () => getStore().getSnapshot().interview

describe('Interview preparation page (PRD §6.14)', () => {
  it('shows what the official texts say, round by round, apart from our practice material', async () => {
    await renderAt('/interview')
    const official = screen.getByRole('heading', { level: 2, name: 'What the official texts say' }).closest('section')!
    for (const name of ['How applicants are evaluated', 'Embassy Track: who evaluates you', 'University Track: who evaluates you']) {
      const block = within(official).getByRole('heading', { level: 3, name }).closest('[data-trust="official"]') as HTMLElement
      expect(within(block).getByText('Official')).toBeInTheDocument()
    }
    for (const ref of ['U-V01', 'U-V02', 'U-V03', 'U-V04', 'U-S08']) expect(within(official).getByText(new RegExp(`ref\\. ${ref}$`))).toBeInTheDocument()
    expect(within(official).getByText(/through the documents, an interview and other means/)).toBeInTheDocument()
    expect(within(official).getByText('Detailed evaluation methods may differ from one evaluating body to another.')).toBeInTheDocument()
    expect(within(official).getByText(/University Track selection plans that NIIED published on 23 September 2026/)).toBeInTheDocument()
    expect(within(official).getByText('Not published: the interview itself')).toBeInTheDocument()
    expect(within(official).queryByText(first.text)).not.toBeInTheDocument()

    const practice = screen.getByRole('heading', { level: 2, name: 'Practice questions and notes' }).closest('section')!
    expect(within(practice).getAllByText('Platform guidance').length).toBeGreaterThan(0)
    for (const t of PRACTICE_THEMES) expect(within(practice).getByRole('heading', { level: 3, name: t.title })).toBeInTheDocument()
    expect(within(practice).getAllByRole('textbox')).toHaveLength(PRACTICE_QUESTIONS.length)
  })

  it('keeps India’s interview format and dates marked Not verified, with the contacts', async () => {
    await renderAt('/interview')
    const india = screen.getByRole('heading', { level: 2, name: 'India' }).closest('section')!
    expect(within(india).getByText(/passed “the First Round and Interview Stage”/)).toBeInTheDocument()
    expect(within(india).getByText(/ref\. I-04$/)).toBeInTheDocument()
    expect(within(india).getAllByText(NOT_VERIFIED_MESSAGE).length).toBeGreaterThan(0)
    expect(within(india).getAllByRole('link', { name: 'KEC India' })[0]).toHaveAttribute('href', '/contacts#kec-india')
    expect(within(india).getAllByRole('link', { name: 'Embassy of Korea in India' })[0]).toHaveAttribute('href', '/contacts#embassy-india')
  })

  it('saves a note shortly after typing stops, and marks questions practised', async () => {
    const user = userEvent.setup()
    await renderAt('/interview')
    expect(screen.getByText(`0 of ${PRACTICE_QUESTIONS.length}`)).toBeInTheDocument()

    // Not saved on every keystroke: only once typing stops.
    fireEvent.change(noteBox(first.text), { target: { value: 'My own' } })
    expect(interview().notes[first.id]).toBeUndefined()
    expect(screen.getByText('Saving…')).toBeInTheDocument()
    await user.type(noteBox(first.text), ' reasons')
    await waitFor(() => expect(interview().notes[first.id]).toBe('My own reasons'))
    expect(screen.getByText('Saved on this device')).toBeInTheDocument()

    await user.click(practisedBox(first.text))
    expect(interview().practised[first.id]).toBe(true)
    expect(screen.getByText(`1 of ${PRACTICE_QUESTIONS.length}`)).toBeInTheDocument()
    await user.click(practisedBox(first.text))
    expect(interview().practised[first.id]).toBeUndefined()
    expect(screen.getByText(`0 of ${PRACTICE_QUESTIONS.length}`)).toBeInTheDocument()
  })

  it('saves at once when the box is left, keeps notes within the limit and removes emptied notes', async () => {
    await renderAt('/interview')
    const box = noteBox(second.text)
    fireEvent.change(box, { target: { value: 'x'.repeat(MAX_NOTE_CHARS + 50) } })
    expect(box).toHaveValue('x'.repeat(MAX_NOTE_CHARS))
    expect(screen.getByText(`${new Intl.NumberFormat('en-GB').format(MAX_NOTE_CHARS)} / ${new Intl.NumberFormat('en-GB').format(MAX_NOTE_CHARS)} characters (0 left)`)).toBeInTheDocument()
    fireEvent.blur(box)
    expect(interview().notes[second.id]).toHaveLength(MAX_NOTE_CHARS)

    fireEvent.change(box, { target: { value: '   ' } })
    fireEvent.blur(box)
    expect(interview().notes[second.id]).toBeUndefined()
  })

  it('keeps notes and marks when the page is opened again, and saves a note still being typed when the page is left', async () => {
    getStore().update((d) => ({ ...d, interview: { notes: { [first.id]: 'Saved before' }, practised: { [second.id]: true } } }))
    const { router } = await renderAt('/interview')
    expect(noteBox(first.text)).toHaveValue('Saved before')
    expect(practisedBox(second.text)).toBeChecked()
    expect(screen.getByText(`1 of ${PRACTICE_QUESTIONS.length}`)).toBeInTheDocument()

    fireEvent.change(noteBox(second.text), { target: { value: 'Typed just before leaving' } })
    await act(async () => {
      await router.navigate('/checklist')
    })
    await screen.findByRole('heading', { level: 1, name: 'Master Checklist' }, { timeout: 5000 })
    expect(interview().notes[second.id]).toBe('Typed just before leaving')
  })

  it('copies the notes as plain text, and has nothing to copy before any note is written', async () => {
    // user-event puts its own clipboard on navigator.
    const user = userEvent.setup()
    const { unmount } = await renderAt('/interview')
    expect(screen.getByRole('button', { name: 'Copy my notes' })).toBeDisabled()
    expect(screen.getByText('Nothing to copy yet.')).toBeInTheDocument()
    unmount()

    getStore().update((d) => ({ ...d, interview: { notes: { [first.id]: 'Robotics.' }, practised: {} } }))
    await renderAt('/interview')
    await user.click(screen.getByRole('button', { name: 'Copy my notes' }))
    expect(await screen.findByText('Your notes were copied. Paste them wherever you like.')).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toContain(`Q: ${first.text}\nRobotics.`)
  })

  it('labels the self-review prompts and the preparation checklist as our advice, and leaves the applicant experiences empty', async () => {
    await renderAt('/interview')
    for (const name of ['Self-review prompts', 'Preparation checklist']) {
      const card = screen.getByRole('heading', { level: 2, name }).closest('section')!
      expect(within(card).getAllByText('Platform guidance').length).toBeGreaterThan(0)
    }
    const checklist = screen.getByRole('heading', { level: 2, name: 'Preparation checklist' }).closest('section')!
    for (const item of PREPARATION_CHECKLIST) expect(within(checklist).getByText(item.text)).toBeInTheDocument()
    expect(within(checklist).queryByText('Official')).not.toBeInTheDocument()

    const experiences = screen.getByRole('heading', { level: 2, name: 'Applicant experiences' }).closest('section')!
    expect(within(experiences).getByText('Applicant experience')).toBeInTheDocument()
    expect(within(experiences).getByText(APPLICANT_EXPERIENCES_EMPTY)).toBeInTheDocument()
  })
})
