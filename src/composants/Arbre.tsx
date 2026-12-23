import { useState } from 'react'
import { jourCourt } from '../domaine/dates.ts'
import { enPhrase } from '../domaine/tournoi/arbre.ts'
import type { Tour } from '../domaine/types.ts'
import type { MatchAffiche } from '../stockage/contrat.ts'
import { LigneMatch } from './LigneMatch.tsx'
import { Trophee } from './Motifs.tsx'

const TOURS: Tour[] = ['huitieme', 'quart', 'demie', 'finale']
const COURTS: Partial<Record<Tour, string>> = { huitieme: 'Huitièmes', quart: 'Quarts', demie: 'Demies', finale: 'Finale' }
const PLACES: Partial<Record<Tour, number>> = { huitieme: 8, quart: 4, demie: 2, finale: 1 }

/** Une équipe exemptée est déjà écrite au tour suivant. */
function exempte(matchs: MatchAffiche[], tour: Tour, position: number): string {
  const suivant = TOURS[TOURS.indexOf(tour) + 1]
  const m = matchs.find((x) => x.tour === suivant && x.position === Math.floor(position / 2))
  return m ? (position % 2 === 0 ? m.nomA : m.nomB) : ''
}

/** L'arbre complet sur ordinateur, un tour à la fois sur téléphone. */
export function Arbre({ matchs, champion }: { matchs: MatchAffiche[]; champion: string | null }) {
  const tours = TOURS.filter((t) => matchs.some((m) => m.tour === t))
  const enCours = tours.find((t) => matchs.some((m) => m.tour === t && !m.score && !m.sansJouer)) ?? 'finale'
  const [choisi, setChoisi] = useState<Tour>(enCours)
  const trouver = (tour: Tour, position: number) => matchs.find((m) => m.tour === tour && m.position === position)
  const places = (tour: Tour) => Array.from({ length: PLACES[tour]! }, (_, i) => i)

  const finale = trouver('finale', 0)
  const petite = trouver('petite-finale', 0)

  return (
    <div className="arbre">
      {champion && <p className="grand-champion"><Trophee /><span>Vainqueur<b>{champion}</b></span></p>}

      {/* Sur ordinateur : tout l'arbre d'un coup. */}
      <div className="tableau-arbre">
        {tours.map((t) => (
          <section key={t}>
            <h3>{COURTS[t]}</h3>
            <div className="arbre-colonne">
              {places(t).map((p) => {
                const m = trouver(t, p)
                return <ul key={p} className="arbre-case">{m ? <LigneMatch match={m} avecTournoi={false} avecDate /> : <li className="exempte"><b>{exempte(matchs, t, p)}</b> passe directement</li>}</ul>
              })}
            </div>
          </section>
        ))}
      </div>
      {petite && <section className="petite-finale"><h3>Petite finale</h3><ul className="liste-matchs"><LigneMatch match={petite} avecTournoi={false} avecDate /></ul></section>}

      {/* Sur téléphone : un tour à la fois. */}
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
