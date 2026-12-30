import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GKSU_2027_DOCUMENTS } from '../../content/gksu-2027/documents'
import { PREVIEW_NOTICE } from '../domain/account'
import { READY_MEANING, type DocumentFields } from '../domain/documents'
import { documentFromEntry, GKSU_2027_DOCUMENT_SET, planStartingList } from '../domain/documentSets'
import { emptyProfileFields, type ProfileFields } from '../domain/profile'
import { addDays, localToday } from '../domain/roadmapTemplate'
import type { FakeDocumentState } from './documents/fakeRepository.testkit'
import { storedDocument } from './documents/fakeRepository.testkit'

// The page reaches Firestore only through the repositories, replaced here by fakes kept in memory.
const fake = vi.hoisted(() => ({
  state: { documents: new Map(), clock: 1000, nextId: 1 } as unknown as FakeDocumentState,
  profile: null as Record<string, unknown> | null,
}))
vi.mock('../data/documentRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/documentRepository')>('../data/documentRepository')
  const { fakeDocumentRepository } = await import('./documents/fakeRepository.testkit')
  return fakeDocumentRepository(fake.state, actual)
})
vi.mock('../data/profileRepository', async () => {
  const { ProfileValidationError } = await vi.importActual<typeof import('../data/profileRepository')>('../data/profileRepository')
  return { getProfile: vi.fn(async () => (fake.profile ? { ...fake.profile } : null)), updateProfile: vi.fn(), ProfileValidationError }
})
vi.mock('../firebase', () => ({ getFirebase: () => ({}) }))
vi.mock('../auth/actions', () => ({ startSession: vi.fn() }))

const alice = { uid: 'alice', email: 'alice@example.com', emailVerified: true }
const PROFILE: Partial<ProfileFields> = { programme: 'gks-u', intendedYear: 2027, intendedLevel: 'bachelor', track: 'embassy', citizenshipCountry: 'IN' }
const SET = GKSU_2027_DOCUMENT_SET
const entry = (id: string) => GKSU_2027_DOCUMENTS.find((e) => e.id === id)!
const TODAY = localToday(new Date())

function setProfile(p: Partial<ProfileFields>) {
  fake.profile = { ...emptyProfileFields(), schemaVersion: 1, noticeVersion: '2026-12-23', createdAt: 't0', updatedAt: 't0', ...p }
}

/** Stores a guide document for this entry, changed as given. */
function seedGuide(guideId: string, change: Partial<DocumentFields> = {}, extra: Parameters<typeof storedDocument>[2] = {}) {
  const id = `gksu-2027--${guideId}`
  fake.state.documents.set(id, storedDocument(id, { ...documentFromEntry(SET, entry(guideId), false), ...change }, extra))
  return id
}

function seedOwn(n: number, change: Partial<DocumentFields> = {}, extra: Parameters<typeof storedDocument>[2] = {}) {
  const id = `custom-${String(n).padStart(12, '0')}`
  fake.state.documents.set(
    id,
    storedDocument(
      id,
      {
        setId: null,
        guideId: null,
        guideHash: null,
        origin: 'custom',
        applicationYear: null,
        name: 'Bank statement',
        customLabel: null,
        requirement: 'personal',
        needsReview: false,
        status: 'not-started',
        issuingAuthority: null,
        issueDate: null,
        expiryDate: null,
        translationStatus: null,
        authenticationStatus: null,
        copyStatus: null,
        notApplicableReason: null,
        privateNote: null,
        ...change,
      },
      extra,
    ),
  )
  return id
}

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** A fresh page and session for each test (the session and the records live in modules). */
async function renderPage() {
  vi.resetModules()
  const { MyDocumentsPage } = await import('./MyDocumentsPage')
  const { session } = await import('../auth/session')
  const repo = await import('../data/documentRepository')
  const router = createMemoryRouter(
    [
      { path: '/workspace/documents', element: <MyDocumentsPage /> },
      { path: '/workspace/documents/:documentId', element: <h1>Document page</h1> },
      { path: '/workspace/profile', element: <h1>Profile page</h1> },
      { path: '/workspace', element: <h1>Overview</h1> },
      { path: '/account', element: <h1>Account</h1> },
    ],
    { initialEntries: ['/workspace/documents'] },
  )
  render(<RouterProvider router={router} />)
  const ready = () =>
    act(() => {
      session.userChanged(alice)
      session.setupSucceeded('alice')
    })
  return { session, ready, router, repo }
}

async function open() {
  const page = await renderPage()
  page.ready()
  await waitFor(() => expect(screen.queryByText('Opening your documents…')).not.toBeInTheDocument())
  return page
}

const card = (name: string) => screen.getByRole('link', { name }).closest('li')!

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
  fake.state.documents = new Map()
  fake.state.clock = 1000
  fake.state.nextId = 1
  setProfile(PROFILE)
})

describe('My documents: the starting list', () => {
  it('shows the header, the tabs and the preview notice, and the gate until signed in', async () => {
    const { session } = await renderPage()
    expect(screen.getByRole('heading', { level: 1, name: 'My documents' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Workspace' })).toBeInTheDocument()
    expect(screen.getByText(PREVIEW_NOTICE)).toBeInTheDocument()
    act(() => session.userChanged(null))
    expect(screen.getByRole('heading', { name: 'Sign in to open your workspace' })).toBeInTheDocument()
  })

  it('asks for the programme and GKS year first', async () => {
    setProfile({ track: 'embassy' })
    await open()
    expect(screen.getByRole('heading', { name: 'Start your document list' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add your programme and GKS year in My profile' })).toHaveAttribute('href', '/workspace/profile')
    expect(screen.queryByRole('button', { name: /^Add \d+ documents?$/ })).not.toBeInTheDocument()
  })

  it.each([
    [{ programme: 'gks-g', intendedYear: 2027, intendedLevel: 'master' }, 'Your profile says 2027 GKS-G. You can still add your own documents.'],
    [{ programme: 'gks-u', intendedYear: 2028 }, 'Your profile says 2028 GKS-U. You can still add your own documents.'],
  ] as const)('says honestly when the app has no Document Guide for the plan (%o)', async (p, text) => {
    setProfile(p)
    await open()
    expect(screen.getByRole('heading', { name: 'No Document Guide for your plan yet' })).toBeInTheDocument()
    expect(screen.getByText('The app has a Document Guide for 2027 GKS-U only.')).toBeInTheDocument()
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open My profile' })).toHaveAttribute('href', '/workspace/profile')
    expect(screen.getByRole('form', { name: 'Add your own document' })).toBeInTheDocument()
  })

  it('previews the list: details used, documents by group, Required ticked, the rest with their condition', async () => {
    setProfile({ programme: 'gks-u', intendedYear: 2027, track: 'university' })
    await open()
    const plan = planStartingList(SET, { ...emptyProfileFields(), track: 'university' })
    const start = screen.getByRole('heading', { name: 'Start your document list' }).closest('section')!
    expect(within(start).getByRole('link', { name: '2027 GKS-U Document Guide' })).toHaveAttribute('href', '/documents')
    expect(start).toHaveTextContent(/checked \d{1,2} \w+ \d{4}\./)
    const details = within(start).getByRole('heading', { name: 'Planning details used' }).parentElement!
    expect(within(details).getByText('Track:').nextSibling).toHaveTextContent('University Track')
    expect(within(details).getByText('Degree level:').nextSibling).toHaveTextContent('Not added')
    expect(within(start).getByRole('link', { name: 'Change them in My profile' })).toHaveAttribute('href', '/workspace/profile')
    expect(within(start).getByRole('heading', { name: `Documents: 10 of ${plan.documents.length} ticked` })).toBeInTheDocument()
    // Groups as the Document Guide has them.
    expect(within(start).getByRole('group', { name: 'Forms to complete (No. 1–7)' })).toBeInTheDocument()
    expect(within(start).getByRole('group', { name: 'After selection' })).toBeInTheDocument()
    expect(within(start).getByRole('checkbox', { name: 'High-school transcript (No. 10)' })).toBeChecked()
    const language = within(start).getByRole('checkbox', { name: entry('language-test').name })
    expect(language).not.toBeChecked()
    expect(language).toHaveAccessibleDescription(expect.stringContaining('Optional'))
    expect(language).toHaveAccessibleDescription(expect.stringContaining(entry('language-test').condition!))
    // A missing deciding detail: Needs review, not ticked.
    const assoc = within(start).getByRole('checkbox', { name: entry('associate-graduation').name })
    expect(assoc).not.toBeChecked()
    expect(assoc).toHaveAccessibleDescription(expect.stringContaining('Needs review: Bachelor’s applicants only'))
    expect(within(start).getByText('Nothing is uploaded: you track names, statuses and dates.')).toBeInTheDocument()
    expect(within(start).getByRole('button', { name: 'Add 10 documents' })).toBeInTheDocument()
  })

  it('says what is left out and why', async () => {
    setProfile({ ...PROFILE, intendedLevel: 'associate' })
    await open()
    const start = screen.getByRole('heading', { name: 'Start your document list' }).closest('section')!
    expect(within(start).getByRole('heading', { name: 'Left out: 2' })).toBeInTheDocument()
    expect(within(start).getByText('Bachelor’s applicants only: 2')).toBeInTheDocument()
    expect(within(start).queryByRole('checkbox', { name: entry('associate-graduation').name })).not.toBeInTheDocument()
    expect(within(start).getByText('See which documents')).toBeInTheDocument()
  })

  it('adds the ticked documents in one go, then shows the list', async () => {
    const { repo } = await open()
    const user = userEvent.setup()
    await user.click(screen.getByRole('checkbox', { name: entry('language-test').name }))
    await user.click(screen.getByRole('checkbox', { name: entry('form-7').name }))
    await user.click(screen.getByRole('button', { name: 'Add 10 documents' }))
    expect(await screen.findByText('10 documents added to your list.')).toHaveAttribute('role', 'status')
    expect(repo.addDocuments).toHaveBeenCalledTimes(1)
    const sent = vi.mocked(repo.addDocuments).mock.calls[0][1].map((d) => d.fields.guideId)
    expect(sent).toContain('language-test')
    expect(sent).not.toContain('form-7')
    expect(fake.state.documents.size).toBe(10)
    expect(screen.getByRole('heading', { name: 'Your documents' })).toHaveFocus()
    expect(screen.queryByRole('heading', { name: 'Start your document list' })).not.toBeInTheDocument()
    expect(screen.getByText('tracked').previousSibling).toHaveTextContent('10')
    expect(screen.getByText(READY_MEANING)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Add from the Document Guide' })).toBeInTheDocument()
  })

  it('asks for a tick, and says why it couldn’t add', async () => {
    const { repo } = await open()
    const user = userEvent.setup()
    for (const box of screen.getAllByRole('checkbox')) if ((box as HTMLInputElement).checked) await user.click(box)
    await user.click(screen.getByRole('button', { name: 'Add 0 documents' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Tick at least one document to add.')
    await user.click(screen.getByRole('checkbox', { name: entry('form-1').name }))
    setOnline(false)
    await user.click(screen.getByRole('button', { name: 'Add 1 document' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You’re offline. Nothing was saved: try again when you’re back online.')
    expect(repo.addDocuments).not.toHaveBeenCalled()
  })

  it('says when the documents can’t be read, and tries again', async () => {
    const page = await renderPage()
    vi.mocked(page.repo.loadDocuments).mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'permission-denied' }))
    page.ready()
    expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t open your documents. Sign out, sign in again, and try once more.')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Start your document list' })).toBeInTheDocument()
  })
})

describe('My documents: the list', () => {
  it('counts what is marked, never a percentage, and says what Ready means', async () => {
    seedGuide('form-1', { status: 'ready' })
    seedGuide('form-2', { status: 'requested' })
    seedGuide('hs-transcript', { status: 'translation-pending' })
    seedGuide('hs-graduation')
    seedOwn(1, { status: 'ready' }, { archivedAt: 5 })
    await open()
    const summary = screen.getByRole('heading', { name: 'Your documents' }).closest('section')!
    expect(within(summary).getByText('tracked').previousSibling).toHaveTextContent('4')
    expect(within(summary).getByText('ready').previousSibling).toHaveTextContent('1')
    expect(within(summary).getByText('in progress').previousSibling).toHaveTextContent('2')
    expect(within(summary).getByText('not started').previousSibling).toHaveTextContent('1')
    expect(within(summary).queryByText('need attention')).not.toBeInTheDocument()
    expect(summary).toHaveTextContent(READY_MEANING)
    expect(summary.textContent).not.toMatch(/%/)
  })

  it('shows each document with its label, status, steps, expiry and flags, linking to its page', async () => {
    const soon = addDays(TODAY, 20)
    seedGuide('hs-transcript', { status: 'authentication-pending', customLabel: 'Class 12, CBSE', translationStatus: 'done', authenticationStatus: 'in-progress', expiryDate: soon })
    seedGuide('hs-graduation', { guideHash: '00000000' })
    seedGuide('form-1')
    fake.state.documents.set('gksu-2027--gone-entry', storedDocument('gksu-2027--gone-entry', { ...documentFromEntry(SET, entry('awards'), false), guideId: 'gone-entry', name: 'Old entry' }))
    seedGuide('associate-transcript', { needsReview: true })
    seedOwn(1, { expiryDate: addDays(TODAY, -3) })
    await open()
    const transcript = card('High-school transcript (No. 10)')
    expect(screen.getByRole('link', { name: 'High-school transcript (No. 10)' })).toHaveAttribute('href', '/workspace/documents/gksu-2027--hs-transcript')
    expect(transcript).toHaveTextContent('Class 12, CBSE')
    expect(transcript).toHaveTextContent('Required')
    expect(transcript).toHaveTextContent('Authentication pending')
    expect(transcript).toHaveTextContent('Translation: Done')
    expect(transcript).toHaveTextContent('Authentication: In progress')
    expect(transcript).not.toHaveTextContent('Copies:')
    expect(within(transcript).getByText(/^Expires soon: /)).toBeInTheDocument()
    expect(card('High-school graduation certificate (No. 9)')).toHaveTextContent('Changed in the Document Guide')
    expect(card('Old entry')).toHaveTextContent('No longer in the Document Guide')
    expect(card(entry('associate-transcript').name)).toHaveTextContent('Needs review')
    expect(card('Bank statement')).toHaveTextContent(/Expired \d/)
    // Grouped as the Document Guide groups them.
    expect(screen.getByRole('heading', { name: 'Required certificates (No. 8–15) · 3' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Your own documents · 1' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'No longer in the Document Guide · 1' })).toBeInTheDocument()
    expect(screen.getByText('need attention').previousSibling).toHaveTextContent('5')
  })

  it('filters by status, Required only and Needs attention', async () => {
    seedGuide('form-1', { status: 'ready' })
    seedGuide('hs-transcript', { status: 'received' })
    seedGuide('language-test', { status: 'requested', expiryDate: addDays(TODAY, 10) })
    seedOwn(1, { status: 'not-applicable' })
    await open()
    const user = userEvent.setup()
    expect(screen.getByText('Showing 4 of 4 documents')).toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by status' }), 'In progress (2)')
    expect(screen.getByText('Showing 2 of 4 documents')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Required only' }))
    expect(screen.getByRole('button', { name: 'Required only' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Showing 1 of 4 documents')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'High-school transcript (No. 10)' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    await user.click(screen.getByRole('button', { name: 'Needs attention (1)' }))
    expect(screen.getByText('Showing 1 of 4 documents')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: entry('language-test').name })).toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by status' }), 'Ready (1)')
    expect(screen.getByText('No documents match')).toBeInTheDocument()
  })

  it('adds a document from the Document Guide, offering those left out with their reason', async () => {
    setProfile({ ...PROFILE, intendedLevel: 'associate' })
    seedGuide('form-1')
    const { repo } = await open()
    const add = screen.getByRole('heading', { name: 'Add from the Document Guide' }).closest('section')!
    expect(add).toHaveTextContent(`${GKSU_2027_DOCUMENTS.length - 1} documents not in your list yet.`)
    const user = userEvent.setup()
    await user.click(within(add).getByText('Show them'))
    const assoc = within(add).getByRole('button', { name: `Add: “${entry('associate-graduation').name}”` }).closest('li')!
    expect(assoc).toHaveTextContent('Left out: Bachelor’s applicants only')
    await user.click(within(add).getByRole('button', { name: `Add: “${entry('awards').name}”` }))
    expect(await within(add).findByText(`“${entry('awards').name}” added.`)).toBeInTheDocument()
    expect(within(add).getByRole('link', { name: `Open “${entry('awards').name}”` })).toHaveAttribute('href', '/workspace/documents/gksu-2027--awards')
    expect(vi.mocked(repo.addDocuments).mock.calls[0][1]).toEqual([{ id: 'gksu-2027--awards', fields: documentFromEntry(SET, entry('awards'), false) }])
    expect(within(add).queryByRole('button', { name: `Add: “${entry('awards').name}”` })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: entry('awards').name })).toBeInTheDocument()
  })

  it('adds an own document after checking its name', async () => {
    seedGuide('form-1')
    await open()
    const user = userEvent.setup()
    const form = screen.getByRole('form', { name: 'Add your own document' })
    await user.click(within(form).getByRole('button', { name: 'Add document' }))
    expect(within(form).getByRole('textbox', { name: 'Name' })).toHaveAccessibleDescription('Give the document a name.')
    expect(within(form).getByRole('textbox', { name: 'Name' })).toHaveFocus()
    await user.type(within(form).getByRole('textbox', { name: 'Name' }), 'Bank statement')
    await user.type(within(form).getByRole('textbox', { name: 'Your label (optional)' }), 'For the visa')
    await user.selectOptions(within(form).getByRole('combobox', { name: 'Status' }), 'Requested')
    await user.click(within(form).getByRole('button', { name: 'Add document' }))
    expect(await within(form).findByText('“Bank statement” added.')).toBeInTheDocument()
    expect(within(form).getByRole('link', { name: 'Open “Bank statement”' })).toHaveAttribute('href', '/workspace/documents/custom-000000000001')
    expect(fake.state.documents.get('custom-000000000001')).toMatchObject({ name: 'Bank statement', customLabel: 'For the visa', status: 'requested', requirement: 'personal' })
    expect(card('Bank statement')).toHaveTextContent('Personal')
    expect(within(form).getByRole('textbox', { name: 'Name' })).toHaveValue('')
  })

  it('folds archived documents away, each with Restore', async () => {
    seedGuide('form-1')
    seedOwn(1, {}, { archivedAt: 5 })
    await open()
    expect(screen.getByText('Showing 1 of 1 document')).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getByText('Archived documents (1)'))
    await user.click(screen.getByRole('button', { name: 'Restore: “Bank statement”' }))
    expect(await screen.findByText('“Bank statement” restored.')).toBeInTheDocument()
    expect(fake.state.documents.get('custom-000000000001')?.archivedAt).toBeNull()
    expect(card('Bank statement')).toHaveTextContent('Not started')
  })
})
