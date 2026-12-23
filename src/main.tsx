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

// Une page ouverte avant une mise à jour cherche d'anciens fichiers : on recharge, une seule fois.
window.addEventListener('vite:preloadError', (e) => {
  try {
    if (Date.now() - Number(sessionStorage.getItem('site-bde:recharge') ?? 0) < 10_000) return
    sessionStorage.setItem('site-bde:recharge', String(Date.now()))
  } catch {
    return
  }
  e.preventDefault()
  location.reload()
})

const routeur = createBrowserRouter(routes, { basename: import.meta.env.BASE_URL })

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <FournisseurSite>
      <RouterProvider router={routeur} />
    </FournisseurSite>
  </StrictMode>,
)
