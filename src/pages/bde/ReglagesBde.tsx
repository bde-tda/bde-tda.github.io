import { Chantier, Titre } from '../../composants/Communs.tsx'
import { useSite } from '../../site.tsx'
import { stockage } from '../../stockage/index.ts'
import { Interrupteur, InterrupteursVentes } from './Interrupteurs.tsx'

export function ReglagesBde() {
  const { reglages } = useSite()
  const { tournois } = reglages.parties
  return (
    <>
      <Titre onglet="Réglages, espace BDE">Réglages</Titre>
      <h2>Les parties du site</h2>
      <p>Une partie coupée disparaît du menu et de l'accueil. Rien n'est effacé.</p>
      <ul className="interrupteurs">
        <Interrupteur
          nom="Tournois" actif={tournois} detail={tournois ? 'Visible.' : 'Coupé : les élèves ne le voient pas.'}
          changer={(a) => stockage.reglages.activerPartie('tournois', a)}
        />
      </ul>
      <InterrupteursVentes />
      <Chantier etape={6}>Les textes, les classes, les membres du BDE et la suppression des données arrivent au fil des étapes.</Chantier>
    </>
  )
}
