import { Link } from 'react-router'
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

function CarteVente({ v }: { v: Vente }) {
  const { aujourdhui } = useSite()
  const pull = v.genre === 'pulls' ? v.produits[0] : undefined
  const image = useFichier(v.image ?? pull?.photos[0] ?? null)
  return (
    <li className={`carte-vente couleur-${v.couleur}`}>
      <span className="carte-image">
        {image ? <img src={image} alt="" /> : pull ? <DessinPull teinte={pull.couleurs[0]?.teinte ?? '#6d28d9'} /> : <Motif motif={v.motif} />}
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
