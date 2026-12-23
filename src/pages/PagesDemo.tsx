import { Chantier, Titre, Vide } from '../composants/Communs.tsx'

export const Envois = () => (
  <>
    <Titre onglet="Boîte d'envoi (démo)">Boîte d'envoi (démo)</Titre>
    <p className="chapeau">Aucun mail ne part de la démo. Ceux qui seraient partis s'affichent ici.</p>
    <Vide titre="Aucun mail pour l'instant." />
    <Chantier etape={4}>Les mails apparaissent dès qu'on réserve un pull.</Chantier>
  </>
)

export const Presentation = () => (
  <>
    <Titre onglet="Présentation pour le lycée">Présentation pour le lycée</Titre>
    <Chantier etape={6}>Deux pages à imprimer : à quoi sert le site, quelles données il demande, qui les voit, quand elles sont effacées, ce qu'il coûte, et une feuille de réponse à cocher.</Chantier>
  </>
)
