import { useLocation, useParams } from 'react-router'
import { OngletsVentes } from '../composants/BandeauVente.tsx'
import { Lu } from '../composants/Communs.tsx'
import { useLecture } from '../site.tsx'
import { stockage } from '../stockage/index.ts'
import { Evenement } from './Evenement.tsx'
import { Fermee } from './Introuvable.tsx'
import { Pulls, type Suite } from './Pulls.tsx'

export function PageVente({ slug: fixe }: { slug?: string }) {
  const params = useParams()
  const slug = fixe ?? params.slug ?? ''
  const { state } = useLocation()
  const lecture = useLecture(`vente:${slug}`, () => stockage.ventes.lire(slug))
  // Une nouvelle réservation repart d'un formulaire vide.
  const cle = `${slug}:${(state as Suite | null)?.avant?.length ?? 0}`
  return <Lu de={lecture} refus={<Fermee />}>{(v) => <><OngletsVentes />{v.genre === 'pulls' ? <Pulls key={cle} v={v} /> : <Evenement key={cle} v={v} />}</>}</Lu>
}
