import { NOT_VERIFIED_MESSAGE } from '../content/config'
import type { ProgramId } from '../content/model'
import { HeadsUp, type HeadsUpItem } from './fold'

/**
 * Notices for pages built on the 2027 GKS-U guideline: users who chose GKS-G,
 * and anyone preparing for 2028, whose guideline is not published yet.
 */
function gksuBasisItems(program: ProgramId | null, subject: string): HeadsUpItem[] {
  const items: HeadsUpItem[] = []
  if (program === 'gks-g')
    items.push({
      key: 'gks-g',
      title: `This ${subject} follows GKS-U`,
      children: (
        <>
          <p>{NOT_VERIFIED_MESSAGE}</p>
          <p className="mt-1">
            You chose the graduate programme (GKS-G). Its documents and rules differ, and the 2027 GKS-G guideline is not published yet. This {subject} follows the
            2027 GKS-U guideline.
          </p>
        </>
      ),
    })
  items.push({
    key: '2028',
    title: 'Applying for 2028?',
    icon: 'calendar',
    children: (
      <>
        <p>{NOT_VERIFIED_MESSAGE}</p>
        <p className="mt-1">
          This {subject} follows the 2027 GKS-U guideline, the latest published. The 2028 guideline is not published yet, and its documents, dates and rules may
          change: check again when it is posted.
        </p>
      </>
    ),
  })
  return items
}

/** The GKS-U basis notices as a compact list, after any notices of the page's own. */
export function GksuBasisNotices({ program, subject, before = [] }: { program: ProgramId | null; subject: string; before?: HeadsUpItem[] }) {
  return <HeadsUp items={[...before, ...gksuBasisItems(program, subject)]} />
}
