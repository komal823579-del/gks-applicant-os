import { Link } from 'react-router'
import { TRUST_DESCRIPTIONS } from '../components/labels'
import { TrustBadge } from '../components/trust'
import { Callout, Card, ExternalLink, PageHeader, SectionTitle } from '../components/ui'
import { CONTENT_VERSION, DISCLAIMER, FEEDBACK_URL, LAST_VERIFIED, NOT_VERIFIED_MESSAGE, RESEARCH_URL } from '../content/config'
import type { TrustClass } from '../content/model'
import { getSource } from '../content/sources'
import { formatDay } from '../domain/dates'

export function AboutPage() {
  const board = getSource('S4')
  const scamNotice = getSource('S11')
  return (
    <div className="space-y-5">
      <PageHeader
        title="About this app"
        intro="GKS Applicant OS is a free, independent guide for Global Korea Scholarship applicants. It explains the official process step by step and points to the official source for every rule."
      />

      <Callout tone="warn" icon="alert" title="Independent guide">
        {DISCLAIMER}
      </Callout>

      <Card>
        <SectionTitle>How information is checked</SectionTitle>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
          <li>Rules come from NIIED’s guidelines and notices, the universities’ official files, and Korean and Indian government pages.</li>
          <li>Each rule shows its source, the scholarship year it applies to and the date it was last checked.</li>
          <li>
            Where the English and Korean guidelines differ, the Korean text is followed: the English guideline is NIIED’s translation of it. The
            first edition of the 2027 GKS-U English guideline and the 2026 GKS-G English guideline say the Korean text prevails; the revised 2027
            GKS-U file no longer prints that sentence.
          </li>
          <li>Dates of past years are shown as history only, never as deadlines.</li>
          <li>
            Anything we could not confirm says so. For a current-year rule that could not be verified, the app shows: “{NOT_VERIFIED_MESSAGE}”
          </li>
          <li>The app never estimates your chance of selection.</li>
        </ul>
        <p className="mt-3 text-sm text-slate-700">
          The research behind the app, including every conflict found between sources, is public:{' '}
          <ExternalLink href={RESEARCH_URL}>research documents</ExternalLink>.
        </p>
        <p className="mt-3 text-sm text-slate-500">
          Content version {CONTENT_VERSION} · information checked on {formatDay(LAST_VERIFIED, 'en-GB')}
        </p>
      </Card>

      <Card>
        <SectionTitle>Labels you will see</SectionTitle>
        <ul className="space-y-2 text-sm">
          {(['official', 'applicant-experience', 'platform-guidance', 'unverified'] as TrustClass[]).map((t) => (
            <li key={t} className="flex flex-wrap items-center gap-2">
              <TrustBadge trust={t} />
              <span className="text-slate-600">{TRUST_DESCRIPTIONS[t]}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <SectionTitle>Known gaps</SectionTitle>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
          <li>
            India’s first round is run by the Korean Education Centre in India. Neither the centre nor the embassy pages that could be read publish the
            round-1 interview format or how originals are collected, so these are marked as not verified. The embassy’s own website does not open from our
            research environment.
          </li>
          <li>
            India’s office is the Korean Education Centre in India, as the Korean guideline names it; the English guideline differs, and both versions are on the{' '}
            <Link to="/differences#india-office" className="font-medium text-brand-700 underline underline-offset-2">
              Korean vs English
            </Link>{' '}
            page. The centre’s GKS e-mail is printed two ways (ikecgks@ and kecgks@kecindia.org). All of them are on the Contacts page.
          </li>
          <li>The guideline does not say how Indian Class 10 and Class 12 board marks become the grade average it asks for. Ask the embassy.</li>
          <li>
            GKS lets you submit an apostilled copy of a certificate that cannot be re-issued, but MEA’s page does not say whether it apostilles a notarised copy. Ask
            MEA’s authorised outsourced service provider.
          </li>
          <li>
            The guideline does not give the visa type, visa documents or fees for GKS scholars. Selected scholars receive an invitation letter and entry guidelines
            from NIIED in January 2027.
          </li>
          <li>The 2027 graduate (GKS-G) guideline was not published when the content was last checked. Graduate rules shown are from 2026 and labelled so.</li>
        </ul>
      </Card>

      <Card>
        <SectionTitle>Official channels</SectionTitle>
        <p className="text-sm leading-relaxed text-slate-700">
          Guidelines, forms and results are published on the{' '}
          {board.url ? <ExternalLink href={board.url}>GKS notice board of Study in Korea</ExternalLink> : 'GKS notice board of Study in Korea'}. For
          questions about your own application, contact the Korean embassy in your country (Embassy Track) or the university you apply to (University Track).
        </p>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">
          NIIED says it offers no application consulting and that some social media accounts using the GKS name are not official.{' '}
          {scamNotice.url && <ExternalLink href={scamNotice.url}>NIIED’s notice</ExternalLink>}
        </p>
      </Card>

      <Card>
        <SectionTitle>Privacy</SectionTitle>
        <p className="text-sm leading-relaxed text-slate-700">
          No account, no tracking, no analytics. Your choices are saved only in this browser, and eligibility answers are never saved. See{' '}
          <Link to="/settings" className="font-medium text-brand-700 underline underline-offset-2">
            your data and privacy
          </Link>
          .
        </p>
      </Card>

      <Card>
        <SectionTitle>Spotted a mistake?</SectionTitle>
        <p className="text-sm leading-relaxed text-slate-700">
          Accuracy matters more than anything else here. If something looks wrong or out of date, please report it on the{' '}
          <ExternalLink href={FEEDBACK_URL}>public issue tracker</ExternalLink>. Reports there are public: do not include personal details.
        </p>
      </Card>
    </div>
  )
}
