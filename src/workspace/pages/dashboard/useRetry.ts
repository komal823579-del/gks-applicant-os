import { useEffect, useId, useRef } from 'react'

/**
 * "Try again" for a card read on its own. The button goes away while the card is read again; when the answer comes,
 * focus moves to the card's heading, as the dashboard does after its own "Try again", so keyboard users carry on there.
 */
export function useRetry(state: string, reload: () => void): { retry: () => void; headingProps: Record<string, string | number> } {
  const id = useId()
  const retried = useRef(false)
  useEffect(() => {
    if (!retried.current || state === 'loading') return
    retried.current = false
    document.getElementById(id)?.focus()
  }, [state, id])
  return {
    headingProps: { id, tabIndex: -1 },
    retry: () => {
      retried.current = true
      reload()
    },
  }
}
