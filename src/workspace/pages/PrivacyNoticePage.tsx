import type { ReactNode } from 'react'
import { Fold, FoldAll } from '../../components/fold'
import { Badge, ExternalLink, PageHeader } from '../../components/ui'
import { CONTACT_EMAIL } from '../domain/account'
import { PRIVACY_NOTICE_VERSION } from '../domain/profile'

/**
 * Draft privacy notice for accounts (docs/phase-2/stage-1-plan.md §1, §5, §7). Every statement must stay true of
 * what the code does; change it together with the code. The version is recorded on each profile when it is created.
 */

export const FIREBASE_PRIVACY_URL = 'https://firebase.google.com/support/privacy'

function Points({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">{children}</ul>
}

function Mail() {
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className="break-all font-medium text-brand-700 underline underline-offset-2">
      {CONTACT_EMAIL}
    </a>
  )
}

export function PrivacyNoticePage() {
  return (
    <div className="space-y-3">
      <PageHeader
        title="Privacy notice"
        back={{ to: '/account', label: 'Account' }}
        meta={
          <>
            <Badge tone="warn">Draft</Badge>
            <span>Version {PRIVACY_NOTICE_VERSION}</span>
          </>
        }
        intro="How accounts in GKS Applicant OS handle your information. Accounts are in preview, and this notice may change."
      />
      <FoldAll />

      <Fold id="collect" icon="clipboard" title="What we collect" hint="Your email address, and the plans you choose to add">
        <Points>
          <li>Your email address, to sign you in and send you account emails.</li>
          <li>
            Your password goes straight to Firebase Authentication, Google’s sign-in service, which checks it. The app doesn’t store it, and we can’t see
            it.
          </li>
          <li>
            A profile record for your account. Its planning details start empty, and each is optional. You fill them in on My profile and can change
            them any time: name to show, citizenship, country you live in, time zone, programme (GKS-U or GKS-G), GKS year, degree level, current or
            latest education, whether you’re still studying, field of study, language to study in, your stage, track, and when you started preparing.
            The record also has an app language, which stays empty while English is the only one.
          </li>
          <li>When your profile was created and last changed (the server’s clock), and the version of this notice in force when your account was set up.</li>
          <li>
            Universities and departments you save on My universities, each with the status, priority and private note you give it, the GKS year of the
            university information it was saved from, and when you saved and last changed it.
          </li>
          <li>
            Your roadmap, if you create one: the planning details it was made for (programme, GKS year, degree level, track and citizenship), and its
            tasks. Each task holds the checklist item it came from or the title and description you wrote, and the status, priority, dates, reason and
            private note you give it, with when it was created, changed, completed or archived.
          </li>
          <li>
            Documents you track on My documents: each one’s name (from the Document Guide, or one you write), and the label, status, issuing authority,
            issue and expiry dates, translation, authentication and originals-and-copies progress, reason and private note you give it, with when it was
            added, changed or archived. Never a file, scan or document number.
          </li>
          <li>
            Deadlines and milestones on My deadlines: official dates you add from the app’s timeline, with their source and whom they apply to, and your
            own, each with its title, description, date, time and time zone, what it is linked to, its status and whether it reminds you.
          </li>
          <li>
            Your reminder settings, and a record of each reminder the app has shown you: its kind, the date and the task, deadline or document it is
            about, and when you read or dismissed it. The record holds no titles or notes.
          </li>
          <li>Firebase Authentication also records when your account was created, when you last signed in, and whether your email address is verified.</li>
          <li>Google says Firebase Authentication also uses your IP address and browser details (the user agent), to protect sign-up and sign-in from abuse.</li>
        </Points>
      </Fold>

      <Fold id="never" icon="shield" title="What we never ask for" hint="No ID numbers, address, grades or files">
        <p className="text-sm leading-relaxed text-slate-700">
          Accounts never ask for your date of birth, passport or ID numbers, home address or grades, and you can’t upload documents: My documents keeps
          names, statuses and dates only, never files, scans or document numbers. Planning your application doesn’t need them, and what the app never
          holds can’t leak from it. Please don’t type them into the app, notes included.
        </p>
      </Fold>

      <Fold id="why" icon="helpCircle" title="Why" hint="To sign you in and keep your account yours">
        <Points>
          <li>To create your account, sign you in and keep you signed in.</li>
          <li>To send the two kinds of account email below.</li>
          <li>
            To show your profile, saved universities, roadmap, documents and deadlines on any device where you sign in, and to keep them private to you.
          </li>
          <li>To show reminders inside the app, as your reminder settings say.</li>
        </Points>
      </Fold>

      <Fold id="where" icon="layers" title="Where it is stored" hint="With Google Firebase; profiles in Mumbai">
        <Points>
          <li>
            Your sign-in details are handled by Firebase Authentication, a Google service. Google says Firebase Authentication “processes data
            exclusively in the United States”.
          </li>
          <li>
            Your profile, saved universities, roadmap, documents, deadlines and reminder records are stored in Cloud Firestore, Google’s database, in the
            Mumbai region (asia-south1).
          </li>
          <li>Google says both services encrypt data in transit and at rest.</li>
        </Points>
        <p className="text-sm">
          <ExternalLink href={FIREBASE_PRIVACY_URL}>Google’s Firebase privacy page</ExternalLink>
        </p>
      </Fold>

      <Fold id="access" icon="checkCircle" title="Who can see it" hint="Only you, through the app">
        <Points>
          <li>
            Through the app, only you. Google’s servers check every request: your records can be read or changed only by your own signed-in account,
            once its email address is verified.
          </li>
          <li>The app has no admin screen, so no one else can open your records through it.</li>
          <li>
            The person who runs this app can technically reach records through Google’s Firebase console, for maintenance such as removing test accounts.
            It is not used to browse records.
          </li>
        </Points>
      </Fold>

      <Fold id="emails" icon="mail" title="Emails we send" hint="Verification and password reset only">
        <p className="text-sm leading-relaxed text-slate-700">
          Only two kinds: a link to verify your email address, and a password reset link when you ask for one. Firebase sends them for us. No newsletters
          or marketing. Reminders appear only inside the app: there are no reminder emails or phone notifications.
        </p>
      </Fold>

      <Fold id="tracking" icon="xCircle" title="No analytics or advertising" hint="No analytics, advertising or tracking tools">
        <Points>
          <li>The account features use no analytics, advertising or tracking tools. We don’t sell your information.</li>
          <li>
            Firebase’s own code notes in this browser which Firebase versions the app uses, and on which days, and sends that to Google. It holds no email
            address or profile details.
          </li>
        </Points>
      </Fold>

      <Fold id="device" icon="phone" title="On this device" hint="Your saved progress stays here">
        <Points>
          <li>
            What the app saves on this device without an account (your choices, progress marks, writing drafts, interview notes and expense plan) stays
            there. Creating an account, signing in or signing out doesn’t upload, change or delete it.
          </li>
          <li>To keep you signed in, Firebase stores your sign-in session, with your email address, in this browser until you sign out.</li>
          <li>
            Your account records aren’t saved on this device: what the app reads from your account is kept in memory only while the app is open.
          </li>
          <li>
            Progress marks you made on this device in the Roadmap and Master Checklist aren’t copied into your account roadmap, which starts fresh.
          </li>
          <li>
            While you’re signed in, the app also keeps a marker in this browser that says so (just “1”, with no email address or other details), so the top
            bar can show “My workspace”. It is removed when you sign out.
          </li>
          <li>
            Answers you gave in Start here on this device go into your profile only if you tap “Use these answers”, and only into details that are
            still empty. The answers on this device stay as they are.
          </li>
        </Points>
      </Fold>

      <Fold id="delete" icon="trash" title="Deleting your account" hint="Email us until you can do it in the app">
        <Points>
          <li>
            Deleting your account in the app comes in a later update. Until then, email <Mail /> and we will delete your account and everything kept in
            it.
          </li>
          <li>
            Google says that after an account is deleted, Firebase Authentication removes its data from live and backup systems within 180 days, and that it
            keeps logged IP addresses for a few weeks.
          </li>
          <li>Accounts made during the preview may be deleted.</li>
        </Points>
      </Fold>

      <Fold id="changes" icon="info" title="Changes to this notice" hint="This is a draft">
        <p className="text-sm leading-relaxed text-slate-700">
          This notice may change before accounts leave the preview. The version at the top shows which one you’re reading, and your profile records the
          version in force when your account was set up.
        </p>
      </Fold>

      <p className="pt-2 text-sm text-slate-700">
        Questions about this notice: <Mail />
      </p>
    </div>
  )
}
