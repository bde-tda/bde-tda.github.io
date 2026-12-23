import { Link } from 'react-router'
import { jourLong } from '../domaine/dates.ts'
import { etatVente } from '../domaine/etats.ts'
import type { Vente } from '../domaine/types.ts'
import { useSite } from '../site.tsx'
import { ArcsDecores } from './Motifs.tsx'
import { useFichier } from './Pull.tsx'

export const adresseVente = (v: Vente) => (v.genre === 'pulls' ? '/pulls' : `/vente/${v.slug}`)

export function BandeauVente({ v }: { v: Vente }) {
  const { aujourdhui } = useSite()
  const image = useFichier(v.image)
  const ouverte = etatVente(v, aujourdhui) === 'ouverte'
  return (
    <Link to={adresseVente(v)} className={`vente couleur-${v.couleur}`}>
      {image ? <img src={image} alt="" /> : <ArcsDecores motif={v.motif} />}
      <span>
        <b>{v.nom}</b>
        {ouverte ? `Réserve jusqu'au ${jourLong(v.finVente)}` : 'Réservations fermées'}
      </span>
    </Link>
  )
}
