import { useParams } from 'react-router'
import { Chantier, Lu, Titre } from '../composants/Communs.tsx'
import { jourLong } from '../domaine/dates.ts'
import { etatVente, prixLisible } from '../domaine/etats.ts'
import { useLecture, useSite } from '../site.tsx'
import { stockage } from '../stockage/index.ts'
import { Fermee } from './Introuvable.tsx'

export function PageVente({ slug: fixe }: { slug?: string }) {
  const params = useParams()
  const slug = fixe ?? params.slug ?? ''
  const { aujourdhui } = useSite()
  const lecture = useLecture(`vente:${slug}`, () => stockage.ventes.lire(slug))
  return (
    <Lu de={lecture} refus={<Fermee />}>
      {(v) => (
        <>
          <Titre onglet={v.nom}>{v.nom}</Titre>
          <p className="chapeau">{v.texte}</p>
          {v.genre === 'pulls' && (
            <div className="niches">
              {[1, 2, 3].map((n) => <div key={n} className="niche"><span>Photo {n}</span></div>)}
            </div>
          )}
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
          <Chantier etape={v.genre === 'pulls' ? 4 : 5}>Le formulaire de réservation arrive ici. Les prix sont des exemples.</Chantier>
        </>
      )}
    </Lu>
  )
}
