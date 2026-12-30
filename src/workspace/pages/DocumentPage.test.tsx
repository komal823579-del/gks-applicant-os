import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GKSU_2027_DOCUMENTS } from '../../content/gksu-2027/documents'
import { PREVIEW_NOTICE } from '../domain/account'
import { READY_MEANING, type DocumentFields } from '../domain/documents'
import { documentFromEntry, GKSU_2027_DOCUMENT_SET, guideHash } from '../domain/documentSets'
import { emptyProfileFields, type ProfileFields } from '../domain/profile'
import { GKSU_2027_TEMPLATE, planRoadmap } from '../domain/roadmapTemplate'
import type { FakeDocumentState } from './documents/fakeRepository.testkit'
import { storedDocument } from './documents/fakeRepository.testkit'
import type { FakeState } from './roadmap/fakeRepository.testkit'
import { storedRoadmap, storedTask } from './roadmap/fakeRepository.testkit'

// The page reaches Firestore only through the repositories, replaced here by fakes kept in memory.
const fake = vi.hoisted(() => ({
  state: { documents: new Map(), clock: 1000, nextId: 1 } as unknown as FakeDocumentState,
  roadmap: { roadmaps: new Map(), tasks: new Map(), clock: 1000, nextId: 1 } as unknown as FakeState,
  profile: null as Record<string, unknown> | null,
}))
vi.mock('../data/documentRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/documentRepository')>('../data/documentRepository')
  const { fakeDocumentRepository } = await import('./documents/fakeRepository.testkit')
  return fakeDocumentRepository(fake.state, actual)
})
vi.mock('../data/taskRepository', async () => {
  const actual = await vi.importActual<typeof import('../data/taskRepository')>('../data/taskRepository')
  const { fakeRepository } = await import('./roadmap/fakeRepository.testkit')
  return fakeRepository(fake.roadmap, actual)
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
const YEAR = new Date().getFullYear()
const TRANSCRIPT = 'gksu-2027--hs-transcript'
const OWN_ID = 'custom-aaaaaaaaaaaa'

function setProfile(p: Partial<ProfileFields>) {
  fake.profile = { ...emptyProfileFields(), schemaVersion: 1, noticeVersion: '2026-12-23', createdAt: 't0', updatedAt: 't0', ...p }
}

function seedGuide(guideId: string, change: Partial<DocumentFields> = {}, extra: Parameters<typeof storedDocument>[2] = {}) {
  const id = `gksu-2027--${guideId}`
  fake.state.documents.set(id, storedDocument(id, { ...documentFromEntry(SET, entry(guideId), false), ...change }, extra))
  return id
}

function seedOwn(change: Partial<DocumentFields> = {}, extra: Parameters<typeof storedDocument>[2] = {}) {
  fake.state.documents.set(
    OWN_ID,
    storedDocument(
      OWN_ID,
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
}

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
}

/** Stands in for My documents: shows the notice handed over. */
function DocumentsStub() {
  const location = useLocation()
  return (
    <>
      <h1>My documents</h1>
      <p>{(location.state as { notice?: string } | null)?.notice}</p>
    </>
  )
}

/** A fresh document page for this document, with Alice signed in, once it has opened. */
async function open(documentId: string) {
  cleanup()
  vi.resetModules()
  const { DocumentPage } = await import('./DocumentPage')
  const { session } = await import('../auth/session')
  const repo = await import('../data/documentRepository')
  const router = createMemoryRouter(
    [
      { path: '/workspace/documents/:documentId', element: <DocumentPage /> },
      { path: '/workspace/documents', element: <DocumentsStub /> },
      { path: '/workspace', element: <h1>Overview</h1> },
    ],
    { initialEntries: [`/workspace/documents/${documentId}`] },
  )
  render(<RouterProvider router={router} />)
  act(() => {
    session.userChanged(alice)
    session.setupSucceeded('alice')
  })
  await waitFor(() => expect(screen.queryByText('Opening your document…')).not.toBeInTheDocument())
  return { router, repo }
}

const form = () => screen.getByRole('form', { name: 'Your details for this document' })
const dateLists = (legend: string) => {
  const group = within(form()).getByRole('group', { name: legend })
  return { day: within(group).getByRole('combobox', { name: 'Day' }), month: within(group).getByRole('combobox', { name: 'Month' }), year: within(group).getByRole('combobox', { name: 'Year' }) }
}

beforeEach(() => {
  vi.clearAllMocks()
  setOnline(true)
  fake.state.documents = new Map()
  fake.state.clock = 1000
  fake.state.nextId = 1
  fake.roadmap.roadmaps = new Map()
  fake.roadmap.tasks = new Map()
  setProfile(PROFILE)
})

describe('Document page', () => {
  it('shows the header, the tabs, the preview notice and a way back', async () => {
    seedGuide('hs-transcript')
    await open(TRANSCRIPT)
    expect(screen.getByRole('heading', { level: 1, name: 'Document' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'My documents' })).toHaveAttribute('href', '/workspace/documents')
    expect(screen.getByRole('navigation', { name: 'Workspace' })).toBeInTheDocument()
    expect(screen.getByText(PREVIEW_NOTICE)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'High-school transcript (No. 10)' })).toBeInTheDocument()
  })

  it('says plainly when the document is not tracked', async () => {
    await open('gksu-2027--form-1')
    expect(screen.getByRole('heading', { name: 'Not in your documents' })).toBeInTheDocument()
    expect(screen.getByText('This document isn’t in your list. It may have been deleted.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to My documents' })).toHaveAttribute('href', '/workspace/documents')
  })

  it('shows what the Document Guide says now, with the way to the full entry', async () => {
    seedGuide('hs-transcript')
    await open(TRANSCRIPT)
    const guide = screen.getByRole('heading', { name: 'What the Document Guide says' }).closest('section')!
    const e = entry('hs-transcript')
    expect(guide).toHaveTextContent('2027 GKS-U Document Guide, as it is now.')
    expect(within(guide).getByText('Who issues it').nextSibling).toHaveTextContent(e.issuer)
    expect(within(guide).getByText('Original or copy').nextSibling).toHaveTextContent(e.originalOrCopy)
    expect(within(guide).getByText('Language').nextSibling).toHaveTextContent(e.language)
    expect(within(guide).getByText('Authentication').nextSibling).toHaveTextContent(e.authentication)
    expect(within(guide).getByRole('link', { name: 'Open in the Document Guide' })).toHaveAttribute('href', '/documents/hs-transcript')
  })

  it('links the roadmap task about the document, when the roadmap has one (D50)', async () => {
    const plan = planRoadmap(GKSU_2027_TEMPLATE, { ...emptyProfileFields(), ...PROFILE })
    fake.roadmap.roadmaps.set('gksu-2027', storedRoadmap(plan.roadmap))
    for (const t of plan.tasks) fake.roadmap.tasks.set(t.id, storedTask(t.id, t.fields))
    const task = plan.tasks.find((t) => t.item.documentId === 'hs-transcript')!
    seedGuide('hs-transcript')
    await open(TRANSCRIPT)
    const card = (await screen.findByRole('heading', { name: 'In your roadmap' })).closest('section')!
    expect(within(card).getByRole('link', { name: task.item.title })).toHaveAttribute('href', `/workspace/tasks/${task.id}`)
    expect(card).toHaveTextContent('Not started')
  })

  it('has no roadmap link for an own document, or without a roadmap', async () => {
    seedGuide('hs-transcript')
    await open(TRANSCRIPT)
    expect(screen.queryByRole('heading', { name: 'In your roadmap' })).not.toBeInTheDocument()
    seedOwn()
    await open(OWN_ID)
    expect(screen.queryByRole('heading', { name: 'What the Document Guide says' })).not.toBeInTheDocument()
    expect(screen.getByText('Your own document')).toBeInTheDocument()
  })

  it('saves the person’s details from the version shown, with dates picked from lists', async () => {
    seedGuide('hs-transcript')
    const { repo } = await open(TRANSCRIPT)
    const user = userEvent.setup()
    expect(within(form()).getByRole('combobox', { name: 'Status' })).toHaveAccessibleDescription(READY_MEANING)
    await user.selectOptions(within(form()).getByRole('combobox', { name: 'Status' }), 'Received')
    await user.type(within(form()).getByRole('textbox', { name: 'Your label (optional)' }), 'Class 12, CBSE')
    await user.type(within(form()).getByRole('textbox', { name: 'Issuing authority (optional)' }), 'Central Board')
    const issue = dateLists('Issue date')
    // Newest year first, 30 years back.
    expect(within(issue.year).getAllByRole('option').map((o) => o.textContent)).toEqual(['Year', ...Array.from({ length: 31 }, (_, i) => String(YEAR - i))])
    await user.selectOptions(issue.day, '15')
    await user.selectOptions(issue.month, 'May')
    expect(within(form()).getByText('Choose the day, month and year.')).toBeInTheDocument()
    await user.selectOptions(issue.year, String(YEAR - 1))
    const expiry = dateLists('Expiry date')
    // Oldest year first, from 5 years back to 15 ahead.
    expect(within(expiry.year).getAllByRole('option').map((o) => o.textContent)).toEqual(['Year', ...Array.from({ length: 21 }, (_, i) => String(YEAR - 5 + i))])
    await user.selectOptions(within(form()).getByRole('combobox', { name: 'Translation' }), 'Done')
    await user.selectOptions(within(form()).getByRole('combobox', { name: 'Authentication (apostille or consular confirmation)' }), 'To do')
    await user.type(within(form()).getByRole('textbox', { name: 'Private note' }), '  In the blue folder ')
    expect(within(form()).getByRole('textbox', { name: 'Private note' })).toHaveAccessibleDescription(expect.stringContaining('Don’t write passport, ID or document numbers here.'))
    expect(within(form()).getByText('Not saved yet')).toBeInTheDocument()
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(await within(form()).findByText('Saved.')).toBeInTheDocument()
    const [, id, next, version] = vi.mocked(repo.updateDocument).mock.calls[0]
    expect(id).toBe(TRANSCRIPT)
    expect(version).toBe(1)
    expect(next).toMatchObject({
      status: 'received',
      customLabel: 'Class 12, CBSE',
      issuingAuthority: 'Central Board',
      issueDate: `${YEAR - 1}-05-15`,
      translationStatus: 'done',
      authenticationStatus: 'to-do',
      copyStatus: null,
      privateNote: 'In the blue folder',
    })
    expect(fake.state.documents.get(TRANSCRIPT)).toMatchObject({ version: 2, name: 'High-school transcript (No. 10)', requirement: 'required' })
    expect(within(form()).queryByText('Not saved yet')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'High-school transcript (No. 10)' }).closest('section')).toHaveTextContent('Translation: Done')
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(within(form()).getByText('No changes to save.')).toBeInTheDocument()
    expect(repo.updateDocument).toHaveBeenCalledTimes(1)
  })

  it('checks the fields first: expiry before issue, and a reason only with Not applicable', async () => {
    seedGuide('hs-transcript', { issueDate: `${YEAR}-03-10` })
    const { repo } = await open(TRANSCRIPT)
    const user = userEvent.setup()
    const expiry = dateLists('Expiry date')
    await user.selectOptions(expiry.day, '1')
    await user.selectOptions(expiry.month, 'March')
    await user.selectOptions(expiry.year, String(YEAR))
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(within(form()).getByRole('alert')).toHaveTextContent('Some details need a change before they can be saved.')
    expect(within(form()).getByText('The expiry date can’t be before the issue date.')).toBeInTheDocument()
    expect(dateLists('Expiry date').day).toHaveFocus()
    expect(repo.updateDocument).not.toHaveBeenCalled()

    expect(within(form()).queryByRole('textbox', { name: 'Why it doesn’t apply (optional)' })).not.toBeInTheDocument()
    await user.selectOptions(dateLists('Expiry date').year, String(YEAR + 2))
    await user.selectOptions(within(form()).getByRole('combobox', { name: 'Status' }), 'Not applicable')
    await user.type(within(form()).getByRole('textbox', { name: 'Why it doesn’t apply (optional)' }), 'School sends it directly')
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(await within(form()).findByText('Saved.')).toBeInTheDocument()
    expect(fake.state.documents.get(TRANSCRIPT)).toMatchObject({ status: 'not-applicable', notApplicableReason: 'School sends it directly', expiryDate: `${YEAR + 2}-03-01` })
  })

  it('Cancel puts the saved details back', async () => {
    seedGuide('hs-transcript', { privateNote: 'Saved note' })
    await open(TRANSCRIPT)
    const user = userEvent.setup()
    await user.type(within(form()).getByRole('textbox', { name: 'Private note' }), ' and more')
    await user.click(within(form()).getByRole('button', { name: 'Cancel' }))
    expect(within(form()).getByRole('textbox', { name: 'Private note' })).toHaveValue('Saved note')
    expect(within(form()).queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
  })

  it('a change made on another device is never overwritten: the latest shows, and the typed changes stay', async () => {
    seedGuide('hs-transcript')
    const { repo } = await open(TRANSCRIPT)
    fake.state.documents.set(TRANSCRIPT, { ...fake.state.documents.get(TRANSCRIPT)!, status: 'ready', privateNote: 'From my laptop', version: 2 })
    const user = userEvent.setup()
    await user.selectOptions(within(form()).getByRole('combobox', { name: 'Originals and copies' }), 'Done')
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(await within(form()).findByRole('alert')).toHaveTextContent('This document changed on another device. The latest is shown below; your changes are kept.')
    const latest = within(form()).getByText('Saved on your other device').parentElement!
    expect(latest).toHaveTextContent('Status:Ready')
    expect(latest).toHaveTextContent('Private note:From my laptop')
    expect(within(form()).getByRole('combobox', { name: 'Status' })).toHaveValue('ready')
    expect(within(form()).getByRole('combobox', { name: 'Originals and copies' })).toHaveValue('done')
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(await within(form()).findByText('Saved.')).toBeInTheDocument()
    expect(vi.mocked(repo.updateDocument).mock.calls[1][3]).toBe(2)
    expect(fake.state.documents.get(TRANSCRIPT)).toMatchObject({ status: 'ready', privateNote: 'From my laptop', copyStatus: 'done', version: 3 })
  })

  it('asks before leaving with changes not saved', async () => {
    seedGuide('hs-transcript')
    const { router } = await open(TRANSCRIPT)
    const user = userEvent.setup()
    await user.type(within(form()).getByRole('textbox', { name: 'Private note' }), 'Draft')
    await act(() => router.navigate('/workspace'))
    expect(screen.getByRole('alertdialog', { name: 'Leave without saving?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Leave without saving' }))
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument()
  })
})

describe('Document page: flags (D48)', () => {
  it('a document added while a detail was missing: keep it, or mark it Not applicable', async () => {
    setProfile({ ...PROFILE, intendedLevel: null })
    seedGuide('associate-graduation', { needsReview: true })
    seedGuide('associate-transcript', { needsReview: true })
    await open('gksu-2027--associate-graduation')
    const user = userEvent.setup()
    expect(screen.getByText(/it’s for Bachelor’s applicants only\. Check whether it applies to you\./)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mark Not applicable' }))
    expect(await screen.findByText('Marked Not applicable.')).toBeInTheDocument()
    expect(fake.state.documents.get('gksu-2027--associate-graduation')).toMatchObject({ status: 'not-applicable', needsReview: false })
    expect(within(form()).getByRole('combobox', { name: 'Status' })).toHaveValue('not-applicable')

    await open('gksu-2027--associate-transcript')
    await user.click(screen.getByRole('button', { name: 'Keep this document' }))
    expect(await screen.findByText('Kept in your documents.')).toBeInTheDocument()
    expect(fake.state.documents.get('gksu-2027--associate-transcript')).toMatchObject({ status: 'not-started', needsReview: false })
    expect(screen.queryByRole('button', { name: 'Keep this document' })).not.toBeInTheDocument()
  })

  it('says when the profile now shows it doesn’t apply', async () => {
    setProfile({ ...PROFILE, intendedLevel: 'associate' })
    seedGuide('associate-graduation')
    await open('gksu-2027--associate-graduation')
    const box = screen.getByText('May not apply to you', { selector: 'p' }).parentElement!
    expect(box).toHaveTextContent('Bachelor’s applicants only. Your profile says: Associate degree, Embassy Track, India.')
    await userEvent.setup().click(within(box).getByRole('button', { name: 'Mark Not applicable' }))
    expect(await screen.findByText('Marked Not applicable.')).toBeInTheDocument()
    expect(fake.state.documents.get('gksu-2027--associate-graduation')?.status).toBe('not-applicable')
  })

  it('a changed entry: says what changed; marking it reviewed takes the new name and label and keeps the details', async () => {
    seedGuide('hs-transcript', { guideHash: '00000000', name: 'High-school transcript (old name)', requirement: 'optional', status: 'ready', privateNote: 'Mine' })
    const { repo } = await open(TRANSCRIPT)
    const box = screen.getByText('Changed in the Document Guide', { selector: 'p' }).parentElement!
    expect(box).toHaveTextContent('Name now: High-school transcript (No. 10)')
    expect(box).toHaveTextContent('Optional → Required')
    await userEvent.setup().click(within(box).getByRole('button', { name: 'Mark as reviewed' }))
    expect(await screen.findByText('Marked as reviewed.')).toBeInTheDocument()
    expect(repo.acceptGuideChange).toHaveBeenCalledWith('alice', TRANSCRIPT, { name: 'High-school transcript (No. 10)', requirement: 'required', guideHash: guideHash(entry('hs-transcript')) }, 1, expect.any(Function))
    expect(fake.state.documents.get(TRANSCRIPT)).toMatchObject({ name: 'High-school transcript (No. 10)', requirement: 'required', status: 'ready', privateNote: 'Mine', version: 2 })
    expect(screen.queryByText('Changed in the Document Guide')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'High-school transcript (No. 10)' })).toBeInTheDocument()
  })

  it('an entry no longer in the guide can be archived and restored, never deleted', async () => {
    const id = 'gksu-2027--gone-entry'
    fake.state.documents.set(id, storedDocument(id, { ...documentFromEntry(SET, entry('awards'), false), guideId: 'gone-entry', name: 'Old entry' }))
    await open(id)
    expect(screen.getByText('This document is no longer in the Document Guide, so there is no current text to show.')).toBeInTheDocument()
    const box = screen.getByText('No longer in the Document Guide', { selector: 'p' }).parentElement!
    const user = userEvent.setup()
    await user.click(within(box).getByRole('button', { name: 'Archive' }))
    expect(await screen.findByText('Document archived.')).toBeInTheDocument()
    expect(fake.state.documents.get(id)?.archivedAt).not.toBeNull()
    await user.click(within(screen.getByText('Archived', { selector: 'p' }).parentElement!).getByRole('button', { name: 'Restore' }))
    expect(await screen.findByText('Document restored.')).toBeInTheDocument()
    expect(fake.state.documents.get(id)?.archivedAt).toBeNull()
    expect(screen.queryByRole('button', { name: 'Delete document' })).not.toBeInTheDocument()
  })

  it('guide documents are archived, not deleted', async () => {
    seedGuide('form-1')
    await open('gksu-2027--form-1')
    expect(screen.getByRole('heading', { name: 'Archive' })).toBeInTheDocument()
    expect(screen.getByText(/Documents from the Document Guide stay in your list/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete document' })).not.toBeInTheDocument()
    expect(within(form()).queryByRole('textbox', { name: 'Name' })).not.toBeInTheDocument()
  })
})

describe('Document page: own documents', () => {
  it('renames an own document', async () => {
    seedOwn()
    await open(OWN_ID)
    const user = userEvent.setup()
    const name = within(form()).getByRole('textbox', { name: 'Name' })
    await user.clear(name)
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(within(form()).getByText('Give the document a name.')).toBeInTheDocument()
    await user.type(name, 'Bank letter')
    await user.click(within(form()).getByRole('button', { name: 'Save' }))
    expect(await within(form()).findByText('Saved.')).toBeInTheDocument()
    expect(fake.state.documents.get(OWN_ID)?.name).toBe('Bank letter')
    expect(screen.getByRole('heading', { level: 2, name: 'Bank letter' })).toBeInTheDocument()
  })

  it('deletes after asking, then goes back to My documents', async () => {
    seedOwn()
    await open(OWN_ID)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Delete document' }))
    expect(screen.getByText('Delete “Bank statement”? This can’t be undone.')).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Delete document' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Delete document' }))
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'My documents' })).toBeInTheDocument()
    expect(screen.getByText('“Bank statement” deleted.')).toBeInTheDocument()
    expect(fake.state.documents.has(OWN_ID)).toBe(false)
  })

  it('says why it couldn’t delete, and keeps the document', async () => {
    seedOwn()
    const { repo } = await open(OWN_ID)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Delete document' }))
    vi.mocked(repo.deleteCustomDocument).mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'permission-denied' }))
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t save this change. Sign out, sign in again, and try once more.')
    expect(screen.getByRole('heading', { level: 2, name: 'Bank statement' })).toBeInTheDocument()
  })

  it('archives and restores', async () => {
    seedOwn({ expiryDate: `${YEAR + 3}-01-31` })
    await open(OWN_ID)
    const user = userEvent.setup()
    expect(screen.getByRole('heading', { level: 2, name: 'Bank statement' }).closest('section')).toHaveTextContent(`Expires 31 January ${YEAR + 3}`)
    await user.click(screen.getByRole('button', { name: 'Archive' }))
    expect(await screen.findByText('Document archived.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Restore' }))
    expect(await screen.findByText('Document restored.')).toBeInTheDocument()
    expect(fake.state.documents.get(OWN_ID)).toMatchObject({ archivedAt: null, version: 3 })
  })
})
