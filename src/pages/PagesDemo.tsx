import { Chantier, Titre } from '../composants/Communs.tsx'

export const Presentation = () => (
  <>
    <Titre onglet="Présentation pour le lycée">Présentation pour le lycée</Titre>
    <Chantier etape={6}>Deux pages à imprimer : à quoi sert le site, quelles données il demande, qui les voit, quand elles sont effacées, ce qu'il coûte, et une feuille de réponse à cocher.</Chantier>
  </>
)
