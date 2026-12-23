import { Link, Outlet, ScrollRestoration } from 'react-router'
import { useSite } from '../site.tsx'
import { BandeauDemo } from './BandeauDemo.tsx'
import { Logo, Menu } from './Cadre.tsx'

const LIENS = [
  { vers: '/bde', texte: "Aujourd'hui", icone: 'accueil' as const, exact: true },
  { vers: '/bde/tournois', texte: 'Tournois', icone: 'tournois' as const },
  { vers: '/bde/ventes', texte: 'Ventes', icone: 'boutique' as const },
  { vers: '/bde/reglages', texte: 'Réglages', icone: 'reglages' as const },
]

export function CadreBde() {
  const { reglages } = useSite()
  return (
    <div className="site bde">
      <BandeauDemo />
      <header className="entete">
        <div className="entete-rang">
          <Link to="/bde" className="marque"><Logo taille={44} /><span>Espace BDE</span></Link>
          <Menu liens={LIENS} nom="Menu de l'espace BDE" />
          <Link to="/" className="retour-site" aria-label={`Revenir au site du BDE ${reglages.nomBde}`}>Voir le site</Link>
        </div>
      </header>
      <main id="contenu"><Outlet /></main>
      {/* Première page ouverte : sa clé est toujours « default », donc on prend l'adresse pour ne pas reprendre la position d'une autre page. */}
      <ScrollRestoration getKey={(l) => (l.key === 'default' ? l.pathname : l.key)} />
    </div>
  )
}
