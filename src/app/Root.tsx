import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { Layout } from '../components/Layout'
import { APP_NAME } from '../content/config'
import { titleFor } from './nav'

function TitleSync() {
  const { pathname } = useLocation()
  useEffect(() => {
    const title = titleFor(pathname)
    document.title = title ? `${title} · ${APP_NAME}` : APP_NAME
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
