import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon } from '../components/Icon'
import { CheckedOn, Sources } from '../components/trust'
import { Badge, Callout, PageHeader } from '../components/ui'
import {
  DIFFERENCE_GROUPS,
  DIFFERENCE_KIND_LABELS,
  DIFFERENCES_CHECKED,
  LANGUAGE_DIFFERENCES,
  type LanguageDifference,
} from '../content/language-differences'

function Version({ lang, label, children, where }: { lang: 'ko' | 'en'; label: string; children: ReactNode; where: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200 ring-inset">
      <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase">
        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 ring-1 ring-slate-200 ring-inset">{lang.toUpperCase()}</span>
        {label}
      </p>
      <div className="mt-1.5 text-sm leading-relaxed text-slate-800">{children}</div>
      <p className="mt-1.5 text-xs text-slate-500">{where}</p>
    </div>
  )
}

function DifferenceCard({ d }: { d: LanguageDifference }) {
  return (
    <details id={d.id} className="group/card scroll-mt-20 rounded-2xl border border-amber-200 bg-white shadow-sm open:shadow-md">
      <summary className="flex min-h-14 cursor-pointer list-none items-start gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-800" aria-hidden="true">
          <Icon name="flag" className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-slate-900">{d.topic}</span>
          <span className="mt-1 flex flex-wrap gap-1">
            <Badge tone="warn">{DIFFERENCE_KIND_LABELS[d.kind]}</Badge>
            {d.ref && <Badge>Flag {d.ref}</Badge>}
          </span>
        </span>
        <Icon name="chevronDown" className="mt-1 h-5 w-5 shrink-0 text-slate-400 transition group-open/card:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-amber-100 px-4 pt-3 pb-4">
        <div className="rounded-xl bg-brand-50 p-3 ring-1 ring-brand-200 ring-inset">
          <p className="text-xs font-semibold tracking-wide text-brand-800 uppercase">What this app says</p>
          <p className="mt-1 text-sm leading-relaxed text-slate-900">{d.app}</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {d.korean ? (
            <Version lang="ko" label="Korean original (prevails)" where={d.korean.where}>
              <p lang="ko">{d.korean.text}</p>
              <p className="mt-1.5 text-slate-600">
                <span className="font-medium">Our translation:</span> {d.korean.meaning}
              </p>
            </Version>
          ) : (
            <Version lang="ko" label="Korean original" where="Korean guideline">
              <p className="text-slate-600">Not in the Korean version.</p>
            </Version>
          )}
          {d.english && (
            <Version lang="en" label="NIIED’s English" where={d.english.where}>
              <p>{d.english.text}</p>
            </Version>
          )}
        </div>
        {d.also && <p className="text-sm leading-relaxed text-slate-600">{d.also}</p>}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="text-slate-500">Shown on:</span>
          {d.usedIn.map((l) => (
            <Link key={l.to} to={l.to} className="inline-flex min-h-8 items-center font-medium text-brand-700 underline-offset-2 hover:underline">
              {l.label}
            </Link>
          ))}
        </div>
        <Sources ids={d.sourceIds} />
      </div>
    </details>
  )
}

export function DifferencesPage() {
  const counts = {
    different: LANGUAGE_DIFFERENCES.filter((d) => d.kind === 'different').length,
    oneVersion: LANGUAGE_DIFFERENCES.filter((d) => d.kind !== 'different').length,
  }
  return (
    <div className="space-y-5">
      <PageHeader
        title="Korean vs English"
        intro="NIIED writes its guideline in Korean and translates it into English. Where the two differ, the other pages state the Korean original. Both versions are kept here."
        meta={<CheckedOn date={DIFFERENCES_CHECKED} />}
      />

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-200 ring-inset">
          <p className="text-2xl font-bold text-amber-900">{counts.different}</p>
          <p className="text-xs font-medium text-amber-900">say something different</p>
        </div>
        <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200 ring-inset">
          <p className="text-2xl font-bold text-slate-800">{counts.oneVersion}</p>
          <p className="text-xs font-medium text-slate-700">are in one version only</p>
        </div>
      </div>

      <Callout tone="brand" icon="info" title="Why these are kept apart">
        <p>So each page gives you one clear rule. The Korean text is the original and prevails. If a difference matters for your application, ask your embassy or university.</p>
      </Callout>

      {DIFFERENCE_GROUPS.map((g) => {
        const items = LANGUAGE_DIFFERENCES.filter((d) => d.group === g.id)
        if (!items.length) return null
        return (
          <section key={g.id} aria-labelledby={`group-${g.id}`} className="space-y-2">
            <h2 id={`group-${g.id}`} className="scroll-mt-20 text-lg font-semibold text-slate-900">
              {g.title}
            </h2>
            {items.map((d) => (
              <DifferenceCard key={d.id} d={d} />
            ))}
          </section>
        )
      })}

      <p className="text-sm text-slate-600">
        Our translations of the Korean are waiting for a check by a Korean speaker. Flag numbers (C1, C2…) match the app’s research records on
        GitHub.
      </p>
    </div>
  )
}
