import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { useSite } from '../site.tsx'
import { outilsDemo } from '../stockage/index.ts'
import { BandeauDemo } from './BandeauDemo.tsx'
import { Icone, type NomIcone } from './Motifs.tsx'

export const Logo = ({ taille }: { taille: number }) => (
  <img src={`${import.meta.env.BASE_URL}img/logo-${taille > 88 ? 512 : 176}.webp`} width={taille} height={taille} alt="" />
)

interface Lien {
  vers: string
  texte: string
  icone: NomIcone
  exact?: boolean
  /** Autres adresses qui allument cet onglet. */
  aussi?: string[]
}

export function Menu({ liens, nom }: { liens: Lien[]; nom: string }) {
  const { pathname } = useLocation()
  return (
    <nav className="menu" aria-label={nom}>
      {liens.map((l) => (
        <NavLink
          key={l.vers} to={l.vers} end={l.exact ?? false}
          className={({ isActive }) => (isActive || `${l.vers}/` === pathname || l.aussi?.some((a) => pathname.startsWith(a)) ? 'active' : undefined)}
        >
          <Icone nom={l.icone} />
          <span>{l.texte}</span>
        </NavLink>
      ))}
    </nav>
  )
}

export function Cadre() {
  const { reglages, ventes } = useSite()
  const accueil = useLocation().pathname === '/'
  const { tournois } = reglages.parties
  // Une partie coupée disparaît du menu. La Boutique n'existe que s'il y a quelque chose à voir.
  const liens: Lien[] = [
    { vers: '/', texte: 'Accueil', icone: 'accueil' as const, exact: true },
    ...(tournois ? [{ vers: '/matchs', texte: 'Matchs', icone: 'matchs' as const }, { vers: '/tournois', texte: 'Tournois', icone: 'tournois' as const, aussi: ['/mon-equipe'] }] : []),
    ...(ventes.length > 0 ? [{ vers: '/boutique', texte: 'Boutique', icone: 'boutique' as const, aussi: ['/pulls', '/vente'] }] : []),
  ]
  return (
    <div className="site">
      <a className="evitement" href="#contenu">Aller au contenu</a>
      <BandeauDemo />
      <header className={accueil ? 'entete accueil' : 'entete'}>
        <div className="entete-rang">
          <Link to="/" className="marque" aria-label={`BDE ${reglages.nomBde}, accueil`}>
            <Logo taille={104} />
          </Link>
          <Menu liens={liens} nom="Menu du site" />
        </div>
      </header>
      <main id="contenu" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="pied">
        <div className="pied-rang">
          <p className="pied-bde"><Logo taille={64} /><span><strong>BDE {reglages.nomBde}</strong><br />Mandat {reglages.mandat}</span></p>
          <p><strong>Où nous trouver</strong><br />{reglages.ouNousTrouver}</p>
          <p className="pied-liens">
            {tournois && <Link to="/mon-equipe">J'ai un code d'équipe</Link>}
            <Link to="/donnees">Mentions légales et données</Link>
            {outilsDemo && <Link to="/bde">Voir l'espace BDE (démo)</Link>}
          </p>
        </div>
      </footer>
      {/* Première page ouverte : sa clé est toujours « default », donc on prend l'adresse pour ne pas reprendre la position d'une autre page. */}
      <ScrollRestoration getKey={(l) => (l.key === 'default' ? l.pathname : l.key)} />
    </div>
  )
}
