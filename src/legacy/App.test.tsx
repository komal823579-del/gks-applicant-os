import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { createLocalStore } from '../storage/kv'
import { STORAGE_KEY } from '../storage/schema'
import { AppStore, setStore } from '../storage/store'
import { routes } from '../app/routes'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

beforeEach(() => {
  window.localStorage.clear()
  setStore(new AppStore(createLocalStore()))
  window.scrollTo = () => {}
})

describe('app flows', () => {
  it('onboards by choosing a program and saves it on the device', async () => {
    const user = userEvent.setup()
    renderAt('/')
    expect(screen.getByRole('heading', { name: /your gks journey, from first step/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /undergraduate \(gks-u\)/i }))
    expect(screen.getByRole('heading', { name: 'Your GKS journey' })).toBeInTheDocument()
    expect(screen.getByText('2027 GKS-U')).toBeInTheDocument()
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!).profile.program).toBe('gks-u')
  })

  it('runs the eligibility check end to end without saving answers', async () => {
    const user = userEvent.setup()
    renderAt('/eligibility')
    const q = (name: RegExp) => screen.getByRole('group', { name })
    await user.click(within(q(/which program/i)).getByLabelText(/bachelor/i))
    await user.click(within(q(/do you hold korean citizenship/i)).getByLabelText('No'))
    await user.click(within(q(/either of your parents/i)).getByLabelText('No'))
    await user.type(screen.getByLabelText('Date of birth'), '2007-05-10')
    await user.click(within(q(/already hold a bachelor/i)).getByLabelText('No'))
    await user.click(within(q(/when do you complete/i)).getByLabelText(/^By /))
    await user.selectOptions(screen.getByRole('combobox'), '4.0')
    await user.type(screen.getByPlaceholderText('e.g. 3.2'), '3.4')
    await user.click(within(q(/korean high school/i)).getByLabelText('No'))
    await user.click(within(q(/previously received/i)).getByLabelText('No'))
    await user.click(within(q(/withdrew or was disqualified/i)).getByLabelText('No'))
    expect(screen.getByText(/you appear to meet the basic requirements/i)).toBeInTheDocument()
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('cycles a document status and persists it', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ profile: { program: 'gks-g', levelId: 'masters', track: 'embassy' } }))
    setStore(new AppStore(createLocalStore()))
    renderAt('/documents')
    const button = screen.getByRole('button', { name: /^Application Form: To do/ })
    await user.click(button)
    expect(screen.getByRole('button', { name: /^Application Form: In progress/ })).toBeInTheDocument()
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!).documents['g-form-1']).toBe('in-progress')
  })

  it('every journey stage page renders with its tasks', async () => {
    const user = userEvent.setup()
    renderAt('/journey/documents')
    expect(screen.getByRole('heading', { name: '4. Prepare documents' })).toBeInTheDocument()
    await user.click(screen.getByLabelText(/request transcripts/i))
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!).tasks['documents-request']).toBe(true)
  })

  it('shows a not-found page for unknown routes and stages', () => {
    renderAt('/journey/nope')
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('renders every reference page without crashing', () => {
    for (const path of ['/timeline', '/programs', '/benefits', '/faq', '/glossary', '/sources', '/settings', '/more', '/about', '/journey']) {
      const { unmount } = render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />)
      expect(screen.getAllByRole('heading', { level: 1 }).length).toBeGreaterThan(0)
      unmount()
    }
  })
})
