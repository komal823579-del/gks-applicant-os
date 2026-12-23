import { lazy, Suspense } from 'react'
import { useSignedInHint } from '../signedInHint'
import { saveContext, type SaveToggleProps } from './context'
import { SaveButton, SaveLayout, SignInPrompt } from './parts'

/**
 * The Save button on a public University page or Department card (docs/phase-2/stage-3-plan.md D32; PRD §8, §19.2).
 *
 * Public pages load this file only in builds with accounts (the inline test in src/app/routes.tsx), so the live site
 * has none of it. It has no Firebase in it: on a device where nobody is signed in, the button explains that saving
 * needs an account and links to the account page, which returns here after signing in (`?next=`, D31). Only on a
 * device marked as signed in (signedInHint.ts) does it load the account code, start the session and read the
 * person's saved entries.
 */

const SignedInSave = lazy(() => import('./SignedInSave').then((m) => ({ default: m.SignedInSave })))

export function SaveToggle(props: SaveToggleProps) {
  const signedIn = useSignedInHint()
  if (!signedIn) return <SignInPrompt {...props} />
  return (
    <Suspense
      fallback={
        <SaveLayout align={props.align} className={props.className}>
          <SaveButton pressed={false} busy context={saveContext(props.target, props.name)} />
        </SaveLayout>
      }
    >
      <SignedInSave {...props} />
    </Suspense>
  )
}
