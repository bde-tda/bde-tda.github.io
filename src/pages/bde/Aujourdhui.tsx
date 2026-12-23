import { Chantier, Lu, Titre } from '../../composants/Communs.tsx'
import { jourLong } from '../../domaine/dates.ts'
import { useLecture, useSite } from '../../site.tsx'
import { stockage } from '../../stockage/index.ts'

export function Aujourdhui() {
  const { aujourdhui } = useSite()
  const resume = useLecture('resume', () => stockage.bde.resume())
  return (
    <>
      <Titre onglet="Espace BDE">{jourLong(aujourdhui)}</Titre>
      <Lu de={resume}>
        {(r) => (
          <ul className="a-faire">
            <li><b>{r.scoresASaisir}</b> score{r.scoresASaisir > 1 ? 's' : ''} à saisir</li>
            <li><b>{r.matchsAujourdhui}</b> match{r.matchsAujourdhui > 1 ? 's' : ''} aujourd'hui</li>
            <li><b>{r.equipesAValider}</b> équipe{r.equipesAValider > 1 ? 's' : ''} à valider</li>
          </ul>
        )}
      </Lu>
      <Chantier etape={3}>Saisir un score, valider une équipe et déplacer un match se feront d'ici.</Chantier>
    </>
  )
}
