import { useState } from 'react'
import { Link } from 'react-router'
import { Champ, Confirmer, Probleme, useAction } from '../../../composants/Champs.tsx'
import { csvFournisseur, tableauTailles } from '../../../domaine/boutique/commandes.ts'
import { jourLong } from '../../../domaine/dates.ts'
import { simplifier } from '../../../domaine/tournoi/inscription.ts'
import type { Commande, Produit } from '../../../domaine/types.ts'
import { useSite } from '../../../site.tsx'
import type { VenteBde } from '../../../stockage/contrat.ts'
import { stockage } from '../../../stockage/index.ts'
import { telecharger } from '../../../telecharger.ts'
import { decrire } from './Commandes.tsx'

const g = stockage.bde.ventes

function Tableau({ commandes, p }: { commandes: Commande[]; p: Produit }) {
  const t = tableauTailles(commandes, p)
  return (
    <div className="tableau-liste" tabIndex={0} role="region" aria-label="Pulls par couleur et par taille">
      <table className="nombres">
        <thead><tr><th>Couleur</th>{t.tailles.map((x) => <th key={x}>{x}</th>)}<th>Total</th></tr></thead>
        <tbody>
          {t.lignes.map((l) => <tr key={l.couleur}><th>{l.couleur}</th>{l.nombres.map((n, i) => <td key={i} className={n ? undefined : 'zero'}>{n}</td>)}<td><b>{l.total}</b></td></tr>)}
          <tr><th>Total</th>{t.tailles.map((x, i) => <td key={x}>{t.lignes.reduce((n, l) => n + l.nombres[i]!, 0)}</td>)}<td><b>{t.total}</b></td></tr>
        </tbody>
      </table>
    </div>
  )
}

export function Distribution({ d }: { d: VenteBde }) {
  const { vente: v, commandes, comparaison } = d
  const p = v.produits[0]!
  const { aujourdhui } = useSite()
  const { erreur, occupe, lancer } = useAction()
  const [message, dire] = useState('')
  const [lieu, setLieu] = useState('')
  const [quand, setQuand] = useState('')
  const [cherche, setCherche] = useState('')
  const dans = (e: Commande['etat']) => commandes.filter((c) => c.etat === e)
  const [payees, commandees, arrivees, remises] = [dans('payee'), dans('commandee'), dans('arrivee'), dans('remise')]
  const pulls = (l: Commande[]) => l.reduce((n, c) => n + c.quantite, 0)
  const doutes = comparaison?.douteux.length ?? 0
  const mots = simplifier(cherche).split(' ').filter(Boolean)
  const vues = arrivees.filter((c) => mots.every((m) => simplifier(`${c.prenom} ${c.nom} ${c.classe} ${c.numero}`).includes(m))).toSorted((a, b) => a.classe.localeCompare(b.classe) || a.nom.localeCompare(b.nom))
  return (
    <>
      <p role="status" className={message ? 'statut' : 'sans-alerte'}>{message}</p>
      <Probleme>{erreur}</Probleme>

      {arrivees.length + remises.length > 0 && (
        <section>
          <h2>Remettre les pulls</h2>
          <p><b>{remises.length} remis sur {remises.length + arrivees.length}.</b> Demande le nom ou le numéro.</p>
          {arrivees.length > 0 && <Champ nom="Chercher">{(id) => <input id={id} type="search" value={cherche} placeholder="Nom, classe ou numéro" onChange={(e) => setCherche(e.target.value)} />}</Champ>}
          <ul className="lignes remises">
            {vues.map((c) => <li key={c.id}><span><b>{c.prenom} {c.nom}</b><small>{c.classe}, {c.numero}</small><strong>{decrire(c)}</strong></span><button type="button" className="bouton" disabled={occupe} aria-label={`Pull remis à ${c.prenom} ${c.nom}`} onClick={() => void lancer(() => g.remettre(c.id), () => { dire(`Pull remis à ${c.prenom} ${c.nom}.`); setCherche('') })}>Remis</button></li>)}
          </ul>
          {arrivees.length > 0 && vues.length === 0 && <p>Personne à ce nom.</p>}
          <p className="lieu">Une erreur&nbsp;? Ouvre la commande dans <Link to={`/bde/ventes/${v.id}/commandes`}>Commandes</Link>, puis «&nbsp;Revenir un cran en arrière&nbsp;».</p>
        </section>
      )}

      <section>
        <h2>À commander au fournisseur</h2>
        {payees.length === 0 ? <p>Aucun pull payé en attente. Seules les commandes payées arrivent ici.</p> : (
          <>
            <Tableau commandes={payees} p={p} />
            {doutes > 0 && <p className="alerte">{doutes} cas douteux pas encore réglé{doutes > 1 ? 's' : ''} : ces pulls ne sont pas dans le total. <Link to={`/bde/ventes/${v.id}/paiements`}>Les régler</Link></p>}
            {aujourdhui <= v.limitePaiement && <p className="alerte">Les réservations sont ouvertes jusqu'au {jourLong(v.limitePaiement)}. Attends la fin pour ne faire qu'une commande.</p>}
            <div className="pile suite">
              <button type="button" className="bouton second" onClick={() => telecharger(`fournisseur-${aujourdhui}.csv`, csvFournisseur(payees, p))}>Exporter le total en CSV<small>aucun nom d'élève dedans</small></button>
              <Confirmer principal nom="J'ai passé la commande" question={`${pulls(payees)} pulls passent en «\u00a0commandé\u00a0». Les élèves ne peuvent plus changer de taille.`} oui="Oui, c'est commandé" faire={() => void lancer(() => g.commanderAuFournisseur(v.id), (n) => dire(`${n} pulls notés comme commandés.`))} />
            </div>
          </>
        )}
      </section>

      {commandees.length > 0 && (
        <section>
          <h2>En route</h2>
          <Tableau commandes={commandees} p={p} />
          <h3>Les pulls sont arrivés&nbsp;?</h3>
          <p>Compte-les avec le tableau. Ces deux phrases vont dans le mail.</p>
          <div className="formulaire">
            <Champ nom="Où&nbsp;?">{(id) => <input id={id} value={lieu} maxLength={80} placeholder="au local du BDE" onChange={(e) => setLieu(e.target.value)} />}</Champ>
            <Champ nom="Quand&nbsp;?">{(id) => <input id={id} value={quand} maxLength={80} placeholder="mardi 16 mars, de 12 h à 13 h 30" onChange={(e) => setQuand(e.target.value)} />}</Champ>
            <Confirmer principal nom="Les pulls sont arrivés" question={`Le mail «\u00a0Ton pull est arrivé\u00a0» part à ${commandees.filter((c) => c.mail).length} familles.`} oui="Envoyer les mails" faire={() => void lancer(() => g.arriver(v.id, { lieu, quand }), (e) => dire(`${e.envoyes} mails envoyés.${e.sansAdresse ? ` ${e.sansAdresse} sans adresse.` : ''}`))} />
          </div>
        </section>
      )}
    </>
  )
}
