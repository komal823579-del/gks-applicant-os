import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { NEXT_PARAM, safeNextPath } from '../nextPath'
import { cx } from '../../components/cx'
import { Icon, type IconName } from '../../components/Icon'
import { Button, ButtonLink, Callout, Card, PageHeader } from '../../components/ui'
import { refreshVerification, resendVerification, retrySetup, sendReset, signIn, signOut, signUp, startSession } from '../auth/actions'
import { errorMessage, MESSAGES, PASSWORD_HINT, PASSWORD_RULE, type AuthAction } from '../auth/messages'
import type { SessionState } from '../auth/session'
import { useResendCountdown, useSession } from '../auth/useSession'
import { emailProblem, signInProblem, signUpProblem, type FormField, type FormProblem } from '../auth/validation'
import { CONTACT_EMAIL, PREVIEW_NOTICE } from '../domain/account'

/**
 * The account page (docs/phase-2/stage-1-plan.md §6): sign in, create an account, reset a forgotten password,
 * verify the email address, and the signed-in state. Firebase is reached only through ../auth/actions.
 */

// Kept as an export of this page too, for code that imported it from here before it moved to ../domain/account.
export { PREVIEW_NOTICE }

type Mode = 'sign-in' | 'sign-up' | 'forgot'

/**
 * What was typed in the email field and which form was open, kept in memory while the app is open, so that a look
 * at the privacy notice doesn't lose them. Passwords are never kept here. Cleared as soon as someone is signed in,
 * and on sign-out.
 */
const draft: { email: string; mode: Mode } = { email: '', mode: 'sign-in' }

function clearDraft() {
  draft.email = ''
  draft.mode = 'sign-in'
}

/**
 * Styles here use only utility classes the public pages already use. Tailwind builds one stylesheet from every
 * source file, so a new class would change the stylesheet of a build without account features too.
 */
const FIELD_CLASS =
  'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200'
const INVALID_CLASS = 'ring-2 ring-rose-300'
const LINK_CLASS = 'font-medium text-brand-700 underline underline-offset-2'
const ERROR_ID = 'account-error'

interface Notice {
  tone: 'error' | 'info'
  text: string
}

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

/**
 * Runs one request at a time for a panel: no double submit, buttons disabled meanwhile, and the outcome shown in
 * the panel's notice. Offline, nothing is sent and what was typed stays (signing out works offline: it only
 * forgets the session on this device).
 */
function useRequest() {
  const [busy, setBusy] = useState<string | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const running = useRef(false)

  async function run(name: string, action: AuthAction, work: () => Promise<Notice | null | void>) {
    if (running.current) return
    if (action !== 'sign-out' && isOffline()) {
      setNotice({ tone: 'error', text: MESSAGES.offline })
      return
    }
    running.current = true
    setBusy(name)
    setNotice(null)
    try {
      const outcome = await work()
      if (outcome) setNotice(outcome)
    } catch (error) {
      setNotice({ tone: 'error', text: errorMessage(error, action) })
    } finally {
      running.current = false
      setBusy(null)
    }
  }

  return { busy, notice, setNotice, run }
}

/** A message, with the contact address as an email link. */
function MessageText({ text }: { text: string }) {
  const at = text.indexOf(CONTACT_EMAIL)
  if (at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <a href={`mailto:${CONTACT_EMAIL}`} className={LINK_CLASS}>
        {CONTACT_EMAIL}
      </a>
      {text.slice(at + CONTACT_EMAIL.length)}
    </>
  )
}

/**
 * The outcome of the last request: errors as an alert, other news as a status message (both announced by screen
 * readers). When a new message appears and focus was lost (the pressed button was disabled while the request ran),
 * focus comes here, so keyboard users don't start again from the top of the page.
 */
function NoticeArea({ notice, busy }: { notice: Notice | null; busy: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const tone = notice?.tone
  const text = notice?.text
  useEffect(() => {
    if (busy || !text) return
    const active = document.activeElement
    if (!active || active === document.body) ref.current?.focus()
  }, [busy, tone, text])
  return (
    <div ref={ref} tabIndex={-1} className="outline-none">
      {notice?.tone === 'error' && (
        <p id={ERROR_ID} role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
          <MessageText text={notice.text} />
        </p>
      )}
      <p role="status" className={cx(notice?.tone === 'info' && 'rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-inset ring-emerald-200')}>
        {notice?.tone === 'info' ? notice.text : ''}
      </p>
    </div>
  )
}

const STEP_TITLE_ID = 'account-step-title'

const ICON_TONES = {
  brand: 'bg-brand-50 text-brand-700',
  good: 'bg-emerald-50 text-emerald-700',
  bad: 'bg-rose-50 text-rose-700',
} as const

/**
 * One step of the page in a card: a heading (focus moves there when the step changes), with an optional icon, and
 * the step's content.
 */
function Step({
  title,
  icon,
  tone = 'brand',
  busy,
  sectionRef,
  children,
}: {
  title: string
  icon?: IconName
  tone?: keyof typeof ICON_TONES
  busy?: boolean
  sectionRef?: RefObject<HTMLElement | null>
  children: ReactNode
}) {
  return (
    <Card as="div">
      <section ref={sectionRef} aria-labelledby={STEP_TITLE_ID} aria-busy={busy || undefined} className="space-y-4">
        <div className="flex items-center gap-3">
          {icon && (
            <span className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-xl', ICON_TONES[tone])} aria-hidden="true">
              <Icon name={icon} className="h-5 w-5" />
            </span>
          )}
          <h2 id={STEP_TITLE_ID} data-step-heading="" tabIndex={-1} className="text-lg font-semibold text-slate-900 outline-none">
            {title}
          </h2>
        </div>
        {children}
      </section>
    </Card>
  )
}

function EmailField({ value, onChange, invalid, inputRef }: { value: string; onChange: (v: string) => void; invalid: boolean; inputRef: RefObject<HTMLInputElement | null> }) {
  return (
    <div>
      <label htmlFor="account-email" className="block text-sm font-medium text-slate-800">
        Email address
      </label>
      <input
        ref={inputRef}
        id="account-email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? ERROR_ID : undefined}
        className={cx('mt-1', FIELD_CLASS, invalid && INVALID_CLASS)}
      />
    </div>
  )
}

function PasswordField({
  value,
  onChange,
  invalid,
  inputRef,
  isNew,
}: {
  value: string
  onChange: (v: string) => void
  invalid: boolean
  inputRef: RefObject<HTMLInputElement | null>
  /** Choosing a new password (sign-up): shows the rule and lets password managers suggest one. */
  isNew: boolean
}) {
  const [shown, setShown] = useState(false)
  const describedBy = [isNew && 'account-password-rule', 'account-password-hint', invalid && ERROR_ID].filter(Boolean).join(' ')
  return (
    <div>
      <label htmlFor="account-password" className="block text-sm font-medium text-slate-800">
        Password
      </label>
      <div className="mt-1 flex gap-2">
        <input
          ref={inputRef}
          id="account-password"
          name="password"
          type={shown ? 'text' : 'password'}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={cx('min-w-0 flex-1', FIELD_CLASS, invalid && INVALID_CLASS)}
        />
        <button
          type="button"
          aria-pressed={shown}
          aria-label="Show password"
          onClick={() => setShown(!shown)}
          className={cx(
            'min-h-11 shrink-0 rounded-xl px-3 text-sm font-medium ring-1 ring-inset',
            shown ? 'bg-brand-50 text-brand-800 ring-brand-300' : 'bg-white text-slate-800 ring-slate-300 hover:bg-slate-50',
          )}
        >
          Show
        </button>
      </div>
      {isNew && (
        <p id="account-password-rule" className="mt-1 text-sm text-slate-600">
          {PASSWORD_RULE}
        </p>
      )}
      <p id="account-password-hint" className="mt-1 text-sm text-slate-600">
        {isNew ? PASSWORD_HINT.signUp : PASSWORD_HINT.signIn}
      </p>
    </div>
  )
}

// --- Signed out: sign in, create account, forgot password --------------------------------------------------------

function SignedOutPanel() {
  // "Create an account" links elsewhere in the app open this page with ?mode=create.
  const [params] = useSearchParams()
  const [mode, setModeState] = useState<Mode>(() => {
    if (params.get('mode') === 'create') draft.mode = 'sign-up'
    return draft.mode
  })
  const [email, setEmailState] = useState(draft.email)
  const [password, setPassword] = useState('')
  const [noticeRead, setNoticeRead] = useState(false)
  const [invalid, setInvalid] = useState<FormField | null>(null)
  // A reset link was asked for: the button then offers a new one (for example after a link expired).
  const [resetSent, setResetSent] = useState(false)
  const request = useRequest()
  const panel = useRef<HTMLElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const noticeRef = useRef<HTMLInputElement>(null)
  const modeChanged = useRef(false)

  const setEmail = (value: string) => {
    draft.email = value
    setEmailState(value)
  }
  const setMode = (next: Mode) => {
    draft.mode = next
    modeChanged.current = true
    setModeState(next)
    setResetSent(false)
    setInvalid(null)
    request.setNotice(null)
  }

  // The button that switched the form is gone: move focus to the new form's heading.
  useEffect(() => {
    if (!modeChanged.current) return
    modeChanged.current = false
    panel.current?.querySelector<HTMLElement>('[data-step-heading]')?.focus()
  }, [mode])

  /** Shows a problem found before sending, and puts the cursor where it can be fixed. */
  const showProblem = (problem: FormProblem) => {
    setInvalid(problem.field)
    request.setNotice({ tone: 'error', text: problem.message })
    const fields = { email: emailRef, password: passwordRef, notice: noticeRef }
    fields[problem.field].current?.focus()
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (request.busy) return
    if (mode === 'sign-in') {
      const problem = signInProblem(email, password)
      if (problem) return showProblem(problem)
      setInvalid(null)
      void request.run('sign-in', 'sign-in', async () => {
        await signIn(email, password)
      })
    } else if (mode === 'sign-up') {
      const problem = signUpProblem(email, password, noticeRead)
      if (problem) return showProblem(problem)
      setInvalid(null)
      // Once the account exists the page moves on to the verify step, which also says if the email could not be sent.
      void request.run('sign-up', 'sign-up', async () => {
        await signUp(email, password)
      })
    } else {
      const problem = emailProblem(email)
      if (problem) return showProblem(problem)
      setInvalid(null)
      void request.run('reset', 'reset', async () => {
        await sendReset(email)
        setResetSent(true)
        return { tone: 'info', text: MESSAGES.resetSent }
      })
    }
  }

  const busy = request.busy !== null
  const title = { 'sign-in': 'Sign in', 'sign-up': 'Create an account', forgot: 'Reset your password' }[mode]
  const submitLabel = {
    'sign-in': busy ? 'Signing in…' : 'Sign in',
    'sign-up': busy ? 'Creating account…' : 'Create account',
    forgot: busy ? 'Sending…' : resetSent ? 'Send a new link' : 'Send reset link',
  }[mode]

  return (
    <Step title={title} sectionRef={panel}>
      {mode === 'forgot' && (
        <p className="text-sm text-slate-600">We’ll email you a link to choose a new password. This works only for an address that already has an account here.</p>
      )}
      <form noValidate onSubmit={submit} className="space-y-4">
        <EmailField value={email} onChange={setEmail} invalid={invalid === 'email'} inputRef={emailRef} />
        {mode !== 'forgot' && (
          <PasswordField value={password} onChange={setPassword} invalid={invalid === 'password'} inputRef={passwordRef} isNew={mode === 'sign-up'} />
        )}
        {mode === 'sign-up' && (
          <div className="flex items-start gap-3">
            <input
              ref={noticeRef}
              id="account-notice"
              type="checkbox"
              checked={noticeRead}
              onChange={(e) => setNoticeRead(e.target.checked)}
              aria-invalid={invalid === 'notice' || undefined}
              aria-describedby={invalid === 'notice' ? ERROR_ID : undefined}
              className="mt-0.5 h-5 w-5 shrink-0 accent-brand-700"
            />
            <label htmlFor="account-notice" className="text-sm leading-relaxed text-slate-700">
              I have read the{' '}
              <Link to="/privacy" className={LINK_CLASS}>
                privacy notice
              </Link>
            </label>
          </div>
        )}
        <NoticeArea notice={request.notice} busy={busy} />
        <Button type="submit" disabled={busy} className="w-full sm:w-auto">
          {submitLabel}
        </Button>
      </form>

      {mode === 'sign-in' && (
        <>
          <Button variant="ghost" onClick={() => setMode('forgot')} disabled={busy} className="-mx-2 px-2">
            Forgot your password?
          </Button>
          <div className="border-t border-slate-100 pt-4">
            <p className="text-sm text-slate-600">New here?</p>
            <Button variant="secondary" onClick={() => setMode('sign-up')} disabled={busy} className="mt-2 w-full sm:w-auto">
              Create an account
            </Button>
          </div>
        </>
      )}
      {mode === 'sign-up' && (
        <div className="border-t border-slate-100 pt-4">
          <p className="text-sm text-slate-600">Already have an account?</p>
          <Button variant="secondary" onClick={() => setMode('sign-in')} disabled={busy} className="mt-2 w-full sm:w-auto">
            Sign in instead
          </Button>
        </div>
      )}
      {mode === 'forgot' && (
        <Button variant="ghost" onClick={() => setMode('sign-in')} disabled={busy} className="-mx-2 px-2">
          Back to sign in
        </Button>
      )}
    </Step>
  )
}

// --- Signed in, address not verified -----------------------------------------------------------------------------

function VerifyPanel({ state }: { state: SessionState }) {
  const seconds = useResendCountdown(state)
  const request = useRequest()
  const busy = request.busy !== null
  const notice: Notice | null =
    request.notice ??
    (state.verificationSending
      ? { tone: 'info', text: 'Sending the email…' }
      : state.verificationError
        ? { tone: 'error', text: state.verificationError }
        : null)

  const verified = () =>
    request.run('verified', 'verify', async () => {
      const ok = await refreshVerification()
      return ok ? null : { tone: 'error', text: MESSAGES.notVerifiedYet }
    })
  const resend = () =>
    request.run('resend', 'send-email', async () => {
      const sent = await resendVerification()
      return sent ? { tone: 'info', text: 'Email sent. It can take a few minutes to arrive.' } : null
    })
  const different = () =>
    request.run('different', 'sign-out', async () => {
      clearDraft()
      draft.mode = 'sign-up'
      await signOut()
    })

  const resendLabel = request.busy === 'resend' || state.verificationSending ? 'Sending…' : seconds > 0 ? `Resend email in ${seconds} s` : 'Resend email'

  return (
    <Step title="Verify your email" icon="mail">
      <div>
        <p className="text-slate-700">
          Check your inbox at <strong className="break-all font-semibold text-slate-900">{state.user?.email}</strong>. Open the link in our email, then
          come back here and tap “I’ve verified”.
        </p>
        <p className="mt-2 text-sm text-slate-600">No email after a few minutes? Check your spam folder, or send it again.</p>
      </div>
      <NoticeArea notice={notice} busy={busy} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void verified()} disabled={busy} className="w-full sm:w-auto">
          {request.busy === 'verified' ? 'Checking…' : 'I’ve verified'}
        </Button>
        <Button variant="secondary" onClick={() => void resend()} disabled={busy || state.verificationSending || seconds > 0} className="w-full sm:w-auto">
          {resendLabel}
        </Button>
      </div>
      <Button variant="ghost" onClick={() => void different()} disabled={busy} className="-mx-2 px-2">
        Use a different email
      </Button>
    </Step>
  )
}

// --- Verified: setting up and ready ------------------------------------------------------------------------------

function SettingUpPanel() {
  return (
    <Step title="Setting up your account" icon="clock" busy>
      <p role="status" className="text-slate-700">
        This takes a moment…
      </p>
    </Step>
  )
}

function SetupFailedPanel({ message }: { message: string }) {
  const request = useRequest()
  const busy = request.busy !== null
  return (
    <Step title="Setting up your account" icon="alert" tone="bad">
      <NoticeArea notice={request.notice ?? { tone: 'error', text: message }} busy={busy} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void request.run('retry', 'setup', retrySetup)} disabled={busy} className="w-full sm:w-auto">
          {request.busy === 'retry' ? 'Trying again…' : 'Try again'}
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            void request.run('sign-out', 'sign-out', async () => {
              clearDraft()
              await signOut()
            })
          }
          disabled={busy}
          className="w-full sm:w-auto"
        >
          Sign out
        </Button>
      </div>
    </Step>
  )
}

function ReadyPanel({ email }: { email: string | null }) {
  const request = useRequest()
  const busy = request.busy !== null
  return (
    <Step title="Your account is ready" icon="checkCircle" tone="good">
      <p className="text-slate-700">
        Signed in as <strong className="break-all font-semibold text-slate-900">{email}</strong>
      </p>
      <ButtonLink to="/workspace" className="w-full sm:w-auto">
        Open my workspace
      </ButtonLink>
      <p className="text-sm leading-relaxed text-slate-600">What you’ve saved on this device stays here. It isn’t uploaded to your account.</p>
      <NoticeArea notice={request.notice} busy={busy} />
      <Button
        variant="secondary"
        onClick={() =>
          void request.run('sign-out', 'sign-out', async () => {
            clearDraft()
            await signOut()
          })
        }
        disabled={busy}
        className="w-full sm:w-auto"
      >
        {busy ? 'Signing out…' : 'Sign out'}
      </Button>
    </Step>
  )
}

function MessagePanel({ title, text, busy }: { title: string; text: string; busy?: boolean }) {
  return (
    <Step title={title} busy={busy}>
      <p role="status" className="text-slate-700">
        {text}
      </p>
    </Step>
  )
}

// --- The page ----------------------------------------------------------------------------------------------------

export function AccountPage() {
  const state = useSession()
  const root = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  // A page to come back to after signing in, e.g. the university someone was saving (PRD §19.2); else the dashboard.
  const [params] = useSearchParams()
  const next = safeNextPath(params.get(NEXT_PARAM)) ?? '/workspace'

  useEffect(() => {
    startSession()
  }, [])

  // The email typed in the signed-out form is kept only until someone is signed in (plan §7: nothing held in memory
  // outlives the account it belongs to).
  const uid = state.user?.uid ?? null
  useEffect(() => {
    if (uid !== null) clearDraft()
  }, [uid])

  // When the step changes because of something done here (signed in, verified, signed out…), move focus to the new
  // step's heading so keyboard and screen-reader users continue from there. Not while the page first finds out
  // where things stand: focus then stays where the page put it. An account that becomes ready because of something
  // done here goes on to the dashboard (PRD §5.3 step 10), or back to the page in ?next=; one that was already ready
  // stays on this page.
  const previous = useRef(state.status)
  const settled = useRef(false)
  useEffect(() => {
    const before = previous.current
    previous.current = state.status
    if (before === state.status) return
    const wasSettled = settled.current
    if (state.status !== 'loading' && state.status !== 'setting-up') settled.current = true
    if (!wasSettled) return
    if (state.status === 'ready') navigate(next)
    else root.current?.querySelector<HTMLElement>('[data-step-heading]')?.focus()
  }, [state.status, navigate, next])

  // Everything shown is tied to the account: a different account starts from a fresh panel.
  const accountKey = state.user?.uid ?? 'none'

  return (
    <div ref={root} className="space-y-5">
      <PageHeader title="Account" />
      <Callout tone="warn" icon="alert">
        {PREVIEW_NOTICE}
      </Callout>

      {state.status === 'loading' && <MessagePanel title="Checking your account" text="One moment…" busy />}
      {state.status === 'unavailable' && <MessagePanel title="Accounts unavailable" text={MESSAGES.unavailable} />}
      {state.status === 'signed-out' && <SignedOutPanel />}
      {state.status === 'unverified' && <VerifyPanel key={accountKey} state={state} />}
      {state.status === 'setting-up' && <SettingUpPanel />}
      {state.status === 'setup-failed' && <SetupFailedPanel key={accountKey} message={state.setupMessage ?? MESSAGES.setupFailed} />}
      {state.status === 'ready' && <ReadyPanel key={accountKey} email={state.user?.email ?? null} />}

      <p className="text-sm text-slate-600">
        <Link to="/privacy" className={LINK_CLASS}>
          Privacy notice
        </Link>{' '}
        (draft)
      </p>
    </div>
  )
}
