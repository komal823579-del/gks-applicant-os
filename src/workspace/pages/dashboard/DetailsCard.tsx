import type { ProfileFields } from '../../domain/profile'
import { EDITABLE_FIELDS, FIELD_LABELS, filledDetails } from '../../domain/profileView'
import { WorkspaceCard } from '../../ui/parts'
import { TextLink } from './parts'

/** How many of the missing details are named; the rest are counted. */
const MISSING_SHOWN = 4

/** "Your details": how many details are filled in (a count, never a score, PRD §6.4) and which are still empty. */
export function DetailsCard({ fields }: { fields: ProfileFields }) {
  const { filled, missing } = filledDetails(fields)
  return (
    <WorkspaceCard icon="user" title="Your details">
      <p className="font-medium text-slate-800">
        {filled.length} of {EDITABLE_FIELDS.length} details filled in
      </p>
      {missing.length > 0 && (
        <div>
          <p className="text-xs font-medium text-slate-600">Still empty</p>
          <ul className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {missing.slice(0, MISSING_SHOWN).map((field) => (
              <li key={field} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
                {FIELD_LABELS[field]}
              </li>
            ))}
            {missing.length > MISSING_SHOWN && <li className="text-xs text-slate-600">and {missing.length - MISSING_SHOWN} more</li>}
          </ul>
        </div>
      )}
      <TextLink to="/workspace/profile">{missing.length > 0 ? 'Fill in more' : 'Edit profile'}</TextLink>
    </WorkspaceCard>
  )
}
