import { Link } from 'react-router'
import { heureLisible, jourLong } from '../domaine/dates.ts'
import { etatMatch, vainqueur } from '../domaine/etats.ts'
import type { Tour } from '../domaine/types.ts'
import { useSite } from '../site.tsx'
import type { MatchAffiche } from '../stockage/contrat.ts'

const TOURS: Record<Tour, string> = { poule: 'Poule', quart: 'Quart de finale', demie: 'Demi-finale', 'petite-finale': 'Petite finale', finale: 'Finale' }

/** Une équipe par ligne : deux noms de 24 lettres ne tiennent pas côte à côte sur un téléphone. */
export function LigneMatch({ match: m, avecTournoi = true, avecDate = false }: { match: MatchAffiche; avecTournoi?: boolean; avecDate?: boolean }) {
  const { aujourdhui } = useSite()
  const gagnant = vainqueur(m)
  const etat = etatMatch(m, aujourdhui)
  const precision = m.forfait
    ? `Forfait de ${m.forfait === 'a' ? m.nomA : m.nomB}`
    : m.tirsAuBut
      ? `Tirs au but : ${m.tirsAuBut.a} à ${m.tirsAuBut.b}`
      : etat === 'score-attendu'
        ? 'Score bientôt en ligne'
        : ''
  const equipe = (cote: 'a' | 'b') => (
    <div className={`etiquette${gagnant === cote ? ' gagne' : ''}${'attente' in m[cote] ? ' inconnue' : ''}`}>
      <span>{cote === 'a' ? m.nomA : m.nomB}</span>
      {m.score && <b>{m.score[cote]}</b>}
    </div>
  )
  return (
    <li className="match">
      <div className={`match-heure${avecDate ? ' avec-date' : ''}`}>{heureLisible(m.debut)}</div>
      <div className="match-corps">
        <p className="match-quoi">
          {avecDate && <span className="match-date">{jourLong(m.jour)}</span>}
          {avecTournoi && <Link to={`/tournois/${m.tournoiSlug}`}>{m.tournoiNom}</Link>}
          <span>{TOURS[m.tour]}{m.poule ? ` ${m.poule}` : ''}</span>
        </p>
        {equipe('a')}
        {equipe('b')}
        {precision && <p className="match-precision">{precision}</p>}
      </div>
    </li>
  )
}

/** Regroupe des matchs déjà triés, jour par jour. */
export function parJour(matchs: MatchAffiche[]): [string, MatchAffiche[]][] {
  const jours = new Map<string, MatchAffiche[]>()
  for (const m of matchs) jours.set(m.jour, [...(jours.get(m.jour) ?? []), m])
  return [...jours]
}
