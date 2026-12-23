import type { RouteObject } from 'react-router'
import { Cadre } from './composants/Cadre.tsx'
import { CadreBde } from './composants/CadreBde.tsx'
import { Accueil } from './pages/Accueil.tsx'
import { Boutique } from './pages/Boutique.tsx'
import { Donnees } from './pages/Donnees.tsx'
import { Commande } from './pages/Commande.tsx'
import { Envois } from './pages/Envois.tsx'
import { Presentation } from './pages/PagesDemo.tsx'
import { Erreur, Introuvable } from './pages/Introuvable.tsx'
import { Matchs } from './pages/Matchs.tsx'
import { PageVente } from './pages/PageVente.tsx'
import { Inscription } from './pages/Inscription.tsx'
import { MonEquipe } from './pages/MonEquipe.tsx'
import { PageEquipe } from './pages/PageEquipe.tsx'
import { PageTournoi } from './pages/PageTournoi.tsx'
import { Tournois } from './pages/Tournois.tsx'
import { Aujourdhui } from './pages/bde/Aujourdhui.tsx'
import { Deplacer } from './pages/bde/Deplacer.tsx'
import { Feuille } from './pages/bde/Feuille.tsx'
import { ReglagesBde } from './pages/bde/ReglagesBde.tsx'
import { TournoisBde, VentesBde } from './pages/bde/Listes.tsx'
import { Imprimer } from './pages/bde/evenements/Imprimer.tsx'
import { NouvelEvenement } from './pages/bde/evenements/ReglagesEvenement.tsx'
import { Score } from './pages/bde/Score.tsx'
import { VenteBde } from './pages/bde/ventes/VenteBde.tsx'
import { NouveauTournoi, TournoiBde } from './pages/bde/TournoiBde.tsx'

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
      { path: '/tournois/:slug/inscription', element: <Inscription /> },
      { path: '/tournois/:slug/equipe/:id', element: <PageEquipe /> },
      { path: '/tournois/:slug/:onglet?', element: <PageTournoi /> },
      { path: '/mon-equipe', element: <MonEquipe /> },
      { path: '/boutique', element: <Boutique /> },
      { path: '/pulls', element: <PageVente slug="pulls" /> },
      { path: '/commande', element: <Commande /> },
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
      { path: 'score/:id', element: <Score /> },
      { path: 'match/:id', element: <Deplacer /> },
      { path: 'feuille', element: <Feuille /> },
      { path: 'tournois', element: <TournoisBde /> },
      { path: 'tournois/nouveau', element: <NouveauTournoi /> },
      { path: 'tournois/:id/:onglet?', element: <TournoiBde /> },
      { path: 'ventes', element: <VentesBde /> },
      { path: 'ventes/nouveau', element: <NouvelEvenement /> },
      { path: 'ventes/:id/imprimer/:quoi', element: <Imprimer /> },
      { path: 'ventes/:id/:onglet?', element: <VenteBde /> },
      { path: 'reglages', element: <ReglagesBde /> },
      { path: '*', element: <Introuvable /> },
    ],
  },
]
