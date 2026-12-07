import type { ContactItem, ContactKind, OfficialOffice } from '../content/contacts'
import { CONTACT_LIST_LABELS, internationalNumber, telHref, type UniversityContact } from '../content/gksu-2027/university-contacts'
import { Icon, type IconName } from './Icon'
import { FactList, Sources, VerificationBadge } from './trust'
import { Card } from './ui'

const KIND_ICONS: Record<ContactKind, IconName> = {
  phone: 'phone',
  fax: 'doc',
  email: 'mail',
  address: 'map',
  website: 'link',
  hours: 'clock',
  social: 'link',
}

const linkClass = 'break-all font-medium text-brand-700 underline underline-offset-2'

function ContactValue({ item }: { item: ContactItem }) {
  if (!item.href) return <span className="text-slate-900">{item.value}</span>
  const external = item.href.startsWith('http')
  return (
    <a href={item.href} className={linkClass} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {item.value}
      {external && <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  )
}

export function ContactItemRow({ item }: { item: ContactItem }) {
  return (
    <li className="flex gap-3 py-2.5 first:pt-0 last:pb-0">
      <Icon name={KIND_ICONS[item.kind]} className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="text-xs text-slate-500">{item.label}</p>
        <p className="mt-0.5 leading-relaxed">
          <ContactValue item={item} />
        </p>
        {item.valueAlt && <p className="mt-0.5 text-slate-700">{item.valueAlt}</p>}
        {item.verification !== 'confirmed' && (
          <div className="mt-1">
            <VerificationBadge verification={item.verification} />
          </div>
        )}
        {item.note && <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.note}</p>}
        <Sources ids={item.sourceIds} />
      </div>
    </li>
  )
}

/** An official office (KEC India, the embassy, NIIED) with every channel and its source. */
export function OfficeCard({ office, headingLevel = 2 }: { office: OfficialOffice; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <Card>
      <Heading id={office.id} className="scroll-mt-20 text-lg font-semibold text-slate-900">
        {office.name}
      </Heading>
      {office.nameKo && (
        <p className="text-sm text-slate-500" lang="ko">
          {office.nameKo}
        </p>
      )}
      <p className="mt-2 text-sm leading-relaxed text-slate-700">{office.role}</p>
      <ul className="mt-3 divide-y divide-slate-100">
        {office.items.map((item) => (
          <ContactItemRow key={`${item.kind}-${item.value}`} item={item} />
        ))}
      </ul>
      {office.facts.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <FactList facts={office.facts} showYear />
        </div>
      )}
    </Card>
  )
}

/** One university GKS office as printed in guideline Appendix C or D. */
export function UniversityContactBlock({ contact, showList = true }: { contact: UniversityContact; showList?: boolean }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
      {showList && <p className="text-xs font-medium text-slate-500">{CONTACT_LIST_LABELS[contact.list]}</p>}
      <p className="mt-0.5 font-semibold text-slate-900">{contact.office}</p>
      {contact.campus && <p className="text-sm text-slate-600">{contact.campus}</p>}
      <ul className="mt-2 space-y-2 text-sm">
        {contact.lines.map((line, i) => (
          <li key={i} className="space-y-1">
            {line.phones.map((p) => (
              <p key={p} className="flex flex-wrap items-baseline gap-x-2">
                <Icon name="phone" className="h-3.5 w-3.5 shrink-0 self-center text-slate-400" />
                <span className="sr-only">Phone:</span>
                <a href={telHref(p)} className={linkClass}>
                  {internationalNumber(p)}
                </a>
              </p>
            ))}
            {line.fax && (
              <p className="flex flex-wrap items-baseline gap-x-2 text-slate-700">
                <Icon name="doc" className="h-3.5 w-3.5 shrink-0 self-center text-slate-400" />
                <span>Fax {internationalNumber(line.fax)}</span>
              </p>
            )}
            {line.emails.map((e) => (
              <p key={e} className="flex flex-wrap items-baseline gap-x-2">
                <Icon name="mail" className="h-3.5 w-3.5 shrink-0 self-center text-slate-400" />
                <span className="sr-only">E-mail:</span>
                <a href={`mailto:${e}`} className={linkClass}>
                  {e}
                </a>
              </p>
            ))}
          </li>
        ))}
      </ul>
      {contact.note && (
        <p className="mt-2 text-xs leading-relaxed text-amber-800">
          <span className="font-medium">Check:</span> {contact.note}
        </p>
      )}
    </div>
  )
}
