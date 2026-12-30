import { useEffect, useRef } from 'react'
import { Icon } from '../../components/Icon'
import { Button, ButtonLink, Callout, Card, PageHeader } from '../../components/ui'
import { PROFILE_MESSAGES, useProfileRecord } from '../data/useProfileRecord'
import { reminderZone, useReminders } from '../data/useReminders'
import { PREVIEW_NOTICE } from '../domain/account'
import { isKnownTimeZone } from '../domain/zonedTime'
import { ReminderLists } from './reminders/ReminderLists'
import { SettingsCard } from './reminders/SettingsCard'
import { WorkspaceGate } from './WorkspaceGate'
import { WorkspaceNav } from './WorkspaceNav'

/**
 * Reminders (PRD §12; docs/phase-2/stage-4-plan.md D42, D52–D55): the reminders due now, the earlier ones, and the
 * settings. Reached from the Overview's bell and Reminders card. In the app only: nothing is sent anywhere, and the
 * browser is never asked for notification permission.
 */
export function RemindersPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="Reminders" intro="What’s due, overdue or expiring, and your settings." />
      <WorkspaceNav />
      <Callout tone="warn" icon="alert">
        {PREVIEW_NOTICE}
      </Callout>
      <WorkspaceGate>{(user) => <RemindersBody uid={user.uid} />}</WorkspaceGate>
    </div>
  )
}

/** Reads the profile (for the time zone) and the reminders, then shows them; or says why it can't. */
function RemindersBody({ uid }: { uid: string }) {
  const profile = useProfileRecord(uid)
  const profileZone = profile.load.state === 'loaded' ? profile.load.profile.timezone : null
  const zoneFromProfile = profileZone !== null && isKnownTimeZone(profileZone)
  // Days are counted only once the profile's zone is known, so no reminder is worked out in the wrong one.
  const zone = profile.load.state === 'loaded' ? reminderZone(profileZone) : null
  const { load, reload, actions } = useReminders(uid, zone)

  const region = useRef<HTMLDivElement>(null)
  const retried = useRef(false)
  const loading = profile.load.state === 'loading' || (profile.load.state === 'loaded' && load.state === 'loading')
  useEffect(() => {
    if (!retried.current || loading) return
    retried.current = false
    region.current?.focus()
  }, [loading])
  const retry = () => {
    retried.current = true
    if (profile.load.state === 'error') profile.reload()
    if (load.state === 'error') reload()
  }
  const error = profile.load.state === 'error' ? profile.load.message : load.state === 'error' ? load.message : null

  return (
    <div ref={region} tabIndex={-1} className="space-y-5 outline-none">
      {error ? (
        <Card className="space-y-3">
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
            {error}
          </p>
          <Button onClick={retry} className="w-full sm:w-auto">
            Try again
          </Button>
        </Card>
      ) : loading ? (
        <Card>
          <p role="status" className="flex items-center gap-2 text-slate-700">
            <Icon name="clock" className="h-5 w-5 shrink-0 text-brand-700" />
            Opening your reminders…
          </p>
        </Card>
      ) : profile.load.state === 'missing' ? (
        <Card className="space-y-3">
          <p role="status" className="text-slate-700">
            {PROFILE_MESSAGES.noProfile}
          </p>
          <ButtonLink to="/account" className="w-full sm:w-auto">
            Go to the account page
          </ButtonLink>
        </Card>
      ) : (
        load.state === 'loaded' && (
          <>
            <ReminderLists view={load} actions={actions} />
            <SettingsCard settings={load.settings} actions={actions} zone={load.zone} zoneFromProfile={zoneFromProfile} today={load.today} />
          </>
        )
      )}
    </div>
  )
}
