import '@fontsource/anton/latin-400.css'
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import './style.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { FournisseurSite } from './site.tsx'
import { routes } from './routes.tsx'

const routeur = createBrowserRouter(routes, { basename: import.meta.env.BASE_URL })

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <FournisseurSite>
      <RouterProvider router={routeur} />
    </FournisseurSite>
  </StrictMode>,
)
