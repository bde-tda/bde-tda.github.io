import { useState } from 'react'
import { Case, Champ, Confirmer, Probleme, useAction } from '../../../composants/Champs.tsx'
import { montantDe, nomEtat, resteAPayer } from '../../../domaine/boutique/commandes.ts'
import { compter, optionsDe, signature } from '../../../domaine/boutique/evenements.ts'
import { cleEleve } from '../../../domaine/boutique/noms.ts'
import { ajouterJours, jourLong } from '../../../domaine/dates.ts'
import { prixLisible } from '../../../domaine/etats.ts'
import { simplifier } from '../../../domaine/tournoi/inscription.ts'
import type { Commande } from '../../../domaine/types.ts'
import { useSite } from '../../../site.tsx'
import type { VenteBde } from '../../../stockage/contrat.ts'
import { stockage } from '../../../stockage/index.ts'

const e = stockage.bde.evenements
type Moyen = 'especes' | 'carte'
type Fait = { ids: string[]; texte: string }

/** Un acheteur devant le stand. Pour qui c'est n'apparaît pas : quelqu'un peut lire par-dessus ton épaule. */
function Acheteur({ d, siennes, fini }: { d: VenteBde; siennes: Commande[]; fini: (f: Fait) => void }) {
  const aPayer = siennes.filter((c) => c.etat === 'reservee' && c.paiement === 'sur-place')
  const [retirees, setRetirees] = useState<string[]>([])
  const { erreur, occupe, lancer } = useAction()
  const cochees = aPayer.filter((c) => !retirees.includes(c.id))
  const total = cochees.reduce((n, c) => n + resteAPayer(c, d.paiements), 0)
  const qui = siennes[0]!
  const texte = (c: Commande) => `${c.numero}, ${compter(d.vente.produits.find((p) => p.id === c.produitId)?.nom ?? 'article', c.quantite)}${optionsDe(c) && `, ${optionsDe(c)}`}`
  const payer = (moyen: Moyen) => void lancer(() => e.encaisser(cochees.map((c) => c.id), moyen), (n) => fini({ ids: cochees.map((c) => c.id), texte: `${qui.prenom} ${qui.nom} a payé ${prixLisible(n)} ${moyen === 'carte' ? 'par carte' : 'en espèces'}.` }))
  return (
    <li className="acheteur">
      <b>{qui.prenom} {qui.nom}, {qui.classe}</b>
      {aPayer.map((c) => <Case key={c.id} coche={!retirees.includes(c.id)} changer={(v) => setRetirees(v ? retirees.filter((x) => x !== c.id) : [...retirees, c.id])}>{texte(c)} : <b>{prixLisible(resteAPayer(c, d.paiements))}</b></Case>)}
      {siennes.filter((c) => !aPayer.includes(c)).map((c) => <small key={c.id}>{texte(c)} : {nomEtat(c.etat, 'evenement').toLowerCase()}</small>)}
      {cochees.some((c) => c.pour?.signe) && <p className="lieu">Une carte est signée «&nbsp;{signature(qui)} ». Demande son nom à la personne&nbsp;: c'est bien elle&nbsp;?</p>}
      <Probleme>{erreur}</Probleme>
      {cochees.length > 0 && (
        <>
          <p className="total-stand">{prixLisible(total)}</p>
          <div className="actions">
            <button type="button" className="bouton" disabled={occupe} onClick={() => payer('especes')}>Espèces</button>
            <button type="button" className="bouton" disabled={occupe} onClick={() => payer('carte')}>Carte (TPE)</button>
          </div>
        </>
      )}
    </li>
  )
}

export function Stand({ d }: { d: VenteBde }) {
  const { vente: v, commandes } = d
  const { aujourdhui } = useSite()
  const [cherche, setCherche] = useState('')
  const [fait, setFait] = useState<Fait | null>(null)
  const [message, dire] = useState('')
  const { erreur, lancer } = useAction()
  const mots = simplifier(cherche).split(' ').filter(Boolean)
  const trouvees = mots.length === 0 ? [] : commandes.filter((c) => mots.every((m) => simplifier(`${c.prenom} ${c.nom} ${c.numero}`).split(' ').some((x) => x.startsWith(m)) || (/^\d+$/.test(m) && Number(c.numero.split('-')[1]) === Number(m))))
  const cles = [...new Set(trouvees.filter((c) => c.etat !== 'annulee').map(cleEleve))].slice(0, 8)
  const impayees = commandes.filter((c) => c.etat === 'reservee' && c.paiement === 'sur-place')
  const passee = aujourdhui > v.limitePaiement
  const aRelancer = impayees.filter((c) => c.mail && (!c.relanceLe || ajouterJours(c.relanceLe, 3) <= aujourdhui))
  const recus = d.paiements.filter((p) => p.origine === 'stand')
  const jours = [...new Set(recus.map((p) => p.le))].toSorted()
  const somme = (l: typeof recus, moyen?: Moyen) => l.filter((p) => !moyen || p.moyen === moyen).reduce((n, p) => n + p.montant, 0)
  return (
    <>
      <section className="priorite">
        <h2>Qui paie&nbsp;?</h2>
        <Champ nom="Nom ou numéro">{(id) => <input id={id} type="search" value={cherche} autoComplete="off" placeholder={`Camille, ou ${v.lettres}-010`} onChange={(x) => { setCherche(x.target.value); setFait(null) }} />}</Champ>
        <p className="lieu">Prends d'abord l'argent, ou attends que le TPE dise «&nbsp;accepté&nbsp;». Appuie ensuite.</p>
      </section>
      {fait && (
        <div className="statut fait" role="status">
          <p><b>{fait.texte}</b></p>
          <button type="button" className="bouton second" onClick={() => void lancer(() => e.defaire(fait.ids), () => { setFait(null); dire('Paiement annulé.') })}>C'est une erreur, annuler</button>
        </div>
      )}
      <p role="status" className={message && !fait ? 'statut' : 'sans-alerte'}>{message}</p>
      <Probleme>{erreur}</Probleme>
      {mots.length > 0 && (cles.length === 0 ? <p className="statut">Personne à ce nom. Pas encore réservé&nbsp;? Ajoute la commande dans «&nbsp;Commandes&nbsp;».</p> : (
        <ul className="lignes">{cles.map((k) => <Acheteur key={k} d={d} siennes={commandes.filter((c) => cleEleve(c) === k && c.etat !== 'annulee')} fini={(f) => { setCherche(''); dire(''); setFait(f) }} />)}</ul>
      ))}

      <section>
        <h2>Caisse</h2>
        {jours.length === 0 ? <p>Rien de payé pour l'instant.</p> : (
          <div className="tableau-liste">
            <table className="nombres">
              <thead><tr><th>Jour</th><th>Espèces</th><th>TPE</th><th>Total</th></tr></thead>
              <tbody>
                {jours.map((j) => { const l = recus.filter((p) => p.le === j); return <tr key={j}><th>{jourLong(j)}</th><td>{prixLisible(somme(l, 'especes'))}</td><td>{prixLisible(somme(l, 'carte'))}</td><td><b>{prixLisible(somme(l))}</b></td></tr> })}
                <tr><th>Total</th><td>{prixLisible(somme(recus, 'especes'))}</td><td>{prixLisible(somme(recus, 'carte'))}</td><td><b>{prixLisible(somme(recus))}</b></td></tr>
              </tbody>
            </table>
          </div>
        )}
        <p className="lieu">Compare avec la caisse et le ticket du TPE. L'argent rendu n'est pas retiré ici.</p>
      </section>

      <section>
        <h2>Pas encore payées <small className="compte">{impayees.length}</small></h2>
        {impayees.length === 0 ? <p>Tout est payé.</p> : (
          <>
            <ul className="lignes serrees">{impayees.map((c) => <li key={c.id}><b>{c.prenom} {c.nom}, {c.classe}</b><small>{c.numero}, {prixLisible(montantDe(c))}{c.relanceLe && `, relancé le ${jourLong(c.relanceLe)}`}</small></li>)}</ul>
            <div className="pile suite">
              {!passee && (aRelancer.length > 0
                ? <Confirmer nom={`Envoyer un rappel (${aRelancer.length})`} question={`${aRelancer.length} mail${aRelancer.length > 1 ? 's partent' : ' part'}\u00a0: combien payer, où, et avant quand.`} oui="Envoyer" faire={() => void lancer(() => stockage.bde.ventes.envoyer(v.id, 'relance', aRelancer.map((c) => c.id)), (r) => dire(`${r.envoyes} rappel${r.envoyes > 1 ? 's envoyés' : ' envoyé'}.`))} />
                : <p className="lieu">Rappel envoyé. Attends 3 jours avant le suivant.</p>)}
              {passee && <Confirmer nom={`Annuler les impayées (${impayees.length})`} question="Chaque élève reçoit un mail. Tu peux encore rétablir une commande après." oui="Annuler les impayées" faire={() => void lancer(() => stockage.bde.ventes.annulerImpayees(v.id, false), (n) => dire(`${n} commande${n > 1 ? 's annulées' : ' annulée'}.`))} />}
            </div>
          </>
        )}
        {!passee && <p className="lieu">Dernier jour pour payer&nbsp;: {jourLong(v.limitePaiement)}. Le site n'annule jamais rien tout seul.</p>}
      </section>
    </>
  )
}
