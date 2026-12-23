import { useLocation, useParams } from 'react-router'
import { Chantier, Lu, Titre } from '../composants/Communs.tsx'
import { jourLong } from '../domaine/dates.ts'
import { etatVente, prixLisible } from '../domaine/etats.ts'
import { useLecture, useSite } from '../site.tsx'
import { stockage } from '../stockage/index.ts'
import { Fermee } from './Introuvable.tsx'
import { Pulls, type Suite } from './Pulls.tsx'

export function PageVente({ slug: fixe }: { slug?: string }) {
  const params = useParams()
  const slug = fixe ?? params.slug ?? ''
  const { state } = useLocation()
  const { aujourdhui } = useSite()
  const lecture = useLecture(`vente:${slug}`, () => stockage.ventes.lire(slug))
  return (
    <Lu de={lecture} refus={<Fermee />}>
      {(v) => v.genre === 'pulls' ? <Pulls key={(state as Suite | null)?.avant?.length ?? 0} v={v} /> : (
        <>
          <Titre onglet={v.nom}>{v.nom}</Titre>
          <p className="chapeau">{v.texte}</p>
          <ul className="produits">
            {v.produits.map((p) => (
              <li key={p.id}>
                <b>{p.nom}</b>
                <span className="prix">{prixLisible(p.prix)}</span>
                <small>{p.paiement === 'ecole-directe' ? 'À payer sur École Directe' : 'À payer au BDE, en espèces ou par carte'}</small>
              </li>
            ))}
          </ul>
          <p>
            {etatVente(v, aujourdhui) === 'ouverte' ? `Réservations ouvertes jusqu'au ${jourLong(v.finVente)} inclus.` : 'Les réservations sont fermées.'}
            {v.livraison && ` Livraison le ${jourLong(v.livraison)}.`}
          </p>
          <Chantier etape={5}>Le formulaire de réservation arrive ici. Les prix sont des exemples.</Chantier>
        </>
      )}
    </Lu>
  )
}
