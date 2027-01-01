import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOT_VERIFIED_MESSAGE } from '../content/config'
import { GKSU_2027_RULES } from '../content/eligibility-rules'
import { SOURCE_LIST } from '../content/sources'
import { createMemoryStore, type KeyValueStore } from '../storage/kv'
import { STORAGE_KEY } from '../storage/schema'
import { AppStore, getStore, setStore } from '../storage/store'
import { NAV_SECTIONS, VISIBLE_SECTIONS } from './nav'
import { routes } from './routes'

let kv: KeyValueStore

beforeEach(() => {
  // Only Date is faked, so timers and user events run normally.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-06T12:00:00+09:00'))
  kv = createMemoryStore()
  setStore(new AppStore(kv))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** Picks a date of birth (YYYY-MM-DD) in the Eligibility Guide's Day, Month and Year lists. */
async function pickBirthDate(user: ReturnType<typeof userEvent.setup>, ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number)
  const date = screen.getByRole('group', { name: 'Your date of birth' })
  await user.selectOptions(within(date).getByRole('combobox', { name: 'Year' }), String(y))
  await user.selectOptions(within(date).getByRole('combobox', { name: 'Month' }), String(m))
  await user.selectOptions(within(date).getByRole('combobox', { name: 'Day' }), String(d))
}

/** Renders the app at `path` and waits until the page (loaded on demand) is shown. */
async function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const view = render(<RouterProvider router={router} />)
  // Pages load on demand; the first import of a page in a test run can take a moment.
  await waitFor(() => expect(router.state.initialized).toBe(true), { timeout: 15_000 })
  await screen.findByRole('heading', { level: 1 }, { timeout: 15_000 })
  return { router, ...view }
}

/** Journeys through several pages, each loaded on demand: slower than one page, above all when the whole suite runs at once. */
const JOURNEY_TIMEOUT = 60_000

const h1 = () => screen.getByRole('heading', { level: 1 })
/** Waits for navigation to a page with this main heading. */
const findPage = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name }, { timeout: 15_000 })

describe('Home (PRD §6.1)', () => {
  it('explains the product, the current year, trust and the journey', async () => {
    await renderAt('/')
    expect(h1()).toHaveTextContent('Your Global Korea Scholarship journey')
    expect(screen.getByRole('heading', { name: 'Where GKS stands now' })).toBeInTheDocument()
    expect(screen.getAllByText('2027 GKS-U').length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Official information first' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'The journey' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Start here/ }).length).toBeGreaterThan(0)
  })

  it('shows the next official dates, not past ones', async () => {
    await renderAt('/')
    const status = screen.getByRole('heading', { name: 'Where GKS stands now' }).closest('section')!
    expect(within(status).getByText('3rd round: universities evaluate Embassy Track candidates')).toBeInTheDocument()
    expect(within(status).queryByText('Embassy Track online application')).not.toBeInTheDocument()
  })
})

describe('Flow A: complete beginner (PRD §7)', () => {
  it('goes Home → Start Here → GKS 101 → Eligibility → Tracks → Timeline → Roadmap', async () => {
    const user = userEvent.setup()
    await renderAt('/')
    await user.click(screen.getAllByRole('link', { name: /Start here/ })[0])
    await findPage('Start here')

    await user.click(screen.getByRole('radio', { name: /Just exploring GKS/ }))
    expect(getStore().getSnapshot().profile.stage).toBe('exploring')
    expect(screen.getByRole('heading', { name: 'What to do next' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Where to verify' })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'GKS 101' }))
    await findPage('GKS 101')
    await user.click(screen.getByRole('link', { name: /Check your eligibility/ }))
    await findPage('Eligibility Guide')
    await user.click(screen.getByRole('link', { name: /Compare the Embassy and University Tracks/ }))
    await findPage('Embassy Track vs University Track')
    await user.click(screen.getByRole('link', { name: /See the timeline/ }))
    await findPage('GKS Timeline')
    await user.click(screen.getByRole('link', { name: /Plan your preparation/ }))
    await findPage('Roadmap')
    // Start Here said "just exploring", so the first stage is next.
    expect(screen.getByText('Stage 1: Understand GKS')).toBeInTheDocument()
   }, JOURNEY_TIMEOUT)

  it('remembers the stage on Home', async () => {
    getStore().update((d) => ({ ...d, profile: { ...d.profile, stage: 'waiting' } }))
    await renderAt('/')
    expect(screen.getByRole('heading', { name: 'Waiting for results' })).toBeInTheDocument()
  })
})

describe('Flow B: applicant preparing documents (PRD §7)', () => {
  it('goes Home → stage → Master Checklist → Document Guide → source → marks the status', async () => {
    const user = userEvent.setup()
    await renderAt('/')
    await user.click(screen.getAllByRole('link', { name: /Start here/ })[0])
    await findPage('Start here')
    await user.click(screen.getByRole('radio', { name: /Organizing documents/ }))
    expect(getStore().getSnapshot().profile.stage).toBe('documents')

    await user.click(screen.getByRole('link', { name: 'Checklist: documents' }))
    await findPage('Master Checklist')
    expect(screen.getByText(/Showing the \d+ items for/)).toBeInTheDocument()
    const item = document.getElementById('item-acad-hs-certificate')!
    await user.click(within(item).getByRole('radio', { name: 'Started' }))
    expect(getStore().getSnapshot().checklist['acad-hs-certificate']).toBe('in-progress')

    await user.click(within(item).getByRole('link', { name: /Document Guide: High-school graduation certificate/ }))
    await findPage('High-school graduation certificate (No. 9)')
    expect(screen.getByRole('heading', { name: 'How to prepare it' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'India: getting an apostille' })).toBeInTheDocument()
    expect(screen.getAllByText(NOT_VERIFIED_MESSAGE).length).toBeGreaterThan(0)

    const source = screen.getAllByText(/^Source:/)[0].closest('details')!
    await user.click(within(source).getByText(/^Source:/))
    expect(within(source).getAllByRole('link', { name: /Open official page/ }).length).toBeGreaterThan(0)

    await user.click(screen.getByRole('radio', { name: 'Done' }))
    expect(getStore().getSnapshot().documents['hs-graduation']).toBe('done')
   }, JOURNEY_TIMEOUT)
})

describe('Roadmap (PRD §6.6)', () => {
  it('starts at the user’s stage and moves on when a stage is marked done', async () => {
    const user = userEvent.setup()
    getStore().update((d) => ({ ...d, profile: { ...d.profile, stage: 'documents' } }))
    await renderAt('/roadmap')
    expect(screen.getByRole('link', { name: 'Go to stage 4' })).toBeInTheDocument()
    const stage = document.getElementById('documents')!
    await user.click(within(stage).getByRole('button', { name: 'Mark this stage as done' }))
    expect(getStore().getSnapshot().roadmap).toEqual({ documents: true })
    expect(screen.getByRole('link', { name: 'Go to stage 5' })).toBeInTheDocument()
    expect(screen.getByText('1 of 10 stages marked done.', { exact: false })).toBeInTheDocument()
  })
})

describe('Master Checklist (PRD §6.7)', () => {
  it('sets aside items for the other track and counts only Required items that apply', async () => {
    const user = userEvent.setup()
    await renderAt('/checklist')
    const progress = () => screen.getByRole('heading', { name: 'Your progress' }).closest('section')!
    const before = within(progress()).getByText(/^0 of \d+$/).textContent
    expect(document.querySelector('#submission #item-sub-embassy-online')).not.toBeNull()

    await user.click(within(screen.getByRole('group', { name: 'Track' })).getByRole('button', { name: 'University' }))
    expect(getStore().getSnapshot().profile.track).toBe('university')
    const setAside = screen.getAllByText(/^Not applicable to your choices/).map((el) => el.closest('details')!)
    expect(setAside.some((d) => d.querySelector('#item-sub-embassy-online'))).toBe(true)
    expect(within(progress()).getByText(/^0 of \d+$/).textContent).not.toBe(before)
    expect(screen.getByText(/How this is counted/)).toBeInTheDocument()
  })

  it('shows the notice for unverified items', async () => {
    getStore().update((d) => ({ ...d, profile: { ...d.profile, country: 'IN' } }))
    await renderAt('/checklist')
    const item = document.getElementById('item-sub-india-originals')!
    expect(within(item).getByText('Needs verification')).toBeInTheDocument()
    expect(within(item).getByText(NOT_VERIFIED_MESSAGE)).toBeInTheDocument()
  })
})

describe('Document Guide (PRD §6.8)', () => {
  it('finds documents by search and keeps India’s procedure labelled', async () => {
    const user = userEvent.setup()
    await renderAt('/documents')
    expect(screen.getByRole('heading', { name: 'India only' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Search documents'), 'transcript')
    expect(screen.getByRole('heading', { name: /documents match “transcript”/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /High-school transcript \(No\. 10\)/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Personal Statement \(Form 2\)/ })).not.toBeInTheDocument()
  })

  it('shows a helpful page for an unknown document', async () => {
    await renderAt('/documents/no-such-document')
    expect(h1()).toHaveTextContent('Document not found')
    expect(screen.getByRole('link', { name: 'Open the Document Guide' })).toBeInTheDocument()
  })
})

describe('Flow C: applicant researching universities (PRD §7, §6.10, §6.11)', () => {
  it('goes Home → University Explorer → filter → profile → department → official source', async () => {
    const user = userEvent.setup()
    await renderAt('/')
    await user.click(screen.getAllByRole('link', { name: /University Explorer/ })[0])
    await findPage('University Explorer')
    expect(screen.getByRole('status')).toHaveTextContent('All 80 institutions')

    await user.selectOptions(screen.getByLabelText('Programme'), 'uic')
    expect(screen.getByText('13 of 80 institutions')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Find a university'), 'ajou')
    await user.click(screen.getByRole('link', { name: /Ajou University/ }))
    await findPage('Ajou University')

    // GKS office contacts: Appendix C (Embassy Track), the University Track plan and the two overviews.
    const contacts = screen.getByRole('heading', { name: 'GKS office contacts' }).closest('section')!
    const ajouMail = within(contacts).getAllByRole('link', { name: 'admission@ajou.ac.kr' })
    expect(ajouMail.length).toBe(3)
    for (const link of ajouMail) expect(link).toHaveAttribute('href', 'mailto:admission@ajou.ac.kr')
    expect(within(contacts).getAllByRole('link', { name: 'podo1125@ajou.ac.kr' }).length).toBe(2)
    expect(within(contacts).getAllByRole('link', { name: /^\+82-31-219-/ }).length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'UIC places' })).toBeInTheDocument()

    // Departments load on demand; each opens to its details and official web address.
    const departments = screen.getByRole('heading', { name: 'Departments' }).closest('section')!
    const ai = await within(departments).findByText('School of AI and Computer Engineering', undefined, { timeout: 15_000 })
    await user.click(ai)
    const item = ai.closest('details')!
    expect(item).toHaveAttribute('id', 'dept-ajou-u1-3')
    expect(within(item).getByText('TOPIK 3 or above')).toBeInTheDocument()
    expect(within(item).getByRole('link', { name: /software\.ajou\.ac\.kr/ })).toHaveAttribute('href', 'https://software.ajou.ac.kr/e_main.php')
    expect(within(item).getByRole('link', { name: '+82-31-219-2170' })).toHaveAttribute('href', 'tel:+82312192170')
  }, JOURNEY_TIMEOUT)

  it('opens a department named in the address', async () => {
    await renderAt('/universities/ajou#dept-ajou-u1-3')
    await waitFor(() => expect(document.getElementById('dept-ajou-u1-3')).toHaveAttribute('open'), { timeout: 15_000 })
  })

  it('shows the overview contacts, and flags what could not be checked', async () => {
    await renderAt('/universities/mokwon')
    expect(screen.getByText('In the university’s own overview')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'clem90@mokwon.ac.kr' }).length).toBe(2)
    expect(screen.getByText('Not accessible from outside Korea:')).toBeInTheDocument()
    expect(screen.getByText(/892 may be a misprint/)).toBeInTheDocument()
  })

  it('points to the guideline’s contacts where an overview has no contact section', async () => {
    await renderAt('/universities/kangwon')
    expect(screen.getByText(/Kangwon’s overview has no contact section/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'enter@kangwon.ac.kr' })).toBeInTheDocument()
  })

  it('shows a helpful page for an unknown university', async () => {
    await renderAt('/universities/no-such-university')
    expect(h1()).toHaveTextContent('University not found')
    expect(screen.getByRole('link', { name: 'Open the University Explorer' })).toBeInTheDocument()
  })

  it('finds departments by name, says so when none is listed, and keeps filters in the address', async () => {
    const user = userEvent.setup()
    const { router } = await renderAt('/departments?topik=3')
    await screen.findByText(/of 3,089 departments/, undefined, { timeout: 15_000 })
    expect(screen.getByLabelText('TOPIK requirement')).toHaveValue('3')
    await user.type(screen.getByLabelText('Department or major'), 'nursing')
    await waitFor(() => expect(router.state.location.search).toContain('q=nursing'))
    expect(screen.getAllByText('Nursing').length).toBeGreaterThan(0)
    await user.clear(screen.getByLabelText('Department or major'))
    await user.type(screen.getByLabelText('Department or major'), 'zzqx')
    expect(await screen.findByText('No listed department matches')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear search and filters' }))
    expect(await screen.findByText('All 3,089 departments')).toBeInTheDocument()
  }, JOURNEY_TIMEOUT)

  it('links each university GKS office on the Contacts page to its profile', async () => {
    await renderAt('/contacts')
    expect(screen.getAllByRole('link', { name: 'University profile, departments and links' }).length).toBeGreaterThan(0)
  })
})

describe('Eligibility Guide (PRD §6.3)', () => {
  async function answerAll(user: ReturnType<typeof userEvent.setup>) {
    const group = (name: string | RegExp) => screen.getByRole('group', { name })
    await user.click(within(group('Which degree do you want to apply for?')).getByLabelText('Bachelor’s degree'))
    await user.click(within(group('Which country are you a citizen of?')).getByLabelText('India'))
    await user.click(within(group(/hold Korean citizenship now/)).getByLabelText('No'))
    await pickBirthDate(user, '2005-06-15')
    await user.click(within(group('Which qualification are you applying with?')).getByLabelText('High-school diploma'))
    await user.click(within(group('Have you finished it?')).getByLabelText('Yes, I have graduated'))
    await user.selectOptions(screen.getByLabelText('Grading scale'), '100')
    await user.type(screen.getByLabelText('Your score (%)'), '86')
    for (const rule of [
      GKSU_2027_RULES.koreanSchooling,
      GKSU_2027_RULES.finalYearInKorea,
      GKSU_2027_RULES.previousScholarship,
      GKSU_2027_RULES.cancelledScholarship,
      GKSU_2027_RULES.recentWithdrawal,
    ]) {
      await user.click(within(group(rule.question)).getByLabelText('No'))
    }
  }

  it('starts with insufficient information', async () => {
    await renderAt('/eligibility')
    expect(screen.getAllByText('Insufficient information').length).toBeGreaterThan(0)
  })

  it('shows one of the four outcomes with the year and sources, and never stores answers', async () => {
    const user = userEvent.setup()
    await renderAt('/eligibility')
    await answerAll(user)
    expect(screen.getByText('Appears to meet the published criteria')).toBeInTheDocument()
    expect(screen.getByText(/Compared with: 2027 GKS-U rules · 9 of 9 checks answered/)).toBeInTheDocument()
    const checks = screen.getByRole('heading', { name: 'Check by check' }).closest('section')!
    expect(within(checks).getAllByText(/^Source:/).length).toBe(9)
    expect(within(checks).getAllByText('2027 GKS-U').length).toBe(9)

    const saved = `${kv.get(STORAGE_KEY) ?? ''}${JSON.stringify({ ...window.localStorage })}`
    expect(saved).not.toContain('2005-06-15')
    expect(saved).not.toContain('86')
  })

  it('flags an answer that does not meet a published rule', async () => {
    const user = userEvent.setup()
    await renderAt('/eligibility')
    await answerAll(user)
    await pickBirthDate(user, '2002-02-28')
    expect(screen.getByText('Appears not to meet a published criterion')).toBeInTheDocument()
  })

  it('never confirms eligibility for a year without a guideline', async () => {
    const user = userEvent.setup()
    await renderAt('/eligibility')
    await user.click(screen.getByLabelText(/2028 GKS-U/))
    expect(screen.getAllByText(NOT_VERIFIED_MESSAGE).length).toBeGreaterThan(0)
    await answerAll(user)
    expect(screen.getByText('Potentially eligible; additional verification required')).toBeInTheDocument()
    expect(screen.queryByText('Appears to meet the published criteria')).not.toBeInTheDocument()
  })

  it('uses last year’s graduate rules only as a labelled reference', async () => {
    const user = userEvent.setup()
    await renderAt('/eligibility')
    await user.click(screen.getByLabelText(/Graduate \(GKS-G\)/))
    expect(screen.getByText('The 2027 GKS-G guideline is not published')).toBeInTheDocument()
    expect(screen.getByText(/Compared with: 2026 GKS-G \(latest published\) rules/)).toBeInTheDocument()
  })
})

describe('Track comparison (PRD §6.4)', () => {
  it('shows both tracks side by side and can focus on one', async () => {
    const user = userEvent.setup()
    await renderAt('/tracks')
    expect(screen.getAllByText('Embassy Track').length).toBeGreaterThan(0)
    expect(screen.getAllByText('University Track').length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Questions to help you decide' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Embassy' }))
    const compare = screen.getByRole('heading', { name: 'Side by side' }).closest('section')!
    expect(within(compare).queryByText('University Track')).not.toBeInTheDocument()
  })
})

describe('Timeline (PRD §6.5)', () => {
  it('keeps past dates as history and shows what is next', async () => {
    await renderAt('/timeline')
    expect(screen.getByText(/Steps already completed \(\d+\) · history/)).toBeInTheDocument()
    expect(screen.getByText('Today: 6 December 2026')).toBeInTheDocument()
    expect(screen.getAllByText('Past · history').length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'India' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'University Track universities' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Earlier years (history)' })).toBeInTheDocument()
    expect(screen.getByText(/guideline was posted between 5 and 11 September/)).toBeInTheDocument()
  })

  it('says the 2027 graduate guideline is not published', async () => {
    const user = userEvent.setup()
    await renderAt('/timeline')
    await user.click(screen.getByRole('button', { name: 'Graduate (GKS-G)' }))
    expect(screen.getByText('2027 GKS-G guideline not published')).toBeInTheDocument()
    expect(screen.getAllByText(NOT_VERIFIED_MESSAGE).length).toBeGreaterThan(0)
  })
})

describe('Source library (PRD §6.16)', () => {
  it('lists every source once, with an anchor for links from the rest of the app', async () => {
    await renderAt('/sources')
    for (const s of SOURCE_LIST) expect(document.querySelectorAll(`#${s.id}`).length, s.id).toBe(1)
    expect(screen.getByRole('heading', { name: 'Departments' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Applicant experiences' })).toBeInTheDocument()
  })
})

describe('Your data and privacy (PRD §12)', () => {
  it('shows what is saved and deletes it', async () => {
    const user = userEvent.setup()
    getStore().update((d) => ({ ...d, profile: { ...d.profile, stage: 'documents', country: 'IN' } }))
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await renderAt('/settings')
    expect(screen.getByText('Organizing documents')).toBeInTheDocument()
    expect(screen.getByText(/never saved/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Delete all saved data/ }))
    expect(screen.getAllByText('Not chosen').length).toBe(4)
    expect(kv.get(STORAGE_KEY)).toBeNull()
  })
})

describe('routes', () => {
  it('every page in the navigation opens with a heading', async () => {
    for (const section of VISIBLE_SECTIONS) {
      for (const to of [section.to, ...section.pages.map((p) => p.to)]) {
        const { unmount } = await renderAt(to)
        expect(screen.getByRole('heading', { level: 1 }), to).toBeInTheDocument()
        expect(screen.queryByText('Page not found'), to).not.toBeInTheDocument()
        unmount()
      }
    }
   }, JOURNEY_TIMEOUT)

  it('hides sections that have no pages yet', async () => {
    const hidden = NAV_SECTIONS.filter((s) => s.id !== 'home' && s.pages.length === 0).map((s) => s.label)
    await renderAt('/')
    const nav = screen.getAllByRole('navigation', { name: 'Main' })[0]
    for (const label of hidden) expect(within(nav).queryByText(label)).not.toBeInTheDocument()
  })

  it.each([
    ['/programs', 'Embassy Track vs University Track'],
    ['/benefits', 'GKS 101'],
    ['/faq', 'GKS 101'],
    ['/glossary', 'GKS 101'],
    ['/journey', 'Start here'],
    ['/journey/understand', 'Start here'],
  ])('redirects the old address %s', async (from, title) => {
    await renderAt(from)
    expect(h1()).toHaveTextContent(title)
  })

  it('shows a helpful page for unknown addresses', async () => {
    await renderAt('/no-such-page')
    expect(h1()).toHaveTextContent('Page not found')
    expect(screen.getByRole('link', { name: 'Go to Home' })).toBeInTheDocument()
  })
})
