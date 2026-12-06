import { NAV_SECTIONS, type SectionId } from '../app/nav'
import { Card, LinkRow, PageHeader } from '../components/ui'

/** Hub page of a navigation section: its pages, with one line each. */
export function SectionPage({ id }: { id: Exclude<SectionId, 'home'> }) {
  const section = NAV_SECTIONS.find((s) => s.id === id)
  if (!section) throw new Error(`Unknown section ${id}`)
  return (
    <div className="space-y-5">
      <PageHeader title={section.label} intro={section.intro} />
      <Card className="p-2 sm:p-2">
        {section.pages.map((p) => (
          <LinkRow key={p.to} to={p.to} icon={p.icon} title={p.title} description={p.description} />
        ))}
      </Card>
    </div>
  )
}
