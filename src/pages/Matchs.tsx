import { useState } from 'react'
import { Lu, Titre, Vide } from '../composants/Communs.tsx'
import { LigneMatch, parJour } from '../composants/LigneMatch.tsx'
import { jourLong } from '../domaine/dates.ts'
import { useLecture, useSite } from '../site.tsx'
import { stockage } from '../stockage/index.ts'
import { Fermee } from './Introuvable.tsx'

export function Matchs() {
  const { reglages, aujourdhui } = useSite()
  const [vue, setVue] = useState<'a-venir' | 'joues'>('a-venir')
  const matchs = useLecture('matchs', () => stockage.tournois.listerMatchs())
  if (!reglages.parties.tournois) return <Fermee />
  return (
    <>
      <Titre onglet="Matchs">Les matchs</Titre>
      <div className="choix" role="group" aria-label="Quels matchs afficher">
        <button type="button" aria-pressed={vue === 'a-venir'} onClick={() => setVue('a-venir')}>À venir</button>
        <button type="button" aria-pressed={vue === 'joues'} onClick={() => setVue('joues')}>Résultats</button>
      </div>
      <Lu de={matchs}>
        {(tous) => {
          const passe = (jour: string, joue: boolean) => joue || jour < aujourdhui
          const choisis = tous.filter((m) => passe(m.jour, m.score !== null) === (vue === 'joues'))
          const jours = parJour(choisis)
          if (jours.length === 0) return <Vide titre={vue === 'joues' ? 'Aucun match joué pour l’instant.' : 'Aucun match prévu pour l’instant.'} />
          return (vue === 'joues' ? jours.toReversed() : jours).map(([jour, liste]) => (
            <section key={jour}>
              <h2 className="filet"><span>{jourLong(jour)}</span></h2>
              {[1, 2].map((pause) => {
                const matchsDeLaPause = liste.filter((m) => m.pause === pause)
                return matchsDeLaPause.length > 0 && (
                  <div key={pause}>
                    <p className="lieu">{pause === 1 ? 'Première' : 'Deuxième'} pause, {matchsDeLaPause[0]!.terrain.toLowerCase()}</p>
                    <ul className="liste-matchs">{matchsDeLaPause.map((m) => <LigneMatch key={m.id} match={m} />)}</ul>
                  </div>
                )
              })}
            </section>
          ))
        }}
      </Lu>
    </>
  )
}
