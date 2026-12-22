import { useEffect, useRef } from 'react'
import { Link, Outlet, useLocation, useNavigation } from 'react-router'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { sectionFor, VISIBLE_SECTIONS } from '../app/nav'
import { DISCLAIMER, LAST_VERIFIED, STALE_AFTER_DAYS } from '../content/config'
import { formatDay, isStale } from '../domain/dates'
import { useNow, useOnline } from '../pwa/usePwa'
import { AccountButton } from '../workspace/AccountButton'
import { cx } from './cx'
import { Icon } from './Icon'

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
        <span className="flex-1">{needRefresh ? 'Updated content is available.' : 'Ready to work offline.'}</span>
        {needRefresh && (
          <button type="button" onClick={() => updateServiceWorker(true)} className="min-h-10 rounded-lg bg-white px-3 font-semibold text-slate-900">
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
  const navigation = useNavigation()
  const online = useOnline()
  const now = useNow()
  const mainRef = useRef<HTMLElement>(null)
  const stale = isStale(LAST_VERIFIED, now, STALE_AFTER_DAYS)
  const active = sectionFor(location.pathname)

  // Scroll to top (or to a #hash target) and move focus on navigation, for screen-reader and keyboard users.
  // A #hash target inside a collapsed section opens it. Pages load on demand, so the target is looked for a few times.
  useEffect(() => {
    if (!location.hash) {
      window.scrollTo(0, 0)
      mainRef.current?.focus({ preventScroll: true })
      return
    }
    const id = decodeURIComponent(location.hash.slice(1))
    let tries = 0
    let timer: number | undefined
    const reveal = () => {
      const el = document.getElementById(id)
      if (el) {
        for (let node: HTMLElement | null = el; node; node = node.parentElement) {
          if (node instanceof HTMLDetailsElement) node.open = true
        }
        el.querySelectorAll<HTMLDetailsElement>(':scope > details').forEach((d) => (d.open = true))
        el.scrollIntoView({ block: 'start' })
        return
      }
      if (tries++ < 20) timer = window.setTimeout(reveal, 50)
      else {
        window.scrollTo(0, 0)
        mainRef.current?.focus({ preventScroll: true })
      }
    }
    reveal()
    return () => window.clearTimeout(timer)
  }, [location.pathname, location.hash])

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="pt-safe sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
          <Link to="/" className="flex items-center gap-2 font-bold text-slate-900">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-8 w-8" width={32} height={32} />
            <span>GKS Applicant OS</span>
          </Link>
          <nav aria-label="Main" className="ml-auto hidden md:block">
            <ul className="flex gap-1">
              {VISIBLE_SECTIONS.map((s) => (
                <li key={s.id}>
                  <Link
                    to={s.to}
                    aria-current={active === s.id ? 'page' : undefined}
                    className={cx(
                      'flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium',
                      active === s.id ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100',
                    )}
                  >
                    <Icon name={s.icon} className="h-4 w-4" />
                    {s.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {/* Account features (Phase 2) only: the same build-time test as the account routes in src/app/routes.tsx, written
              out so a build without the Firebase settings drops the button and its file. */}
          {import.meta.env.VITE_FIREBASE_API_KEY?.trim() &&
            import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() &&
            import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() &&
            import.meta.env.VITE_FIREBASE_APP_ID?.trim() && <AccountButton />}
        </div>
        {navigation.state === 'loading' && (
          <div className="h-0.5 bg-brand-600" role="status">
            <span className="sr-only">Loading page…</span>
          </div>
        )}
        {!online && (
          <div className="flex items-center justify-center gap-2 bg-slate-800 px-4 py-1.5 text-xs text-white" role="status">
            <Icon name="wifiOff" className="h-3.5 w-3.5" />
            You’re offline. The app still works; official links need a connection.
          </div>
        )}
      </header>

      {stale && (
        <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-950" role="note">
          This information was last checked on {formatDay(LAST_VERIFIED, 'en-GB')} and may be out of date. Check the official GKS notice board for newer
          announcements.
        </div>
      )}

      <main id="main" ref={mainRef} tabIndex={-1} className="mx-auto max-w-3xl px-4 pb-28 pt-5 outline-none md:pb-12">
        <Outlet />
        <footer className="mt-10 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500">
          <p>{DISCLAIMER}</p>
          <p className="mt-1">
            Information checked on {formatDay(LAST_VERIFIED, 'en-GB')} ·{' '}
            <Link to="/sources" className="underline underline-offset-2">
              Sources
            </Link>{' '}
            ·{' '}
            <Link to="/settings" className="underline underline-offset-2">
              Privacy
            </Link>{' '}
            ·{' '}
            <Link to="/about" className="underline underline-offset-2">
              About
            </Link>
          </p>
        </footer>
      </main>

      <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white md:hidden">
        <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${VISIBLE_SECTIONS.length}, minmax(0, 1fr))` }}>
          {VISIBLE_SECTIONS.map((s) => {
            const isActive = active === s.id
            return (
              <li key={s.id}>
                <Link
                  to={s.to}
                  aria-current={isActive ? 'page' : undefined}
                  className={cx('flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium', isActive ? 'text-brand-700' : 'text-slate-500')}
                >
                  <span className={cx('grid h-7 w-12 place-items-center rounded-full', isActive && 'bg-brand-50')}>
                    <Icon name={s.icon} className="h-5 w-5" />
                  </span>
                  {s.label}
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
