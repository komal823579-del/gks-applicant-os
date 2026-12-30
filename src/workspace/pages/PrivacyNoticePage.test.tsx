import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { CONTACT_EMAIL } from '../domain/account'
import { PRIVACY_NOTICE_VERSION } from '../domain/profile'
import { FIREBASE_PRIVACY_URL, PrivacyNoticePage } from './PrivacyNoticePage'

function renderNotice() {
  const router = createMemoryRouter([{ path: '/privacy', element: <PrivacyNoticePage /> }], { initialEntries: ['/privacy'] })
  return render(<RouterProvider router={router} />)
}

describe('Privacy notice (draft)', () => {
  it('is marked as a draft, with its version', () => {
    renderNotice()
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy notice' })).toBeInTheDocument()
    expect(screen.getByText('Draft')).toBeInTheDocument()
    expect(screen.getByText(`Version ${PRIVACY_NOTICE_VERSION}`)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Account' })).toHaveAttribute('href', '/account')
  })

  it('has short sections on what is collected, where it goes, who sees it, and how to delete it', () => {
    renderNotice()
    for (const title of [
      'What we collect',
      'What we never ask for',
      'Why',
      'Where it is stored',
      'Who can see it',
      'Emails we send',
      'No analytics or advertising',
      'On this device',
      'Deleting your account',
      'Changes to this notice',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name: title })).toBeInTheDocument()
    }
  })

  it('states what the code does and what Google says, without claims of its own about Google', () => {
    const { baseElement } = renderNotice()
    const text = baseElement.textContent ?? ''
    expect(text).toContain('Mumbai region (asia-south1)')
    expect(text).toContain('Google says Firebase Authentication “processes data exclusively in the United States”')
    expect(text).toContain('The app doesn’t store it, and we can’t see it.')
    expect(text).toContain('Accounts never ask for your date of birth, passport or ID numbers, home address or grades, and you can’t upload documents')
    expect(text).toContain('never files, scans or document numbers')
    expect(text).toContain('Reminders appear only inside the app: there are no reminder emails or phone notifications.')
    expect(text).toContain('Planning your application doesn’t need them, and what the app never holds can’t leak from it.')
    expect(text).toContain('a link to verify your email address, and a password reset link')
    expect(text).toContain('Deleting your account in the app comes in a later update.')
    // Honest about what else exists: console access, the session kept in the browser, Firebase's version report.
    expect(text).toContain('The person who runs this app can technically reach records through Google’s Firebase console')
    expect(text).toContain('Firebase stores your sign-in session, with your email address, in this browser until you sign out.')
    expect(text).toContain('Firebase’s own code notes in this browser which Firebase versions the app uses, and on which days')
    // No legal claims and no laws cited.
    expect(text).not.toMatch(/GDPR|DPDP|comply|compliant|lawful|legal basis|Act\b/i)
    expect(screen.getByRole('link', { name: /Google’s Firebase privacy page/ })).toHaveAttribute('href', FIREBASE_PRIVACY_URL)
  })

  it('gives the contact address and no other email address', () => {
    const { baseElement } = renderNotice()
    const links = screen.getAllByRole('link', { name: CONTACT_EMAIL })
    expect(links.length).toBe(2)
    for (const link of links) expect(link).toHaveAttribute('href', `mailto:${CONTACT_EMAIL}`)
    const addresses = new Set((baseElement.textContent ?? '').match(/[^\s@()]+@[^\s@()]+\.[a-z]+/g))
    expect([...addresses]).toEqual([CONTACT_EMAIL])
  })
})
