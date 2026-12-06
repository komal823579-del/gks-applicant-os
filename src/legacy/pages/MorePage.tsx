import { Card, LinkRow, PageHeader } from '../components/ui'

export function MorePage() {
  return (
    <div className="space-y-5">
      <PageHeader title="More" />
      <Card className="p-2 sm:p-2">
        <LinkRow to="/timeline" icon="calendar" title="Timeline" description="All dates, converted to your time zone" />
        <LinkRow to="/programs" icon="layers" title="Tracks & universities" description="Quotas, Type A/B rules, language requirement" />
        <LinkRow to="/benefits" icon="gift" title="Benefits" description="Allowance, tuition, airfare" />
        <LinkRow to="/faq" icon="help" title="FAQ" description="Common questions" />
        <LinkRow to="/glossary" icon="book" title="Glossary" description="Apostille, R-GKS, TOPIK and more" />
      </Card>
      <Card className="p-2 sm:p-2">
        <LinkRow to="/sources" icon="link" title="Sources" description="Where every fact comes from" />
        <LinkRow to="/settings" icon="settings" title="Settings" description="Program, track, install, backup" />
        <LinkRow to="/about" icon="info" title="About" description="What this app is and isn’t" />
      </Card>
    </div>
  )
}
