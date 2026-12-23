import { useState } from 'react'
import { Link } from 'react-router'
import { Confirmer, Probleme, useAction } from '../../composants/Champs.tsx'
import { Lu, Titre } from '../../composants/Communs.tsx'
import { LigneMatch } from '../../composants/LigneMatch.tsx'
import { jourLong } from '../../domaine/dates.ts'
import { enPhrase } from '../../domaine/tournoi/arbre.ts'
import { useLecture, useSite } from '../../site.tsx'
import type { Alerte, MatchAffiche } from '../../stockage/contrat.ts'
import { stockage } from '../../stockage/index.ts'

export function Alertes({ liste, avecNom = false }: { liste: Alerte[]; avecNom?: boolean }) {
  const { erreur, lancer } = useAction()
  const [tire, setTire] = useState('')
  if (liste.length === 0 && !tire) return null
  return (
    <section>
      <h2>À régler</h2>
      {tire && <p role="status" className="statut">{tire}</p>}
      <Probleme>{erreur}</Probleme>
      <ul className="lignes">
        {liste.map((a) => (
          <li key={a.genre === 'tirage' ? a.cle : a.match}>
            {avecNom && <small>{a.tournoiNom}</small>}
            <span>{a.texte}</span>
            {a.genre === 'tirage'
              ? <button type="button" className="bouton second" onClick={() => void lancer(() => stockage.bde.tournois.tirerAuSort(a.tournoiId, a.cle), (ordre) => setTire(`Tirage au sort\u00a0: ${ordre.join(', puis ')}.`))}>Tirer au sort</button>
              : <div className="actions"><Link className="bouton second" to={`/bde/match/${a.match}`}>Choisir une date</Link><Link className="bouton second" to={`/bde/tournois/${a.tournoiId}/calendrier`}>Tout replacer</Link></div>}
          </li>
        ))}
      </ul>
    </section>
  )
}

export const MatchBde = ({ m, avecTournoi = true, avecDate = false }: { m: MatchAffiche; avecTournoi?: boolean; avecDate?: boolean }) => (
  <LigneMatch match={m} avecTournoi={avecTournoi} avecDate={avecDate} avecLiens={false}>
    {!m.annule && !m.sansJouer && (
      <p className="match-actions">
        {m.idA && m.idB && <Link to={`/bde/score/${m.id}`}>{m.score ? 'Corriger le score' : 'Saisir le score'}</Link>}
        {!m.score && <Link to={`/bde/match/${m.id}`}>{m.jour ? 'Déplacer' : 'Choisir une date'}</Link>}
        {m.verrouille && !m.score && <span>Date choisie à la main</span>}
      </p>
    )}
  </LigneMatch>
)

export function Aujourdhui() {
  const { aujourdhui, reglages } = useSite()
  const resume = useLecture('resume', () => stockage.bde.resume())
  const { erreur, lancer } = useAction()
  const [reportes, setReportes] = useState<{ id: string; nom: string; matchs: number }[]>([])
  return (
    <>
      <Titre onglet="Espace BDE">{jourLong(aujourdhui)}</Titre>
      {!reglages.parties.tournois && <p className="alerte">Les tournois sont coupés. Tu peux les rallumer dans Réglages.</p>}
      <Lu de={resume}>
        {(r) => {
          const [premier, ...autres] = r.aSaisir
          const aJouer = r.duJour.filter((m) => !m.score)
          return (
            <>
              {premier && (
                <section className="priorite">
                  <h2>Score à saisir</h2>
                  <p>{jourLong(premier.jour!)}, {enPhrase(premier.titre)}<br /><b>{premier.nomA} – {premier.nomB}</b></p>
                  <Link className="bouton" to={`/bde/score/${premier.id}`}>Saisir le score</Link>
                  {autres.length > 0 && <ul className="liste-matchs">{autres.map((m) => <MatchBde key={m.id} m={m} avecDate />)}</ul>}
                </section>
              )}
              {reportes.map((x) => <p key={x.id} role="status" className="statut">{x.nom} : {x.matchs} match{x.matchs > 1 ? 's' : ''} sans date. <Link to={`/bde/tournois/${x.id}/calendrier`}>Trouver de nouvelles dates</Link></p>)}
              <Probleme>{erreur}</Probleme>
              <section>
                <h2>Ce midi</h2>
                {r.duJour.length === 0 ? <p>Pas de match aujourd'hui.</p> : (
                  <>
                    <ul className="liste-matchs">{r.duJour.map((m) => <MatchBde key={m.id} m={m} />)}</ul>
                    <div className="actions">
                      <Link className="bouton second" to="/bde/feuille">Feuille du midi à imprimer</Link>
                      {aJouer.length > 0 && <Confirmer nom="Reporter le midi (pluie)" question={`${aJouer.length} match${aJouer.length > 1 ? 's' : ''} perd${aJouer.length > 1 ? 'ent' : ''} sa date. Tu choisiras ensuite les nouvelles.`.replace('perdent sa date', 'perdent leur date')} oui="Reporter le midi" faire={() => void lancer(() => stockage.bde.tournois.reporterMidi(), setReportes)} />}
                    </div>
                  </>
                )}
              </section>
              {r.aValider.length > 0 && (
                <section>
                  <h2>Équipes à valider</h2>
                  <ul className="lignes">{r.aValider.map((e) => <li key={e.id}><b>{e.nom}</b><span>{e.tournoiNom}</span><Link className="bouton second" to={`/bde/tournois/${e.tournoiId}/equipes`}>Voir l'équipe</Link></li>)}</ul>
                </section>
              )}
              <Alertes liste={r.alertes} avecNom />
              {r.ventes.length > 0 && (
                <section>
                  <h2>Dans les ventes</h2>
                  <ul className="lignes">{r.ventes.map((v) => <li key={v.venteId + v.texte} className="ligne-lien"><Link to={`/bde/ventes/${v.venteId}/${v.onglet}`}>{v.texte}</Link><span>{v.nom}</span></li>)}</ul>
                </section>
              )}
              {r.aSaisir.length + r.aValider.length + r.alertes.length + r.ventes.length === 0 && <p className="statut">Tout est à jour.</p>}
            </>
          )
        }}
      </Lu>
    </>
  )
}
