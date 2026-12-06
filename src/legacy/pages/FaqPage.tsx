import { useState } from 'react'
import { SourceChips, VerifyBadge } from '../components/Facts'
import { Icon } from '../components/Icon'
import { Card, PageHeader } from '../components/ui'
import { FAQ, GLOSSARY } from '../content/faq'
import { useAppData } from '../../storage/hooks'

function matches(query: string, ...texts: string[]): boolean {
  const q = query.trim().toLowerCase()
  return q === '' || texts.some((t) => t.toLowerCase().includes(q))
}

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="relative block">
      <span className="sr-only">{label}</span>
      <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        className="min-h-11 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-base"
      />
    </label>
  )
}

export function FaqPage() {
  const { profile } = useAppData()
  const [query, setQuery] = useState('')
  const items = FAQ.filter((f) => (!f.programs || !profile.program || f.programs.includes(profile.program)) && matches(query, f.question, f.answer))

  return (
    <div className="space-y-5">
      <PageHeader title="Frequently asked questions" />
      <SearchBox value={query} onChange={setQuery} label="Search questions" />
      {items.length === 0 && <p className="text-slate-600">No questions match “{query}”.</p>}
      <div className="space-y-3">
        {items.map((f) => (
          <details key={f.id} className="group rounded-2xl border border-slate-200 bg-white shadow-sm">
            <summary className="flex min-h-14 items-center gap-3 px-4 py-3 font-medium text-slate-900">
              <span className="flex-1">{f.question}</span>
              <Icon name="chevronDown" className="h-5 w-5 shrink-0 text-slate-400 transition group-open:rotate-180" />
            </summary>
            <div className="px-4 pb-4">
              <p className="leading-relaxed text-slate-700">{f.answer}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <VerifyBadge verification={f.verification} />
                <SourceChips ids={f.sourceIds} />
              </div>
            </div>
          </details>
        ))}
      </div>
    </div>
  )
}

export function GlossaryPage() {
  const [query, setQuery] = useState('')
  const items = GLOSSARY.filter((g) => matches(query, g.term, g.definition))
  return (
    <div className="space-y-5">
      <PageHeader title="Glossary" intro="The terms you will meet in GKS guidelines and notices." />
      <SearchBox value={query} onChange={setQuery} label="Search terms" />
      <Card>
        <dl className="divide-y divide-slate-100">
          {items.map((g) => (
            <div key={g.term} className="py-3 first:pt-0 last:pb-0">
              <dt className="font-semibold text-slate-900">{g.term}</dt>
              <dd className="mt-0.5 leading-relaxed text-slate-700">
                {g.definition}
                {g.sourceIds && <SourceChips ids={g.sourceIds} className="mt-1" />}
              </dd>
            </div>
          ))}
        </dl>
        {items.length === 0 && <p className="text-slate-600">No terms match “{query}”.</p>}
      </Card>
    </div>
  )
}
