import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { isAvailable } from '../app/nav'
import { OfficeCard, UniversityContactBlock } from '../components/contacts'
import { Fold, HeadsUp } from '../components/fold'
import { plural } from '../components/foldCounts'
import { LanguageFlag } from '../components/LanguageFlag'
import { NextStep } from '../components/NextStep'
import { CheckedOn, Sources, TrustBadge } from '../components/trust'
import { PageHeader, SearchField } from '../components/ui'
import { CONTACTS_CHECKED, EMBASSY_INDIA, KEC_INDIA, NIIED_CONTACT } from '../content/contacts'
import { CONTACT_LIST_LABELS, UNIVERSITY_CONTACTS_2027, type ContactList, type UniversityContact } from '../content/gksu-2027/university-contacts'
import { getUniversity } from '../content/universities'
import { haystackOf, matchesAll, searchTokens } from '../domain/explorer'

const LISTS: ContactList[] = ['embassy', 'uic', 'associate']

interface UniversityGroup {
  universityId: string
  name: string
  nameKo: string
  contacts: UniversityContact[]
  haystack: string
}

/** One entry per university and list, in the guideline's row order. */
function groupsFor(list: ContactList): UniversityGroup[] {
  const groups: UniversityGroup[] = []
  for (const c of UNIVERSITY_CONTACTS_2027.filter((x) => x.list === list)) {
    const last = groups[groups.length - 1]
    if (last && last.universityId === c.universityId) {
      last.contacts.push(c)
      continue
    }
    const u = getUniversity(c.universityId)
    const name = u?.nameEn ?? c.universityId
    groups.push({
      universityId: c.universityId,
      name,
      nameKo: u?.nameKo ?? '',
      contacts: [c],
      haystack: haystackOf(name, u?.nameKo, u?.nameInGuideline, ...(u?.campuses ?? [])),
    })
  }
  return groups
}

const GROUPS: Record<ContactList, UniversityGroup[]> = {
  embassy: groupsFor('embassy'),
  uic: groupsFor('uic'),
  associate: groupsFor('associate'),
}

const TOTAL_ENTRIES = LISTS.reduce((n, l) => n + GROUPS[l].length, 0)

export function ContactsPage() {
  const [query, setQuery] = useState('')
  const tokens = useMemo(() => searchTokens(query), [query])
  const filtered = useMemo(
    () => Object.fromEntries(LISTS.map((l) => [l, GROUPS[l].filter((g) => matchesAll(g.haystack, tokens))])) as Record<ContactList, UniversityGroup[]>,
    [tokens],
  )
  const found = LISTS.reduce((n, l) => n + filtered[l].length, 0)

  return (
    <>
      <PageHeader
        title="Contacts"
        intro="Who to contact about GKS, with phone numbers, e-mail and postal addresses exactly as the official sources print them."
        meta={
          <>
            <TrustBadge trust="official" />
            <CheckedOn date={CONTACTS_CHECKED} />
          </>
        }
      />

      <div className="space-y-5">
        <HeadsUp
          items={[
            {
              key: 'before',
              icon: 'mail',
              tone: 'brand',
              title: 'Before you write',
              children: (
                <>
                  <p>
                    Check the guideline and its FAQ first, and write from the e-mail address you applied with. Once you have a Candidate ID, put it in the subject
                    line. NIIED’s document address does not answer questions.
                  </p>
                  <div className="mt-1.5">
                    <TrustBadge trust="platform-guidance" />
                  </div>
                </>
              ),
            },
          ]}
        />

        <div className="space-y-3">
          <Fold id="india" icon="map" open title="India" hint="KEC India and the Embassy of Korea in India." counts={[{ label: '2 offices', tone: 'official' }]}>
            <div className="rounded-xl bg-brand-50/60 p-3 text-sm leading-relaxed text-slate-800 ring-1 ring-inset ring-brand-200">
              <p>
                For the 2027 GKS-U, India’s office is the Korean Education Centre in India, as the guideline’s list of offices (Appendix B) names it. The centre
                announced the 2027 GKS-U in India and posted the first-round results. The embassy’s contacts are shown as well.
              </p>
              <div className="mt-1.5">
                <LanguageFlag id="india-office" />
              </div>
              <Sources ids={['S5', 'S1', 'S27']} />
            </div>
            <OfficeCard office={KEC_INDIA} headingLevel={3} />
            <OfficeCard office={EMBASSY_INDIA} headingLevel={3} />
          </Fold>

          <Fold id="niied" icon="shield" title="NIIED (Korea)" hint="The institute that runs GKS." counts={[{ label: '1 office', tone: 'official' }]}>
            <OfficeCard office={NIIED_CONTACT} headingLevel={3} />
          </Fold>
          <Fold
            id="universities"
            icon="school"
            title="University GKS offices"
            hint="Each university’s international or admissions office, from the guideline."
            counts={[{ label: plural(TOTAL_ENTRIES, 'entry', 'entries'), tone: 'official' }]}
          >
          <p className="text-sm leading-relaxed text-slate-700">
            The international or admissions office of each university, as listed in the guideline: Appendix C for the Embassy Track and Appendix D for the
            University Track. The guideline names offices, not staff. Department phone numbers and e-mails from the universities’ own files are on each
            university’s page.
          </p>
          <Sources ids={['S1', 'S5']} />
          <div className="mt-4">
            <SearchField id="contact-search" label="Find a university" value={query} onChange={setQuery} placeholder="Name in English or Korean" />
          </div>
          <p className="mt-2 text-sm text-slate-600" role="status">
            {tokens.length === 0 ? `${found} entries in three lists.` : found === 0 ? 'No university matches your search.' : `${found} matching entries.`}
          </p>
          {LISTS.map((list) =>
            filtered[list].length === 0 ? null : (
              <div key={list} className="mt-5">
                <h3 className="font-semibold text-slate-900">
                  {CONTACT_LIST_LABELS[list]} <span className="font-normal text-slate-500">· {filtered[list].length}</span>
                </h3>
                <ul className="mt-2 divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
                  {filtered[list].map((g) => (
                    <li key={`${list}-${g.universityId}`}>
                      <details className="group">
                        <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-3 py-2">
                          <span className="min-w-0">
                            <span className="block font-medium text-slate-900">{g.name}</span>
                            {g.nameKo && (
                              <span className="block text-sm text-slate-500" lang="ko">
                                {g.nameKo}
                              </span>
                            )}
                          </span>
                          <span aria-hidden="true" className="text-slate-400 transition group-open:rotate-90">
                            ›
                          </span>
                        </summary>
                        <div className="space-y-2 px-3 pb-3">
                          {g.contacts.map((c) => (
                            <UniversityContactBlock key={`${c.row}-${c.office}`} contact={c} showList={false} />
                          ))}
                          {isAvailable(`/universities/${g.universityId}`) && (
                            <Link to={`/universities/${g.universityId}`} className="inline-flex min-h-11 items-center text-sm font-medium text-brand-700 hover:underline">
                              University profile, departments and links
                            </Link>
                          )}
                        </div>
                      </details>
                    </li>
                  ))}
                </ul>
              </div>
            ),
          )}
          </Fold>
        </div>

        <NextStep to="/timeline#india" label="India’s timeline" description="Dates and places for applicants from India." />
      </div>
    </>
  )
}
