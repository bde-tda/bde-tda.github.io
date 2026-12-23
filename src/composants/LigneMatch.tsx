import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { heureLisible, jourCourt, jourLong } from '../domaine/dates.ts'
import { etatMatch, vainqueur } from '../domaine/etats.ts'
import type { Cote } from '../domaine/types.ts'
import { useSite } from '../site.tsx'
import { Ecusson } from './Motifs.tsx'
import type { MatchAffiche } from '../stockage/contrat.ts'

interface Props {
  match: MatchAffiche
  avecTournoi?: boolean
  avecDate?: boolean
  avecLiens?: boolean
  /** Des boutons sous le match, dans l'espace BDE. */
  children?: ReactNode
}

function precisionDe(m: MatchAffiche, attendu: boolean): string {
  if (m.annule) return 'Match annulé'
  if (m.sansJouer) return `${m.idA ? m.nomA : m.idB ? m.nomB : 'Personne'} passe sans jouer`
  if (m.forfait === 'double') return 'Double forfait'
  if (m.forfait) return `Forfait de ${m.forfait === 'a' ? m.nomA : m.nomB}`
  if (m.tirsAuBut) return `Tirs au but\u00a0: ${m.tirsAuBut.a} à ${m.tirsAuBut.b}`
  if (attendu) return 'Score bientôt en ligne'
  if (!m.score && !m.jour) return m.reporte ? 'Match reporté, nouvelle date bientôt' : 'Date à venir'
  return ''
}

/** Une fiche de match : les deux équipes l'une sous l'autre, le jour et l'heure à droite. */
export function LigneMatch({ match: m, avecTournoi = true, avecDate = false, avecLiens = true, children }: Props) {
  const { aujourdhui } = useSite()
  const gagnant = vainqueur(m)
  const precision = precisionDe(m, etatMatch(m, aujourdhui) === 'score-attendu')
  const equipe = (cote: Cote) => {
    const [id, nom, buteurs] = cote === 'a' ? [m.idA, m.nomA, m.buteursA] : [m.idB, m.nomB, m.buteursB]
    return (
      <div className={`equipe${gagnant === cote ? ' gagne' : gagnant ? ' perdu' : ''}${id ? '' : ' inconnue'}`}>
        <Ecusson nom={id ? nom : null} />
        <span>
          {id && avecLiens ? <Link to={`/tournois/${m.tournoiSlug}/equipe/${id}`}>{nom}</Link> : nom}
          {buteurs.length > 0 && <small>{buteurs.join(', ')}</small>}
        </span>
        {m.score && <b>{m.score[cote]}</b>}
      </div>
    )
  }
  return (
    <li className="match">
      <p className="match-quoi">
        {avecTournoi && <Link to={`/tournois/${m.tournoiSlug}`}>{m.tournoiNom}</Link>}
        <span>{m.titre}</span>
        {m.horaireChange && m.jour && <strong className="change">Horaire changé</strong>}
      </p>
      <div className="match-corps">
        <div className="match-equipes">{equipe('a')}{equipe('b')}</div>
        {m.jour && <p className="match-quand">{avecDate && <span>{jourCourt(m.jour)}</span>}<b>{heureLisible(m.debut)}</b></p>}
      </div>
      {precision && <p className="match-precision">{precision}</p>}
      {children}
    </li>
  )
}

/** Regroupe des matchs déjà triés, jour par jour. Un match sans date va à la fin. */
export function parJour(matchs: MatchAffiche[]): [string | null, MatchAffiche[]][] {
  const jours = new Map<string | null, MatchAffiche[]>()
  for (const m of matchs) jours.set(m.jour, [...(jours.get(m.jour) ?? []), m])
  return [...jours]
}

export const TitreJour = ({ jour, niveau = 3 }: { jour: string | null; niveau?: 2 | 3 }) => {
  const T = niveau === 2 ? 'h2' : 'h3'
  return <T className="filet"><span>{jour ? jourLong(jour) : 'Date à venir'}</span></T>
}
