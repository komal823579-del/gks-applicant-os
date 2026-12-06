import { useEffect, useRef } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { DISCLAIMER, LAST_VERIFIED, STALE_AFTER_DAYS } from '../content/meta'
import { formatDay, isStale } from '../../domain/dates'
import { useNow, useOnline } from '../../pwa/usePwa'
import { Icon, type IconName } from './Icon'
import { cx } from './cx'

const NAV: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/journey', label: 'Journey', icon: 'route' },
  { to: '/eligibility', label: 'Eligibility', icon: 'checkCircle' },
  { to: '/documents', label: 'Documents', icon: 'doc' },
  { to: '/more', label: 'More', icon: 'more' },
]

/** Pages reached from "More" keep the More tab highlighted. */
const MORE_PATHS = ['/more', '/timeline', '/programs', '/benefits', '/faq', '/glossary', '/sources', '/settings', '/about']

function UpdateToast() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW()

  // The "ready offline" note is informational: hide it on its own after a few seconds.
  useEffect(() => {
    if (!offlineReady || needRefresh) return
    const id = window.setTimeout(() => setOfflineReady(false), 6000)
    return () => window.clearTimeout(id)
  }, [offlineReady, needRefresh, setOfflineReady])

  if (!needRefresh && !offlineReady) return null
  return (
    <div className="fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 md:bottom-6" role="status" aria-live="polite">
      <div className="flex w-full max-w-md items-center gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">
        <span className="flex-1">
          {needRefresh ? 'Updated content is available.' : 'Ready to work offline.'}
        </span>
        {needRefresh && (
          <button
            type="button"
            onClick={() => updateServiceWorker(true)}
            className="min-h-10 rounded-lg bg-white px-3 font-semibold text-slate-900"
          >
            Reload
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setNeedRefresh(false)
            setOfflineReady(false)
          }}
          className="grid min-h-10 min-w-10 place-items-center rounded-lg hover:bg-white/10"
          aria-label="Dismiss"
        >
          <Icon name="x" className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

export function Layout() {
  const location = useLocation()
  const online = useOnline()
  const now = useNow()
  const mainRef = useRef<HTMLElement>(null)
  const stale = isStale(LAST_VERIFIED, now, STALE_AFTER_DAYS)

  // Scroll to top (or to a #hash target) and move focus on navigation, for screen readers and keyboard users.
  useEffect(() => {
    if (location.hash) {
      const el = document.getElementById(decodeURIComponent(location.hash.slice(1)))
      if (el) {
        el.scrollIntoView({ block: 'start' })
        return
      }
    }
    window.scrollTo(0, 0)
    mainRef.current?.focus({ preventScroll: true })
  }, [location.pathname, location.hash])

  const isActive = (to: string, end?: boolean) => {
    if (to === '/more') return MORE_PATHS.some((p) => location.pathname.startsWith(p))
    return end ? location.pathname === to : location.pathname.startsWith(to)
  }

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="pt-safe sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
          <Link to="/" className="flex items-center gap-2 font-bold text-slate-900">
            <img src="/favicon.svg" alt="" className="h-8 w-8" width={32} height={32} />
            <span>GKS Applicant OS</span>
          </Link>
          <nav aria-label="Main" className="ml-auto hidden md:block">
            <ul className="flex gap-1">
              {NAV.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    aria-current={isActive(item.to, item.end) ? 'page' : undefined}
                    className={cx(
                      'flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium',
                      isActive(item.to, item.end) ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100',
                    )}
                  >
                    <Icon name={item.icon} className="h-4 w-4" />
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        {!online && (
          <div className="flex items-center justify-center gap-2 bg-slate-800 px-4 py-1.5 text-xs text-white" role="status">
            <Icon name="wifiOff" className="h-3.5 w-3.5" />
            You’re offline. Everything in the app still works; official links need a connection.
          </div>
        )}
      </header>

      {stale && (
        <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-950" role="note">
          This content was last verified on {formatDay(LAST_VERIFIED, 'en-GB')}. Check the official Study in Korea notice board for newer guidelines.
        </div>
      )}

      <main id="main" ref={mainRef} tabIndex={-1} className="mx-auto max-w-3xl px-4 pb-28 pt-5 outline-none md:pb-12">
        <Outlet />
        <footer className="mt-10 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500">
          <p>{DISCLAIMER}</p>
          <p className="mt-1">
            Content verified on {formatDay(LAST_VERIFIED, 'en-GB')} ·{' '}
            <Link to="/sources" className="underline underline-offset-2">
              Sources
            </Link>{' '}
            ·{' '}
            <Link to="/about" className="underline underline-offset-2">
              About
            </Link>
          </p>
        </footer>
      </main>

      <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white md:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {NAV.map((item) => {
            const active = isActive(item.to, item.end)
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={cx(
                    'flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium',
                    active ? 'text-brand-700' : 'text-slate-500',
                  )}
                >
                  <span className={cx('grid h-7 w-12 place-items-center rounded-full', active && 'bg-brand-50')}>
                    <Icon name={item.icon} className="h-5 w-5" />
                  </span>
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <UpdateToast />
    </div>
  )
}
