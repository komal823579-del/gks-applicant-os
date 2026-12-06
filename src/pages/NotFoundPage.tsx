import { Link } from 'react-router'
import { Card, PageHeader } from '../components/ui'

export function NotFoundPage() {
  return (
    <div>
      <PageHeader title="Page not found" />
      <Card>
        <p className="text-slate-700">There is no page at this address. It may have moved, or the link may be mistyped.</p>
        <div className="mt-3 flex flex-wrap gap-x-6">
          <Link to="/" className="inline-flex min-h-11 items-center font-semibold text-brand-700 hover:underline">
            Go to Home
          </Link>
          <Link to="/start" className="inline-flex min-h-11 items-center font-semibold text-brand-700 hover:underline">
            Start here
          </Link>
        </div>
      </Card>
    </div>
  )
}
