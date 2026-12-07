import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { DepartmentRecord } from '../content/departments'
import { UNIVERSITY_TRACK_PROGRAMME_LABELS, type UniversityTrackPlan } from '../content/gksu-2027/university-track-plans'
import { isMissing, problemText, type LinkCheckData, type LinkProblem } from '../content/linkChecks'
import { FIELD_LABELS, REGION_LABELS, UNCONFIRMED_LINKS, getUniversity, programmeLabels, type UniversityRecord } from '../content/universities'
import { departmentAnchor, departmentProgrammeLabel, formatYears, shortUrl } from '../domain/explorer'
import { parseKoreanPhone } from '../domain/phone'
import { cx } from './cx'
import { Icon } from './Icon'
import { Badge, KeyValue } from './ui'

const linkClass = 'break-all font-medium text-brand-700 underline underline-offset-2'

// ------------------------------------------------------------------ links

/**
 * An official web address with what happened when it was checked. Missing
 * pages (404, no such host) are marked as such; other failures may be local
 * to our network and are described more mildly.
 */
export function WebLink({ url, problem, result, note }: { url: string; problem?: LinkProblem; result?: string; note?: string }) {
  const missing = problem ? isMissing(problem) : false
  return (
    <span className="block">
      <a href={url} target="_blank" rel="noopener noreferrer" className={cx(linkClass, 'inline-flex items-baseline gap-1')}>
        <span>{shortUrl(url)}</span>
        <Icon name="external" className="h-3 w-3 shrink-0 self-center" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
      {problem && <span className={cx('mt-0.5 block text-xs leading-relaxed', missing ? 'text-amber-900' : 'text-slate-500')}>{problemText(problem)}</span>}
      {result && (
        <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
          Did not open in our checks: {result}. {note ?? 'It may still open in your browser.'}
        </span>
      )}
    </span>
  )
}

/** A university's website links from the overview files, with the result of our checks. */
export function UniversityLinks({ u }: { u: UniversityRecord }) {
  return (
    <ul className="space-y-2 text-sm">
      {u.links.map((url) => {
        const check = UNCONFIRMED_LINKS[url]
        return (
          <li key={url}>
            <WebLink url={url} result={check?.result} note={check?.note} />
          </li>
        )
      })}
    </ul>
  )
}

const TEXT_LINK = /([\w.+-]+@[\w-]+(?:\.[\w-]+)+|https?:\/\/[^\s<>"'()]+|www\.[^\s<>"'()]+)/g

/** Published text with its e-mail addresses and web addresses made into links; line breaks kept. */
export function LinkifiedText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(TEXT_LINK)
  return (
    <span className={cx('whitespace-pre-line', className)}>
      {parts.map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>
        const trail = /[.,;:]+$/.exec(part)?.[0] ?? ''
        const core = trail ? part.slice(0, -trail.length) : part
        const href = core.includes('@') && !core.includes('/') ? `mailto:${core}` : core.startsWith('www.') ? `https://${core}` : core
        const external = !href.startsWith('mailto:')
        return (
          <Fragment key={i}>
            <a href={href} className={linkClass} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
              {core}
            </a>
            {trail}
          </Fragment>
        )
      })}
    </span>
  )
}

/** A phone entry as printed in an official file, as tappable international numbers. */
export function PhoneLinks({ printed }: { printed: string }) {
  const entry = parseKoreanPhone(printed)
  if (entry.numbers.length === 0) return <span>{printed}</span>
  return (
    <span className="block">
      <span className="flex flex-wrap gap-x-3 gap-y-1">
        {entry.numbers.map((n, i) => (
          <span key={n.href}>
            <a href={n.href} className={linkClass}>
              {n.display}
            </a>
            {i === 0 && entry.range}
          </span>
        ))}
      </span>
      {!entry.shownAsPrinted && <span className="mt-0.5 block text-xs text-slate-500">Printed as: {printed}</span>}
    </span>
  )
}

function EmailLinks({ emails }: { emails: string[] }) {
  return (
    <span className="flex flex-col gap-1">
      {emails.map((e) => (
        <a key={e} href={`mailto:${e}`} className={linkClass}>
          {e}
        </a>
      ))}
    </span>
  )
}

// ------------------------------------------------------------ programmes

export function ProgrammeBadges({ u }: { u: UniversityRecord }) {
  return (
    <span className="flex flex-wrap gap-1">
      {programmeLabels(u).map((label) => (
        <Badge key={label} tone="brand">
          {label}
        </Badge>
      ))}
    </span>
  )
}

// ----------------------------------------------------------- departments

/** How many departments of the dataset give each web address (shared addresses are general pages). */
export type UrlUse = ReadonlyMap<string, number>

export function DepartmentDetails({ d, checks, urlUse }: { d: DepartmentRecord; checks: LinkCheckData | null; urlUse?: UrlUse }) {
  const rows: { label: string; value: ReactNode }[] = [
    { label: 'Programme', value: departmentProgrammeLabel(d) },
    ...(d.college ? [{ label: 'College', value: d.college }] : []),
    { label: 'Field (as listed)', value: FIELD_LABELS[d.field] ?? d.field },
    { label: 'Degree', value: `${d.degree === 'associate' ? 'Associate degree' : 'Bachelor’s degree'}, ${formatYears(d.years)}` },
    { label: 'Taught in', value: d.medium },
    { label: 'Language requirement', value: d.topik },
    { label: 'Entry', value: d.starts },
    { label: 'Campus', value: `${d.campus.replace(/\s*\/\s*/g, ' / ')} (${REGION_LABELS[d.region] ?? d.region})` },
  ]
  if (d.remarks) rows.push({ label: 'Remarks', value: <LinkifiedText text={d.remarks} /> })
  if (d.phone) rows.push({ label: 'Office phone', value: <PhoneLinks printed={d.phone} /> })
  if (d.email) rows.push({ label: 'Office e-mail', value: <EmailLinks emails={[d.email]} /> })
  if (d.urls?.length)
    rows.push({
      label: d.urls.length > 1 ? 'Web addresses in the file' : 'Web address in the file',
      value: (
        <span className="flex flex-col gap-2">
          {d.urls.map((url) => (
            <span key={url}>
              <WebLink url={url} problem={checks?.problems[url]} />
              {(urlUse?.get(url) ?? 0) >= 5 && (
                <span className="mt-0.5 block text-xs text-slate-500">Listed for {urlUse!.get(url)} departments: probably a general page rather than this department’s own.</span>
              )}
            </span>
          ))}
        </span>
      ),
    })
  if (d.applyUrls?.length)
    rows.push({
      label: 'Where to apply',
      value: (
        <span className="flex flex-col gap-2">
          {d.applyUrls.map((url) => (
            <WebLink key={url} url={url} problem={checks?.problems[url]} />
          ))}
        </span>
      ),
    })
  if (d.secondYearOptions?.length)
    rows.push({
      label: 'From the second year',
      value: (
        <span className="block">
          {d.secondYearNote && <span className="block text-slate-700">{d.secondYearNote} (for reference):</span>}
          <span className="mt-1 block text-slate-900">{d.secondYearOptions.join(' · ')}</span>
        </span>
      ),
    })
  return <KeyValue rows={rows} />
}

/** A department as an expandable entry with an anchor on its university's page. */
export function DepartmentItem({
  d,
  checks,
  urlUse,
  showUniversity = false,
  matchedOptions,
}: {
  d: DepartmentRecord
  checks: LinkCheckData | null
  urlUse?: UrlUse
  showUniversity?: boolean
  matchedOptions?: string[]
}) {
  const u = getUniversity(d.uni)
  const missingLink = d.urls?.some((url) => {
    const p = checks?.problems[url]
    return p !== undefined && isMissing(p)
  })
  return (
    <details id={showUniversity ? undefined : departmentAnchor(d)} className="group scroll-mt-20 rounded-xl bg-white ring-1 ring-slate-200 open:ring-brand-300">
      <summary className="flex min-h-14 cursor-pointer list-none items-start justify-between gap-3 px-3 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-medium text-slate-900">{d.nameEn}</span>
          {d.nameKo && (
            <span className="block text-sm text-slate-500" lang="ko">
              {d.nameKo}
            </span>
          )}
          {showUniversity && u && <span className="mt-0.5 block text-sm font-medium text-slate-700">{u.nameEn}</span>}
          <span className="mt-1 block text-xs text-slate-600">
            {showUniversity && `${departmentProgrammeLabel(d)} · `}
            {d.medium} · {d.topik}
          </span>
          {matchedOptions && matchedOptions.length > 0 && (
            <span className="mt-1 block text-xs text-slate-600">Matched a second-year option: {matchedOptions.join(', ')}</span>
          )}
          {missingLink && <span className="mt-1 block text-xs text-amber-900">Its web address did not open when we checked.</span>}
        </span>
        <Icon name="chevronDown" className="mt-1 h-4 w-4 shrink-0 text-slate-500 transition group-open:rotate-180" />
      </summary>
      <div className="border-t border-slate-100 px-3 pb-3 pt-1">
        <DepartmentDetails d={d} checks={checks} urlUse={urlUse} />
        {showUniversity && (
          <Link
            to={`/universities/${d.uni}#${departmentAnchor(d)}`}
            className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
          >
            {u ? `${u.nameEn}: profile, contacts and all departments` : 'University profile'}
            <Icon name="chevronRight" className="h-4 w-4" />
          </Link>
        )}
      </div>
    </details>
  )
}

// ---------------------------------------------- University Track plans

/** One university's plan for the 2027 University Track (S3), with its contact details. */
export function PlanDetails({ plan, showProgramme = false, contacts = true }: { plan: UniversityTrackPlan; showProgramme?: boolean; contacts?: boolean }) {
  const schedule = [
    ...(showProgramme ? [{ label: 'Programme', value: UNIVERSITY_TRACK_PROGRAMME_LABELS[plan.programme] }] : []),
    { label: 'Call announced', value: plan.announced },
    { label: 'Application period', value: plan.applicationPeriod },
    { label: 'How to apply', value: plan.method },
    ...(plan.extraDocuments ? [{ label: 'Extra documents', value: plan.extraDocuments }] : []),
    { label: 'Document review', value: plan.documentReview },
    { label: 'Interview', value: plan.interview },
    { label: '1st-round results', value: plan.results },
    { label: 'Results given by', value: plan.resultMethod },
    ...(plan.remarks ? [{ label: 'Remarks', value: plan.remarks }] : []),
  ]
  if (!contacts) return <KeyValue rows={schedule} />
  return (
    <KeyValue
      rows={[
        ...schedule,
        {
          label: plan.callUrls.length > 1 ? 'The university’s calls' : 'The university’s call',
          value: (
            <span className="flex flex-col gap-2">
              {plan.callUrls.map((url) => (
                <WebLink key={url} url={url} />
              ))}
            </span>
          ),
        },
        {
          label: 'Documents sent to',
          value: (
            <span className="block">
              {plan.postalAddress.map((line, i) => (
                <LinkifiedText key={i} text={line} className="block" />
              ))}
            </span>
          ),
        },
        { label: 'Phone', value: <PhoneLinks printed={plan.phone} /> },
        { label: plan.emails.length > 1 ? 'E-mails' : 'E-mail', value: <EmailLinks emails={plan.emails} /> },
      ]}
    />
  )
}
