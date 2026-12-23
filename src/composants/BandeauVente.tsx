import { Link, NavLink } from 'react-router'
import { jourLong } from '../domaine/dates.ts'
import { etatVente, prixLisible } from '../domaine/etats.ts'
import type { Vente } from '../domaine/types.ts'
import { useSite } from '../site.tsx'
import { DessinPull, Motif } from './Motifs.tsx'
import { useFichier } from './Pull.tsx'

export const adresseVente = (v: Vente) => (v.genre === 'pulls' ? '/pulls' : `/vente/${v.slug}`)

function prixDe(v: Vente): string {
  const prix = v.produits.flatMap((p) => (p.prix === null ? [] : [p.prix]))
  if (prix.length === 0) return ''
  return `${new Set(prix).size > 1 ? 'Dès ' : ''}${prixLisible(Math.min(...prix))}`
}

/** Les pulls en grand, tout en haut de l'accueil. */
export function Vedette({ v }: { v: Vente }) {
  const p = v.produits[0]!
  const photo = useFichier(p.photos[0] ?? null)
  const teintes = p.couleurs.length > 0 ? p.couleurs.slice(0, 2).map((c) => c.teinte) : ['#6b2fb3']
  return (
    <section className="vedette">
      <div className="vedette-image">
        {photo ? <img src={photo} alt="Le pull du lycée" /> : teintes.toReversed().map((t) => <DessinPull key={t} teinte={t} />)}
      </div>
      <div className="vedette-texte">
        <h1>{v.nom}</h1>
        <p><b>{prixDe(v)}</b><span>Jusqu'au {jourLong(v.finVente)}</span></p>
        <Link className="bouton fleche" to={adresseVente(v)}>Réserver mon pull</Link>
      </div>
    </section>
  )
}

/** Pour passer d'une vente à l'autre, quand il y en a plusieurs. */
export function OngletsVentes() {
  const { ventes } = useSite()
  if (ventes.length < 2) return null
  return <nav className="onglets onglets-ventes" aria-label="La boutique">{ventes.map((v) => <NavLink key={v.id} to={adresseVente(v)}>{v.nom}</NavLink>)}</nav>
}

function CarteVente({ v }: { v: Vente }) {
  const { aujourdhui } = useSite()
  const pull = v.genre === 'pulls' ? v.produits[0] : undefined
  const image = useFichier(v.image ?? pull?.photos[0] ?? null)
  return (
    <li className={`carte-vente couleur-${v.couleur}`}>
      <span className="carte-image">
        {image ? <img src={image} alt="" /> : pull ? <DessinPull teinte={pull.couleurs[0]?.teinte ?? '#6b2fb3'} /> : <Motif motif={v.motif} />}
      </span>
      <span className="carte-texte">
        <Link to={adresseVente(v)}>{v.nom}</Link>
        <b>{prixDe(v)}</b>
        <small>{etatVente(v, aujourdhui) === 'ouverte' ? `Réserve jusqu'au ${jourLong(v.finVente)}` : 'Réservations fermées'}</small>
      </span>
    </li>
  )
}

export const CartesVentes = ({ ventes }: { ventes: Vente[] }) => <ul className="cartes-ventes">{ventes.map((v) => <CarteVente key={v.id} v={v} />)}</ul>
