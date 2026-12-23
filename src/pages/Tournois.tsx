import { CarteTournoi } from '../composants/CarteTournoi.tsx'
import { Lu, Titre, Vide } from '../composants/Communs.tsx'
import { etatTournoi, type EtatTournoi } from '../domaine/etats.ts'
import { useLecture, useSite } from '../site.tsx'
import { stockage } from '../stockage/index.ts'
import { Fermee } from './Introuvable.tsx'

const GROUPES: { titre: string; etats: EtatTournoi[] }[] = [
  { titre: 'En cours', etats: ['en-cours'] },
  { titre: 'À venir', etats: ['inscriptions', 'complet', 'bientot'] },
  { titre: 'Terminés', etats: ['termine'] },
]

export function Tournois() {
  const { reglages, aujourdhui } = useSite()
  const tournois = useLecture('tournois', () => stockage.tournois.lister())
  if (!reglages.parties.tournois) return <Fermee />
  return (
    <>
      <Titre onglet="Tournois">Les <em>tournois</em></Titre>
      <Lu de={tournois}>
        {(tous) =>
          tous.length === 0 ? <Vide titre="Aucun tournoi pour l’instant." /> : GROUPES.map((g) => {
            const liste = tous.filter((t) => g.etats.includes(etatTournoi(t, t.placesPrises, aujourdhui)))
            return liste.length > 0 && (
              <section key={g.titre}>
                <h2>{g.titre}</h2>
                <div className="grille">{liste.map((t) => <CarteTournoi key={t.id} t={t} />)}</div>
              </section>
            )
          })
        }
      </Lu>
    </>
  )
}
