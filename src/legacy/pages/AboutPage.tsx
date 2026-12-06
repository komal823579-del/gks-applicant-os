import { Link } from 'react-router'
import { Callout, Card, ExternalLink, PageHeader, SectionTitle } from '../components/ui'
import { CONTENT_VERSION, DISCLAIMER, LAST_VERIFIED } from '../content/meta'
import { formatDay } from '../../domain/dates'

const FEEDBACK_URL = import.meta.env.VITE_FEEDBACK_URL as string | undefined

export function AboutPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="About GKS Applicant OS" />
      <Callout tone="warn" icon="alert" title="Independent guide">
        {DISCLAIMER}
      </Callout>
      <Card>
        <SectionTitle>What it does</SectionTitle>
        <ul className="list-disc space-y-1 pl-5 leading-relaxed text-slate-700">
          <li>Maps the whole GKS process, from understanding the scholarship to graduating.</li>
          <li>Checks your eligibility against the published requirements.</li>
          <li>Builds a document checklist for your program and level.</li>
          <li>Shows every official date, converted to your time zone.</li>
          <li>Links every fact to the official document it came from.</li>
        </ul>
      </Card>
      <Card>
        <SectionTitle>Privacy</SectionTitle>
        <p className="leading-relaxed text-slate-700">
          No account, no tracking, no analytics. Your program choice and progress are stored only in your browser. Eligibility answers are never
          stored. You can download or erase your data in <Link to="/settings" className="font-medium text-brand-700 hover:underline">Settings</Link>.
        </p>
      </Card>
      <Card>
        <SectionTitle>Official channels</SectionTitle>
        <p className="leading-relaxed text-slate-700">
          Guidelines, forms and results are published on the{' '}
          <ExternalLink href="https://www.studyinkorea.go.kr/en_US/plan/scholarship.do">Study in Korea website</ExternalLink>. For questions about
          your application, contact the Korean embassy in your country (Embassy Track) or your chosen university (University Track).
        </p>
      </Card>
      <Card>
        <SectionTitle>Spotted a mistake?</SectionTitle>
        <p className="leading-relaxed text-slate-700">
          Accuracy matters more than anything else here. If something looks wrong or out of date, please tell us
          {FEEDBACK_URL ? (
            <>
              {' '}
              via the <ExternalLink href={FEEDBACK_URL}>feedback form</ExternalLink>.
            </>
          ) : (
            '.'
          )}
        </p>
        <p className="mt-3 text-sm text-slate-500">
          Content version {CONTENT_VERSION} · verified {formatDay(LAST_VERIFIED, 'en-GB')}
        </p>
      </Card>
    </div>
  )
}
