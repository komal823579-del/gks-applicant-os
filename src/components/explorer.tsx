import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { DepartmentRecord } from '../content/departments'
import type { OverviewContact } from '../content/gksu-2027/overview-contacts'
import type { ContactList } from '../content/gksu-2027/university-contacts'
import { UNIVERSITY_TRACK_PROGRAMME_LABELS, type UniversityTrackPlan } from '../content/gksu-2027/university-track-plans'
import { isMissing, problemText, type LinkCheckData, type LinkProblem } from '../content/linkChecks'
import { FIELD_LABELS, REGION_LABELS, getUniversity, programmeLabels, unconfirmedLink, type UniversityRecord } from '../content/universities'
import { departmentAnchor, departmentProgrammeLabel, formatYears, shortUrl, webHref } from '../domain/explorer'
import { parseKoreanPhone } from '../domain/phone'
import { cx } from './cx'
import { Icon, type IconName } from './Icon'
import { Badge, KeyValue } from './ui'

const linkClass = 'break-all font-medium text-brand-700 underline underline-offset-2'

// ------------------------------------------------------------------ links

/**
 * An official web address with what happened when it was checked. Missing
 * pages (404, no such host) are marked as such; other failures may be local
 * to our network and are described more mildly. Addresses that did not open in
 * our checks (UNCONFIRMED_LINKS) are flagged wherever they appear.
 */
export function WebLink({ url, problem, label }: { url: string; problem?: LinkProblem; label?: string }) {
  const missing = problem ? isMissing(problem) : false
  const check = problem ? undefined : unconfirmedLink(url)
  return (
    <span className="block">
      {label && <span className="block text-xs text-slate-500">{label}</span>}
      <a href={webHref(url)} target="_blank" rel="noopener noreferrer" className={cx(linkClass, 'inline-flex items-baseline gap-1')}>
        <span>{shortUrl(url)}</span>
        <Icon name="external" className="h-3 w-3 shrink-0 self-center" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
      {problem && <span className={cx('mt-0.5 block text-xs leading-relaxed', missing ? 'text-amber-900' : 'text-slate-500')}>{problemText(problem)}</span>}
      {check && (
        <span className="mt-0.5 block text-xs leading-relaxed text-amber-900">
          {check.overseasBlocked ? (
            <>
              <span className="font-semibold">Not accessible from outside Korea:</span> when we tried it, {check.result}.{' '}
            </>
          ) : (
            <>
              <span className="font-semibold">Flagged:</span> it did not open in our checks ({check.result}).{' '}
            </>
          )}
          {check.note ?? 'It may still open in your browser.'}
        </span>
      )}
    </span>
  )
}

/** A university's website links from the overview files, with the result of our checks. */
export function UniversityLinks({ u }: { u: UniversityRecord }) {
  return (
    <ul className="space-y-2 text-sm">
      {u.links.map((url) => (
        <li key={url}>
          <WebLink url={url} />
        </li>
      ))}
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

/** A fax number as printed, in international form, without a call link. */
function PhoneText({ printed }: { printed: string }) {
  const entry = parseKoreanPhone(printed)
  if (entry.numbers.length === 0) return <span>{printed}</span>
  return (
    <span>
      {entry.numbers.map((n, i) => (
        <Fragment key={n.href}>
          {i > 0 && ', '}
          {n.display}
          {i === 0 && entry.range}
        </Fragment>
      ))}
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

// ------------------------------------------------- overview contacts (S6)

const OVERVIEW_LABELS: Record<ContactList, string> = {
  embassy: 'Overview for the Embassy Track',
  uic: 'Overview of the UIC programme',
  associate: 'Overview for the Associate Degree',
}

function Row({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <li className="flex gap-2">
      <Icon name={icon} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
      <span className="min-w-0 flex-1">{children}</span>
    </li>
  )
}

/** The contact section of a university's overview PDF, as printed. */
export function OverviewContactBlock({ contact: c }: { contact: OverviewContact }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
      <p className="text-xs font-medium text-slate-500">
        {OVERVIEW_LABELS[c.programme]}
        {c.campus && ` · ${c.campus}`}
      </p>
      {c.about && <p className="mt-0.5 text-sm font-medium text-slate-800">{c.about}</p>}
      {c.office && <p className="mt-0.5 font-semibold text-slate-900">{c.office}</p>}
      {!c.noContactSection && (
        <ul className="mt-2 space-y-2 text-sm">
          {c.phones.map((p, i) => (
            <Row key={p} icon="phone">
              {c.phoneLabels?.[i] && <span className="block text-xs text-slate-500">{c.phoneLabels[i]}</span>}
              <span className="sr-only">Phone:</span>
              <PhoneLinks printed={p} />
            </Row>
          ))}
          {(c.fax ?? []).map((f) => (
            <Row key={f} icon="doc">
              <span className="text-slate-700">
                Fax <PhoneText printed={f} />
              </span>
            </Row>
          ))}
          {c.emails.map((e) => (
            <Row key={e} icon="mail">
              <span className="sr-only">E-mail:</span>
              <a href={`mailto:${e}`} className={linkClass}>
                {e}
              </a>
            </Row>
          ))}
          {(c.websites ?? []).map((w) => (
            <Row key={w.url} icon="link">
              <WebLink url={w.url} label={w.label} />
            </Row>
          ))}
          {c.mailing && (
            <Row icon="map">
              <span className="block text-xs text-slate-500">{c.mailingLabel ?? 'Where to send application documents'}</span>
              {c.mailingKo?.map((line) => (
                <span key={line} lang="ko" className="block text-slate-800">
                  {line}
                </span>
              ))}
              {c.mailing.map((line) => (
                <span key={line} className="block text-slate-800">
                  {line}
                </span>
              ))}
            </Row>
          )}
          {c.hours && (
            <Row icon="clock">
              <span className="text-slate-800">{c.hours}</span>
            </Row>
          )}
          {(c.other ?? []).map((line) => (
            <Row key={line} icon="info">
              <LinkifiedText text={line} className="text-slate-800" />
            </Row>
          ))}
        </ul>
      )}
      {c.note &&
        (c.noContactSection ? (
          <p className="mt-1 text-sm leading-relaxed text-slate-700">{c.note}</p>
        ) : (
          <p className="mt-2 text-xs leading-relaxed text-amber-800">
            <span className="font-medium">Check:</span> {c.note}
          </p>
        ))}
    </div>
  )
}
