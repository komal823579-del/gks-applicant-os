import { createBrowserRouter, RouterProvider } from 'react-router'
import { routes } from './routes'

/**
 * The app can be served from a sub-path (GitHub Pages: /gks-applicant-os/); Vite sets BASE_URL from BASE_PATH.
 * The trailing slash stays, so links to Home end in "/" and stay inside the service worker's scope (offline use).
 */
const router = createBrowserRouter(routes, { basename: import.meta.env.BASE_URL })

export function App() {
  return <RouterProvider router={router} />
}
