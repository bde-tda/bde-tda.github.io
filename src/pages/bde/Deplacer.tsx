import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Confirmer, Copier, Probleme, useAction } from '../../composants/Champs.tsx'
import { Lu, Titre } from '../../composants/Communs.tsx'
import { heureLisible, jourLong } from '../../domaine/dates.ts'
import type { PlacePossible } from '../../domaine/tournoi/calendrier.ts'
import { useLecture } from '../../site.tsx'
import type { FeuilleMatch, Reponse } from '../../stockage/contrat.ts'
import { stockage } from '../../stockage/index.ts'
import { Introuvable } from '../Introuvable.tsx'

type Place = PlacePossible & { avec: string }
const TITRES = { libre: 'Places libres', si: 'Possible, avec une précaution', echange: 'En échangeant avec un autre match' }

async function lire(id: string): Promise<Reponse<{ f: FeuilleMatch; places: Place[] }>> {
  const [f, p] = await Promise.all([stockage.bde.tournois.lireMatch(id), stockage.bde.tournois.placesPour(id)])
  if (!f.ok) return f
  return { ok: true, valeur: { f: f.valeur, places: p.ok ? p.valeur : [] } }
}

export function Deplacer() {
  const { id = '' } = useParams()
  const lecture = useLecture(`places:${id}`, () => lire(id))
  const { erreur, lancer } = useAction()
  const [fait, setFait] = useState('')
  const g = stockage.bde.tournois
  return (
    <Lu de={lecture} refus={<Introuvable />}>
      {({ f: { match: m, tournoi: t }, places }) => {
        const publie = t.calendrier === 'publie'
        return (
          <>
            <p className="retour"><Link to={`/bde/tournois/${t.id}/calendrier`}>Calendrier, {t.nom}</Link></p>
            <Titre onglet="Déplacer un match">Déplacer un match</Titre>
            <p><b>{m.nomA} – {m.nomB}</b><br />{m.titre}, {m.jour ? `${jourLong(m.jour)}, ${heureLisible(m.debut)}` : 'pas de date'}</p>
            {fait && <div className="statut" role="status"><p><b>C'est fait.</b> {fait}</p>{publie && <Copier texte={`${t.nom}\u00a0: ${fait}`} nom="Copier pour prévenir" />}</div>}
            <Probleme>{erreur}</Probleme>
            {m.score ? <p className="alerte">Ce match est déjà joué.</p> : (
              <>
                {places.length === 0 && <p className="alerte">Aucune place possible. Ajoute un midi dans le calendrier du tournoi.</p>}
                {(['libre', 'si', 'echange'] as const).map((s) => {
                  const liste = places.filter((p) => p.statut === s)
                  return liste.length > 0 && (
                    <section key={s}>
                      <h2>{TITRES[s]}</h2>
                      <div className="pile">
                        {liste.map((p) => (
                          <button
                            key={`${p.jour}${p.pause}${p.terrain}${p.echangeAvec}`} type="button" className="bouton second place"
                            onClick={() => void lancer(() => g.deplacer(id, p), () => { setFait(`${m.titre}, ${m.nomA} – ${m.nomB}\u00a0: ${jourLong(p.jour)}, ${heureLisible(p.debut)}.${p.avec ? ` Échangé avec\u00a0: ${p.avec}.` : ''}`); window.scrollTo(0, 0) })}
                          >
                            <b>{jourLong(p.jour)}, {heureLisible(p.debut)}</b>
                            <small>{[p.pause === 2 ? '2e pause' : '', t.terrains.length > 1 ? p.terrain : '', p.avec, ...p.raisons].filter(Boolean).join(' ')}</small>
                          </button>
                        ))}
                      </div>
                    </section>
                  )
                })}
                <section>
                  <h2>Autres choix</h2>
                  <div className="pile">
                    {m.verrouille && <button type="button" className="bouton second" onClick={() => void lancer(() => g.deverrouiller(id), () => setFait('Le calendrier peut de nouveau bouger ce match tout seul.'))}>Laisser le calendrier bouger ce match</button>}
                    {m.jour && <Confirmer nom="Reporter sans choisir de date" question="Le match reste au programme, avec «&nbsp;nouvelle date bientôt&nbsp;»." oui="Reporter" faire={() => void lancer(() => g.reporter(id), () => setFait(`${m.titre}, ${m.nomA} – ${m.nomB}\u00a0: reporté, nouvelle date à venir.`))} />}
                    {m.tour === 'poule' && !m.annule && <Confirmer nom="Annuler ce match" question="Il ne sera jamais joué et ne comptera pas au classement." oui="Annuler le match" faire={() => void lancer(() => g.annulerMatch(id), () => setFait(`${m.nomA} – ${m.nomB}\u00a0: match annulé.`))} />}
                  </div>
                </section>
              </>
            )}
          </>
        )
      }}
    </Lu>
  )
}
