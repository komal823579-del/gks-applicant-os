import { Link } from 'react-router'
import { cx } from '../../../components/cx'
import type { Reminder } from '../../domain/reminderPlan'
import type { EntityType } from '../../domain/reminders'
import { Chip, IconBadge } from '../../ui/parts'
import { KIND_TONES, REMINDER_ICONS, reminderKind, SEVERITY_TEXT, SEVERITY_TONES } from './format'

/** How a reminder looks, on the Reminders page and the Overview (docs/phase-2/stage-4-plan.md D55). */

export function ReminderKindChip({ entityType, entityId }: { entityType: EntityType; entityId: string }) {
  const kind = reminderKind(entityType, entityId)
  return (
    <Chip tone={KIND_TONES[kind]} icon={kind === 'Official' ? 'shield' : undefined}>
      {kind}
    </Chip>
  )
}

/**
 * A reminder's icon, title (a link to the record) and when it is due, with its kind. `link` false: the title is plain
 * text, for a row that is a link as a whole.
 */
export function ReminderSummary({ reminder, link = true }: { reminder: Reminder; link?: boolean }) {
  return (
    <span className="flex min-w-0 flex-1 items-start gap-3">
      <IconBadge icon={REMINDER_ICONS[reminder.type]} tone={SEVERITY_TONES[reminder.severity]} />
      <span className="min-w-0 flex-1">
        {link ? (
          <Link to={reminder.href} className="block font-semibold leading-snug break-words text-slate-900 underline-offset-2 hover:underline">
            {reminder.title}
          </Link>
        ) : (
          <span className="block font-semibold leading-snug break-words text-slate-900">{reminder.title}</span>
        )}
        <span className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className={cx('text-sm font-medium', SEVERITY_TEXT[reminder.severity])}>{reminder.dueText}</span>
          <ReminderKindChip entityType={reminder.entityType} entityId={reminder.entityId} />
        </span>
      </span>
    </span>
  )
}
