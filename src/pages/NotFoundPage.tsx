import { Link } from 'react-router'
import { Card, PageHeader } from '../components/ui'

export function NotFoundPage() {
  return (
    <div>
      <PageHeader title="Page not found" />
      <Card>
        <p className="text-slate-700">This page doesn’t exist.</p>
        <Link to="/" className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand-700 hover:underline">
          Go to Home
        </Link>
      </Card>
    </div>
  )
}
