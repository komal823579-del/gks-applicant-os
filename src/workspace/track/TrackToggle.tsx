import { lazy, Suspense } from 'react'
import { useSignedInHint } from '../signedInHint'
import type { TrackToggleProps } from './context'
import { SignInPrompt, TrackButton, TrackLayout } from './parts'

/**
 * The Track button on a public Document Guide page (docs/phase-2/stage-4-plan.md D61; PRD §19.5 "Document Guide → add
 * to tracker"), built like the Save button (src/workspace/save/SaveToggle.tsx).
 *
 * Public pages load this file only in builds with accounts (the inline test in src/app/routes.tsx), so the live site
 * has none of it. It has no Firebase in it: on a device where nobody is signed in, the button explains that tracking
 * needs an account and links to the account page, which returns here after signing in (`?next=`). Only on a device
 * marked as signed in (signedInHint.ts) does it load the account code, start the session and read the person's
 * documents and profile.
 */

const SignedInTrack = lazy(() => import('./SignedInTrack').then((m) => ({ default: m.SignedInTrack })))

export function TrackToggle(props: TrackToggleProps) {
  const signedIn = useSignedInHint()
  if (!signedIn) return <SignInPrompt {...props} />
  return (
    <Suspense
      fallback={
        <TrackLayout className={props.className}>
          <TrackButton pressed={false} busy />
        </TrackLayout>
      }
    >
      <SignedInTrack {...props} />
    </Suspense>
  )
}
