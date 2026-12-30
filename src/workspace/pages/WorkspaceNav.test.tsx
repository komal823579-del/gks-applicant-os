import { render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { WorkspaceNav } from './WorkspaceNav'

function renderAt(path: string) {
  const router = createMemoryRouter([{ path: '*', element: <WorkspaceNav /> }], { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return within(screen.getByRole('navigation', { name: 'Workspace' }))
}

const current = (nav: ReturnType<typeof renderAt>) =>
  nav
    .getAllByRole('link')
    .filter((l) => l.getAttribute('aria-current') === 'page')
    .map((l) => l.textContent)

describe('WorkspaceNav', () => {
  it('has the six workspace tabs, in order', () => {
    const nav = renderAt('/workspace')
    expect(nav.getAllByRole('link').map((l) => [l.textContent, l.getAttribute('href')])).toEqual([
      ['Overview', '/workspace'],
      ['Roadmap', '/workspace/roadmap'],
      ['Documents', '/workspace/documents'],
      ['Deadlines', '/workspace/deadlines'],
      ['Universities', '/workspace/universities'],
      ['Profile', '/workspace/profile'],
    ])
  })

  it.each([
    ['/workspace', 'Overview'],
    ['/workspace/', 'Overview'],
    ['/workspace/roadmap', 'Roadmap'],
    ['/workspace/tasks/custom-abcdefghijkl', 'Roadmap'],
    ['/workspace/reminders', 'Overview'],
    ['/workspace/documents', 'Documents'],
    ['/workspace/documents/gksu-2027--form-1', 'Documents'],
    ['/workspace/deadlines', 'Deadlines'],
    ['/workspace/deadlines/official--u27-final-results', 'Deadlines'],
    ['/workspace/universities', 'Universities'],
    ['/workspace/universities?status=shortlisted', 'Universities'],
    ['/workspace/profile', 'Profile'],
  ])('on %s, marks %s as the current tab, and only it', (path, tab) => {
    expect(current(renderAt(path))).toEqual([tab])
  })

  it.each(['/account', '/workspace-other'])('marks no tab on %s', (path) => {
    expect(current(renderAt(path))).toEqual([])
  })
})
