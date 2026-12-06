import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { APP_NAME } from '../content/config'

/** Shown when a page fails to load or render. Uses plain markup, so it works even if the layout itself failed. */
export function ErrorPage() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404
  return (
    <main className="mx-auto max-w-xl px-4 py-12">
      <p className="text-sm font-semibold text-brand-700">{APP_NAME}</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">{notFound ? 'Page not found' : 'Something went wrong'}</h1>
      <p className="mt-3 leading-relaxed text-slate-700">
        {notFound
          ? 'There is no page at this address.'
          : 'This page could not be shown. Reloading usually helps. Your saved choices are kept on this device.'}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex min-h-11 items-center rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
        >
          Reload
        </button>
        <Link to="/" className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold text-brand-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-50">
          Go to Home
        </Link>
      </div>
    </main>
  )
}
