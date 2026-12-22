import { useEffect, useState, useSyncExternalStore } from 'react'
import { RESEND_COOLDOWN_SECONDS } from '../domain/account'
import { resendWaitMs, session, type SessionState } from './session'

/** The current account session; the component re-renders when it changes. */
export function useSession(): SessionState {
  return useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot)
}

/** Whole seconds until "Resend email" works again (0 when it works now), counting down once a second. */
export function useResendCountdown(state: SessionState): number {
  const sentAt = state.verificationSentAt
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (sentAt === null) return
    const end = sentAt + RESEND_COOLDOWN_SECONDS * 1000
    const id = window.setInterval(() => {
      const time = Date.now()
      setNow(time)
      if (time >= end) window.clearInterval(id)
    }, 1000)
    return () => window.clearInterval(id)
  }, [sentAt])
  // Until the first tick after a new email, `now` is older than the time it was sent: never show more than the full wait.
  return Math.min(RESEND_COOLDOWN_SECONDS, Math.ceil(resendWaitMs(state, now) / 1000))
}
