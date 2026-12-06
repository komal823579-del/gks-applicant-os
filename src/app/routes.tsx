import type { RouteObject } from 'react-router'
import { AboutPage } from '../legacy/pages/AboutPage'
import { BenefitsPage } from '../legacy/pages/BenefitsPage'
import { DocumentsPage } from '../legacy/pages/DocumentsPage'
import { EligibilityPage } from '../legacy/pages/EligibilityPage'
import { FaqPage, GlossaryPage } from '../legacy/pages/FaqPage'
import { HomePage } from '../legacy/pages/HomePage'
import { JourneyPage, StagePage } from '../legacy/pages/JourneyPage'
import { MorePage } from '../legacy/pages/MorePage'
import { NotFoundPage } from '../legacy/pages/NotFoundPage'
import { ProgramsPage } from '../legacy/pages/ProgramsPage'
import { SettingsPage } from '../legacy/pages/SettingsPage'
import { SourcesPage } from '../legacy/pages/SourcesPage'
import { TimelinePage } from '../legacy/pages/TimelinePage'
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
