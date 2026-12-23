import type { RouteObject } from 'react-router'
import { Cadre } from './composants/Cadre.tsx'
import { Accueil } from './pages/Accueil.tsx'
import { Boutique } from './pages/Boutique.tsx'
import { Donnees } from './pages/Donnees.tsx'
import { Commande } from './pages/Commande.tsx'
import { Erreur, Introuvable } from './pages/Introuvable.tsx'
import { Matchs } from './pages/Matchs.tsx'
import { PageVente } from './pages/PageVente.tsx'
import { Inscription } from './pages/Inscription.tsx'
import { MonEquipe } from './pages/MonEquipe.tsx'
import { PageEquipe } from './pages/PageEquipe.tsx'
import { PageTournoi } from './pages/PageTournoi.tsx'
import { Tournois } from './pages/Tournois.tsx'

type PagesBde = typeof import('./pages/bde/index.ts')
/** Une page de l'espace BDE, téléchargée au premier passage. */
const bde = (nom: keyof PagesBde) => async () => ({ Component: (await import('./pages/bde/index.ts'))[nom] })
const Attente = () => <p className="panne" role="status">Chargement…</p>

// L'adresse /school-cup est réservée pour plus tard : ne pas la donner à une autre page.
// Une nouvelle page fixe s'ajoute aussi dans scripts/pages-statiques.mjs.
export const routes: RouteObject[] = [
  {
    element: <Cadre />,
    HydrateFallback: Attente,
    errorElement: <Erreur />,
    children: [
      { path: '/', element: <Accueil /> },
      { path: '/matchs', element: <Matchs /> },
      { path: '/tournois', element: <Tournois /> },
      { path: '/tournois/:slug/inscription', element: <Inscription /> },
      { path: '/tournois/:slug/equipe/:id', element: <PageEquipe /> },
      { path: '/tournois/:slug/:onglet?', element: <PageTournoi /> },
      { path: '/mon-equipe', element: <MonEquipe /> },
      { path: '/boutique', element: <Boutique /> },
      { path: '/pulls', element: <PageVente slug="pulls" /> },
      { path: '/commande', element: <Commande /> },
      { path: '/vente/:slug', element: <PageVente /> },
      { path: '/donnees', element: <Donnees /> },
      { path: '/envois', lazy: async () => ({ Component: (await import('./pages/Envois.tsx')).Envois }) },
      { path: '/presentation', lazy: async () => ({ Component: (await import('./pages/Presentation.tsx')).Presentation }) },
      { path: '*', element: <Introuvable /> },
    ],
  },
  {
    path: '/bde',
    lazy: bde('CadreBde'),
    HydrateFallback: Attente,
    errorElement: <Erreur />,
    children: [
      { index: true, lazy: bde('Aujourdhui') },
      { path: 'score/:id', lazy: bde('Score') },
      { path: 'match/:id', lazy: bde('Deplacer') },
      { path: 'feuille', lazy: bde('Feuille') },
      { path: 'tournois', lazy: bde('TournoisBde') },
      { path: 'tournois/nouveau', lazy: bde('NouveauTournoi') },
      { path: 'tournois/:id/:onglet?', lazy: bde('TournoiBde') },
      { path: 'ventes', lazy: bde('VentesBde') },
      { path: 'ventes/nouveau', lazy: bde('NouvelEvenement') },
      { path: 'ventes/:id/imprimer/:quoi', lazy: bde('Imprimer') },
      { path: 'ventes/:id/:onglet?', lazy: bde('VenteBde') },
      { path: 'reglages', lazy: bde('ReglagesBde') },
      { path: '*', element: <Introuvable /> },
    ],
  },
]
