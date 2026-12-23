import { useState } from 'react'
import { Champ, Probleme, useAction } from '../../../composants/Champs.tsx'
import { limiteMot, signature } from '../../../domaine/boutique/evenements.ts'
import { jourLong } from '../../../domaine/dates.ts'
import type { Commande } from '../../../domaine/types.ts'
import type { VenteBde } from '../../../stockage/contrat.ts'
import { stockage } from '../../../stockage/index.ts'

const e = stockage.bde.evenements
const RAISONS = ['il peut blesser la personne qui le reçoit', 'il se moque de quelqu’un', 'il est trop insistant', "il dit qui l'envoie, alors que l'envoi est anonyme"]

const actives = (d: VenteBde) => d.commandes.filter((c) => c.pour?.mot && (c.etat === 'reservee' || c.etat === 'payee'))
/** Les payés d'abord : ceux-là seront livrés. */
export const aRelire = (d: VenteBde) => actives(d).filter((c) => c.pour!.etatMot === 'a-relire').toSorted((a, b) => Number(b.etat === 'payee') - Number(a.etat === 'payee') || a.numero.localeCompare(b.numero))

function Mot({ c }: { c: Commande }) {
  const pour = c.pour!
  const [refus, setRefus] = useState<string | null>(null)
  const [acheteur, setAcheteur] = useState('')
  const { erreur, occupe, lancer } = useAction()
  const decider = (raison: string) => void lancer(() => e.relireMot(c.id, pour.mot, raison), () => setRefus(null))
  return (
    <li className="mot">
      <small>Pour {pour.prenom} {pour.initiale}., {pour.classe}{c.etat === 'reservee' && ' (pas encore payé)'}</small>
      <blockquote>{pour.mot}</blockquote>
      <p>{pour.signe ? `Signé ${signature(c)}` : 'Envoi anonyme'}{acheteur && `\u00a0: ${acheteur}`}</p>
      {pour.etatMot === 'a-corriger' && <p>Raison envoyée&nbsp;: {pour.raisonMot}.</p>}
      <Probleme>{erreur}</Probleme>
      {!c.etiquette && (refus === null ? (
        <div className="actions">
          {pour.etatMot !== 'accepte' && <button type="button" className="bouton" disabled={occupe} onClick={() => decider('')}>Accepter</button>}
          {pour.etatMot !== 'a-corriger' && <button type="button" className="bouton second" onClick={() => setRefus('')}>À corriger</button>}
        </div>
      ) : (
        <div className="confirmer">
          <p><b>Pourquoi&nbsp;?</b> L'acheteur lira cette phrase, puis réécrira son mot.</p>
          <div className="mots">{RAISONS.map((r) => <button key={r} type="button" aria-pressed={refus === r} onClick={() => setRefus(r)}>{r}</button>)}</div>
          <Champ nom="Ou écris ta raison">{(id) => <input id={id} value={refus} maxLength={140} onChange={(x) => setRefus(x.target.value)} />}</Champ>
          <button type="button" className="bouton" disabled={occupe || !refus.trim()} onClick={() => decider(refus)}>Prévenir l'acheteur</button>
          <button type="button" className="bouton second" onClick={() => setRefus(null)}>Non, revenir</button>
        </div>
      ))}
      {!pour.signe && !acheteur && (
        <button type="button" className="lien-seul" onClick={() => void lancer(() => e.voirAcheteur(c.id), setAcheteur)}>Voir qui envoie (ce sera noté)</button>
      )}
    </li>
  )
}

export function Mots({ d }: { d: VenteBde }) {
  const relire = aRelire(d)
  const [attente, acceptes] = [actives(d).filter((c) => c.pour!.etatMot === 'a-corriger'), actives(d).filter((c) => c.pour!.etatMot === 'accepte')]
  const limite = limiteMot(d.vente)
  return (
    <>
      <section>
        <h2>À relire <small className="compte">{relire.length}</small></h2>
        {relire.length === 0 ? <p>Tous les mots sont lus.</p> : (
          <>
            <p>Un doute&nbsp;? Relis à deux. Un mot grave ou une menace&nbsp;: garde la commande et parles-en à la vie scolaire.</p>
            <ul className="lignes">{relire.map((c) => <Mot key={c.id + c.pour!.mot} c={c} />)}</ul>
          </>
        )}
      </section>
      {attente.length > 0 && (
        <section>
          <h2>En attente de l'acheteur</h2>
          <p>Sans nouveau mot {limite && `le ${jourLong(limite)} au soir`}, l'étiquette part sans petit mot.</p>
          <ul className="lignes">{attente.map((c) => <Mot key={c.id} c={c} />)}</ul>
        </section>
      )}
      {acceptes.length > 0 && <details className="plus suite"><summary>Déjà acceptés ({acceptes.length})</summary><ul className="lignes">{acceptes.map((c) => <Mot key={c.id} c={c} />)}</ul></details>}
    </>
  )
}
