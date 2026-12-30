import { Navigate, type RouteObject } from 'react-router'
import { ErrorPage } from '../pages/ErrorPage'
import { HomePage } from '../pages/HomePage'
import { LoadingPage } from '../pages/LoadingPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { SectionPage } from '../pages/SectionPage'
import { StartPage } from '../pages/StartPage'
import { Root } from './Root'

/** Addresses used by the first version of the app, kept working for bookmarks and installed shortcuts. */
const REDIRECTS: Record<string, string> = {
  journey: '/start',
  'journey/:stageId': '/start',
  programs: '/tracks',
  benefits: '/gks-101#benefits',
  faq: '/gks-101',
  glossary: '/gks-101#glossary',
}

/**
 * Home, Start Here and the section hubs load with the app; every other page is
 * a separate file fetched on first use (and cached for offline use), so the
 * first visit on a phone stays small.
 */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Root />,
    errorElement: <ErrorPage />,
    hydrateFallbackElement: <LoadingPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'start', element: <StartPage /> },
      { path: 'guide', element: <SectionPage id="guide" /> },
      { path: 'prepare', element: <SectionPage id="prepare" /> },
      { path: 'more', element: <SectionPage id="more" /> },
      { path: 'gks-101', lazy: () => import('../pages/Gks101Page').then((m) => ({ Component: m.Gks101Page })) },
      { path: 'eligibility', lazy: () => import('../pages/EligibilityPage').then((m) => ({ Component: m.EligibilityPage })) },
      { path: 'tracks', lazy: () => import('../pages/TracksPage').then((m) => ({ Component: m.TracksPage })) },
      { path: 'timeline', lazy: () => import('../pages/TimelinePage').then((m) => ({ Component: m.TimelinePage })) },
      { path: 'apply', lazy: () => import('../pages/ApplyPage').then((m) => ({ Component: m.ApplyPage })) },
      { path: 'after-selection', lazy: () => import('../pages/AfterSelectionPage').then((m) => ({ Component: m.AfterSelectionPage })) },
      { path: 'arrival', lazy: () => import('../pages/ArrivalPage').then((m) => ({ Component: m.ArrivalPage })) },
      { path: 'roadmap', lazy: () => import('../pages/RoadmapPage').then((m) => ({ Component: m.RoadmapPage })) },
      { path: 'checklist', lazy: () => import('../pages/ChecklistPage').then((m) => ({ Component: m.ChecklistPage })) },
      { path: 'documents', lazy: () => import('../pages/DocumentsPage').then((m) => ({ Component: m.DocumentsPage })) },
      { path: 'documents/:docId', lazy: () => import('../pages/DocumentPage').then((m) => ({ Component: m.DocumentPage })) },
      { path: 'writing', lazy: () => import('../pages/WritingPage').then((m) => ({ Component: m.WritingPage })) },
      { path: 'interview', lazy: () => import('../pages/InterviewPage').then((m) => ({ Component: m.InterviewPage })) },
      { path: 'expenses', lazy: () => import('../pages/ExpensesPage').then((m) => ({ Component: m.ExpensesPage })) },
      { path: 'universities', lazy: () => import('../pages/UniversitiesPage').then((m) => ({ Component: m.UniversitiesPage })) },
      { path: 'universities/:uniId', lazy: () => import('../pages/UniversityPage').then((m) => ({ Component: m.UniversityPage })) },
      { path: 'departments', lazy: () => import('../pages/DepartmentsPage').then((m) => ({ Component: m.DepartmentsPage })) },
      { path: 'contacts', lazy: () => import('../pages/ContactsPage').then((m) => ({ Component: m.ContactsPage })) },
      { path: 'updates', lazy: () => import('../pages/UpdatesPage').then((m) => ({ Component: m.UpdatesPage })) },
      { path: 'differences', lazy: () => import('../pages/DifferencesPage').then((m) => ({ Component: m.DifferencesPage })) },
      { path: 'sources', lazy: () => import('../pages/SourcesPage').then((m) => ({ Component: m.SourcesPage })) },
      { path: 'settings', lazy: () => import('../pages/SettingsPage').then((m) => ({ Component: m.SettingsPage })) },
      { path: 'about', lazy: () => import('../pages/AboutPage').then((m) => ({ Component: m.AboutPage })) },
      // Account features (Phase 2): only in builds with all four Firebase settings; otherwise these addresses fall to
      // "Page not found". The test is written out here on import.meta.env, the same as ACCOUNT_FEATURES in nav.ts,
      // and must stay that way: Vite puts the values in at build time, and the bundler then drops the dead branch
      // with its import() before splitting the bundle, so a build without the settings has no account files at all
      // (nothing for the service worker to precache). A constant imported from another file is folded only later,
      // after the account files have already been emitted.
      ...(import.meta.env.VITE_FIREBASE_API_KEY?.trim() &&
      import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() &&
      import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() &&
      import.meta.env.VITE_FIREBASE_APP_ID?.trim()
        ? [
            { path: 'account', lazy: () => import('../workspace/pages/AccountPage').then((m) => ({ Component: m.AccountPage })) },
            { path: 'privacy', lazy: () => import('../workspace/pages/PrivacyNoticePage').then((m) => ({ Component: m.PrivacyNoticePage })) },
            { path: 'workspace', lazy: () => import('../workspace/pages/DashboardPage').then((m) => ({ Component: m.DashboardPage })) },
            { path: 'workspace/profile', lazy: () => import('../workspace/pages/ProfilePage').then((m) => ({ Component: m.ProfilePage })) },
            { path: 'workspace/roadmap', lazy: () => import('../workspace/pages/MyRoadmapPage').then((m) => ({ Component: m.MyRoadmapPage })) },
            { path: 'workspace/tasks/:taskId', lazy: () => import('../workspace/pages/TaskPage').then((m) => ({ Component: m.TaskPage })) },
            {
              path: 'workspace/documents',
              lazy: () => import('../workspace/pages/MyDocumentsPage').then((m) => ({ Component: m.MyDocumentsPage })),
            },
            {
              path: 'workspace/documents/:documentId',
              lazy: () => import('../workspace/pages/DocumentPage').then((m) => ({ Component: m.DocumentPage })),
            },
            {
              path: 'workspace/deadlines',
              lazy: () => import('../workspace/pages/MyDeadlinesPage').then((m) => ({ Component: m.MyDeadlinesPage })),
            },
            {
              path: 'workspace/deadlines/:deadlineId',
              lazy: () => import('../workspace/pages/DeadlinePage').then((m) => ({ Component: m.DeadlinePage })),
            },
            {
              path: 'workspace/reminders',
              lazy: () => import('../workspace/pages/RemindersPage').then((m) => ({ Component: m.RemindersPage })),
            },
            {
              path: 'workspace/universities',
              lazy: () => import('../workspace/pages/MyUniversitiesPage').then((m) => ({ Component: m.MyUniversitiesPage })),
            },
          ]
        : []),
      ...Object.entries(REDIRECTS).map(([path, to]) => ({ path, element: <Navigate to={to} replace /> })),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
