import { Link, useParams } from 'react-router'
import { Lu, Titre } from '../composants/Communs.tsx'
import { LigneMatch } from '../composants/LigneMatch.tsx'
import { useLecture, useSite } from '../site.tsx'
import { stockage } from '../stockage/index.ts'
import { Fermee, Introuvable } from './Introuvable.tsx'

export function PageEquipe() {
  const { slug = '', id = '' } = useParams()
  const { reglages, aujourdhui } = useSite()
  const lecture = useLecture(`equipe:${slug}:${id}`, () => stockage.tournois.lireEquipe(slug, id))
  if (!reglages.parties.tournois) return <Fermee />
  return (
    <Lu de={lecture} refus={<Introuvable />}>
      {({ tournoi: t, equipe, joueurs, matchs, rang }) => {
        const joues = matchs.filter((m) => m.score)
        const prochains = matchs.filter((m) => !m.score && !m.annule && !m.sansJouer)
        const [prochain, ...suite] = prochains
        return (
          <>
            <p className="retour"><Link to={`/tournois/${slug}`}>{t.nom}</Link></p>
            <Titre onglet={equipe.nom}>{equipe.nom}</Titre>
            {equipe.poule && <p className="etat">Poule {equipe.poule}{rang ? `, ${rang === 1 ? '1re' : `${rang}e`} place` : ''}</p>}
            {equipe.abandon && <p className="etat">Cette équipe a abandonné</p>}
            {prochain ? (
              <section>
                <h2>{prochain.jour === aujourdhui ? 'Ce midi' : prochain.jour && prochain.jour < aujourdhui ? 'Score attendu' : 'Prochain match'}</h2>
                <ul className="liste-matchs"><LigneMatch match={prochain} avecTournoi={false} avecDate /></ul>
              </section>
            ) : !t.termine && !equipe.abandon && <section><h2>Prochain match</h2><p className="lieu">Pas encore fixé.</p></section>}
            {suite.length > 0 && <section><h2>Ensuite</h2><ul className="liste-matchs">{suite.map((m) => <LigneMatch key={m.id} match={m} avecTournoi={false} avecDate />)}</ul></section>}
            <section>
              <h2>Les joueurs</h2>
              {joueurs.length === 0 ? <p className="lieu">Les noms de ce tournoi ont été effacés.</p> : (
                <ul className="joueurs">{joueurs.map((j, i) => <li key={j.id}><b>{j.nom}</b><span>{j.classe}{i === 0 && ', capitaine'}</span></li>)}</ul>
              )}
            </section>
            {joues.length > 0 && <section><h2>Matchs joués</h2><ul className="liste-matchs">{joues.toReversed().map((m) => <LigneMatch key={m.id} match={m} avecTournoi={false} avecDate />)}</ul></section>}
          </>
        )
      }}
    </Lu>
  )
}
