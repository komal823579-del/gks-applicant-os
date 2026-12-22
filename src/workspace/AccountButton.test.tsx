import { act, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { AccountButton } from './AccountButton'
import { readSignedInHint, SIGNED_IN_HINT_KEY, writeSignedInHint } from './signedInHint'

function renderAt(path: string) {
  const router = createMemoryRouter([{ path: '*', element: <AccountButton /> }], { initialEntries: [path] })
  render(<RouterProvider router={router} />)
}

beforeEach(() => {
  localStorage.clear()
})

describe('top-bar account button', () => {
  it('says “Sign in” on a device where nobody is signed in', () => {
    renderAt('/')
    const link = screen.getByRole('link', { name: 'Sign in' })
    expect(link).toHaveAttribute('href', '/account')
    expect(link).not.toHaveAttribute('aria-current')
  })

  it('says “My workspace” once the account code marks the device as signed in, and back on sign-out', () => {
    renderAt('/guide')
    act(() => writeSignedInHint(true))
    expect(screen.getByRole('link', { name: 'My workspace' })).toHaveAttribute('href', '/workspace')
    expect(localStorage.getItem(SIGNED_IN_HINT_KEY)).toBe('1')
    act(() => writeSignedInHint(false))
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    expect(localStorage.getItem(SIGNED_IN_HINT_KEY)).toBeNull()
  })

  it('follows another tab signing in', () => {
    renderAt('/')
    act(() => {
      localStorage.setItem(SIGNED_IN_HINT_KEY, '1')
      window.dispatchEvent(new StorageEvent('storage', { key: SIGNED_IN_HINT_KEY, newValue: '1' }))
    })
    expect(screen.getByRole('link', { name: 'My workspace' })).toBeInTheDocument()
  })

  it('marks itself as the current page inside the workspace', () => {
    localStorage.setItem(SIGNED_IN_HINT_KEY, '1')
    renderAt('/workspace/profile')
    expect(screen.getByRole('link', { name: 'My workspace' })).toHaveAttribute('aria-current', 'page')
  })

  it('reads only the value "1" as signed in', () => {
    localStorage.setItem(SIGNED_IN_HINT_KEY, 'yes')
    expect(readSignedInHint()).toBe(false)
  })
})
