import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { Layout } from '../legacy/components/Layout'

const TITLES: Record<string, string> = {
  '/': 'Home',
  '/journey': 'Your journey',
  '/eligibility': 'Eligibility check',
  '/documents': 'Document checklist',
  '/timeline': 'Timeline',
  '/programs': 'Tracks & universities',
  '/benefits': 'Benefits',
  '/faq': 'FAQ',
  '/glossary': 'Glossary',
  '/sources': 'Sources',
  '/settings': 'Settings',
  '/more': 'More',
  '/about': 'About',
}

function TitleSync() {
  const { pathname } = useLocation()
  useEffect(() => {
    const key = pathname.startsWith('/journey/') ? '/journey' : pathname
    const title = TITLES[key]
    document.title = title ? `${title} · GKS Applicant OS` : 'GKS Applicant OS'
  }, [pathname])
  return null
}

export function Root() {
  return (
    <>
      <TitleSync />
      <Layout />
    </>
  )
}

