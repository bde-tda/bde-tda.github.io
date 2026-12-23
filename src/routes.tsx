import type { RouteObject } from 'react-router'
import { Cadre } from './composants/Cadre.tsx'
import { CadreBde } from './composants/CadreBde.tsx'
import { Accueil } from './pages/Accueil.tsx'
import { Boutique } from './pages/Boutique.tsx'
import { Donnees } from './pages/Donnees.tsx'
import { Envois, Presentation } from './pages/PagesDemo.tsx'
import { Erreur, Introuvable } from './pages/Introuvable.tsx'
import { Matchs } from './pages/Matchs.tsx'
import { PageVente } from './pages/PageVente.tsx'
import { PageTournoi } from './pages/PageTournoi.tsx'
import { Tournois } from './pages/Tournois.tsx'
import { Aujourdhui } from './pages/bde/Aujourdhui.tsx'
import { ReglagesBde } from './pages/bde/ReglagesBde.tsx'
import { TournoisBde, VentesBde } from './pages/bde/Listes.tsx'

// L'adresse /school-cup est réservée pour plus tard : ne pas la donner à une autre page.
// Une nouvelle page fixe s'ajoute aussi dans scripts/pages-statiques.mjs.
export const routes: RouteObject[] = [
  {
    element: <Cadre />,
    errorElement: <Erreur />,
    children: [
      { path: '/', element: <Accueil /> },
      { path: '/matchs', element: <Matchs /> },
      { path: '/tournois', element: <Tournois /> },
      { path: '/tournois/:slug', element: <PageTournoi /> },
      { path: '/boutique', element: <Boutique /> },
      { path: '/pulls', element: <PageVente slug="pulls" /> },
      { path: '/vente/:slug', element: <PageVente /> },
      { path: '/donnees', element: <Donnees /> },
      { path: '/envois', element: <Envois /> },
      { path: '/presentation', element: <Presentation /> },
      { path: '*', element: <Introuvable /> },
    ],
  },
  {
    path: '/bde',
    element: <CadreBde />,
    errorElement: <Erreur />,
    children: [
      { index: true, element: <Aujourdhui /> },
      { path: 'tournois', element: <TournoisBde /> },
      { path: 'ventes', element: <VentesBde /> },
      { path: 'reglages', element: <ReglagesBde /> },
    ],
  },
]
