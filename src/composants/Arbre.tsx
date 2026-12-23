import { useState } from 'react'
import { jourChiffres, jourCourt } from '../domaine/dates.ts'
import { enPhrase } from '../domaine/tournoi/arbre.ts'
import type { Tour } from '../domaine/types.ts'
import { useSite } from '../site.tsx'
import type { MatchAffiche } from '../stockage/contrat.ts'
import { LigneMatch } from './LigneMatch.tsx'
import { Rosace, Trophee } from './Motifs.tsx'

const TOURS: Tour[] = ['huitieme', 'quart', 'demie', 'finale']
const COURTS: Partial<Record<Tour, string>> = { huitieme: 'Huitièmes', quart: 'Quarts', demie: 'Demies', finale: 'Finale' }
const PLACES: Partial<Record<Tour, number>> = { huitieme: 8, quart: 4, demie: 2, finale: 1 }

const Arc = () => (
  <svg viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
    <path d="M2 60V34C2 20 24 11 50 2C76 11 98 20 98 34V60" />
  </svg>
)

/** Une équipe exemptée est déjà écrite au tour suivant. */
function exempte(matchs: MatchAffiche[], tour: Tour, position: number): string {
  const suivant = TOURS[TOURS.indexOf(tour) + 1]
  const m = matchs.find((x) => x.tour === suivant && x.position === Math.floor(position / 2))
  return m ? (position % 2 === 0 ? m.nomA : m.nomB) : ''
}

/** L'arbre en deux temps : la façade montre tout, les travées montrent un tour en grand. */
export function Arbre({ matchs, champion }: { matchs: MatchAffiche[]; champion: string | null }) {
  const { aujourdhui } = useSite()
  const tours = TOURS.filter((t) => matchs.some((m) => m.tour === t))
  const enCours = tours.find((t) => matchs.some((m) => m.tour === t && !m.score && !m.sansJouer)) ?? 'finale'
  const [choisi, setChoisi] = useState<Tour>(enCours)
  const trouver = (tour: Tour, position: number) => matchs.find((m) => m.tour === tour && m.position === position)
  const places = (tour: Tour) => Array.from({ length: PLACES[tour]! }, (_, i) => i)

  function resume(m: MatchAffiche | undefined): { texte: string; genre: string } {
    if (!m) return { texte: '', genre: 'exempt' }
    if (m.score) return { texte: `${m.score.a}–${m.score.b}`, genre: 'joue' }
    if (m.sansJouer) return { texte: '–', genre: 'joue' }
    if (m.jour === aujourdhui) return { texte: 'ce midi', genre: 'midi' }
    return { texte: m.jour ? jourChiffres(m.jour) : '?', genre: '' }
  }
  const finale = trouver('finale', 0)
  const petite = trouver('petite-finale', 0)
  const joues = matchs.filter((m) => m.score || m.sansJouer).length

  return (
    <div className="arbre">
      <div className="facade" aria-hidden="true">
        <button type="button" tabIndex={-1} className="facade-rosace" onClick={() => setChoisi('finale')}>
          <Rosace allumes={champion ? 8 : Math.floor((8 * joues) / matchs.length)} taille={64} />
          <span className={resume(finale).genre}>{resume(finale).texte}</span>
        </button>
        {tours.filter((t) => t !== 'finale').toReversed().map((t) => (
          <div key={t} className="facade-rang">
            {places(t).map((p) => {
              const r = resume(trouver(t, p))
              return (
                <button key={p} type="button" tabIndex={-1} className={`facade-arc ${r.genre}${choisi === t ? ' choisi' : ''}`} onClick={() => setChoisi(t)}>
                  <Arc />
                  <span>{r.texte}</span>
                </button>
              )
            })}
          </div>
        ))}
      </div>

      <div className="choix choix-tours" role="group" aria-label="Quel tour afficher">
        {tours.map((t) => (
          <button key={t} type="button" aria-pressed={choisi === t} onClick={() => setChoisi(t)}>{COURTS[t]}</button>
        ))}
      </div>

      <div className="travees">
        {tours.map((t) => (
          <section key={t} className={t === choisi ? 'tour ouvert' : 'tour'}>
            <h3>{COURTS[t]}</h3>
            {t === 'finale' ? (
              <>
                {champion && <p className="grand-champion"><Trophee /><span>Vainqueur</span><b>{champion}</b></p>}
                <ul className="travee">{finale && <LigneMatch match={finale} avecTournoi={false} avecDate />}</ul>
                {petite && <ul className="travee">{<LigneMatch match={petite} avecTournoi={false} avecDate />}</ul>}
              </>
            ) : (
              places(t).filter((p) => p % 2 === 0).map((p) => {
                const tourSuivant = tours[tours.indexOf(t) + 1]!
                const suite = trouver(tourSuivant, p / 2)
                return (
                  <div key={p} className="travee-arc">
                    <ul className="travee">
                      {[p, p + 1].map((x) => {
                        const m = trouver(t, x)
                        return m ? <LigneMatch key={x} match={m} avecTournoi={false} avecDate /> : (
                          <li key={x} className="exempte"><b>{exempte(matchs, t, x)}</b> passe directement</li>
                        )
                      })}
                    </ul>
                    {suite && <p className="travee-suite">Les vainqueurs vont en {enPhrase(suite.titre)}{suite.jour && !suite.score ? `, ${jourCourt(suite.jour)}` : ''}.</p>}
                  </div>
                )
              })
            )}
          </section>
        ))}
      </div>
    </div>
  )
}
