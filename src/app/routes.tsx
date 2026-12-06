import type { RouteObject } from 'react-router'
import { AboutPage } from '../pages/AboutPage'
import { BenefitsPage } from '../pages/BenefitsPage'
import { DocumentsPage } from '../pages/DocumentsPage'
import { EligibilityPage } from '../pages/EligibilityPage'
import { FaqPage, GlossaryPage } from '../pages/FaqPage'
import { HomePage } from '../pages/HomePage'
import { JourneyPage, StagePage } from '../pages/JourneyPage'
import { MorePage } from '../pages/MorePage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { ProgramsPage } from '../pages/ProgramsPage'
import { SettingsPage } from '../pages/SettingsPage'
import { SourcesPage } from '../pages/SourcesPage'
import { TimelinePage } from '../pages/TimelinePage'
import { Root } from './Root'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Root />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'journey', element: <JourneyPage /> },
      { path: 'journey/:stageId', element: <StagePage /> },
      { path: 'eligibility', element: <EligibilityPage /> },
      { path: 'documents', element: <DocumentsPage /> },
      { path: 'timeline', element: <TimelinePage /> },
      { path: 'programs', element: <ProgramsPage /> },
      { path: 'benefits', element: <BenefitsPage /> },
      { path: 'faq', element: <FaqPage /> },
      { path: 'glossary', element: <GlossaryPage /> },
      { path: 'sources', element: <SourcesPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'more', element: <MorePage /> },
      { path: 'about', element: <AboutPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
