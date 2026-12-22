import { Link, useLocation } from 'react-router'
import { cx } from '../components/cx'
import { Icon } from '../components/Icon'
import { useSignedInHint } from './signedInHint'

/**
 * The account entry in the top bar (PRD §20.1; docs/phase-2/stage-2-plan.md §3): "Sign in" on a device where nobody
 * is signed in, "My workspace" where someone is. It loads no Firebase code: it reads the marker in signedInHint.ts.
 */
export function AccountButton() {
  const signedIn = useSignedInHint()
  const { pathname } = useLocation()
  const to = signedIn ? '/workspace' : '/account'
  const current = pathname === to || pathname.startsWith(`${to}/`)
  return (
    <Link
      to={to}
      aria-current={current ? 'page' : undefined}
      className={cx(
        'ml-auto flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold md:ml-0',
        current ? 'bg-brand-50 text-brand-800' : 'text-brand-700 ring-1 ring-inset ring-brand-200 hover:bg-brand-50',
      )}
    >
      <Icon name="user" className="h-4 w-4" />
      {/* On the narrowest phones only the icon shows; the name stays for screen readers. */}
      <span className="max-[379px]:sr-only">{signedIn ? 'My workspace' : 'Sign in'}</span>
    </Link>
  )
}
