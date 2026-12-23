import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Confirmer, Probleme, useAction } from '../../../composants/Champs.tsx'
import { compter, etiquettesDe, optionsDe, pretALivrer } from '../../../domaine/boutique/evenements.ts'
import { jourLong } from '../../../domaine/dates.ts'
import type { Commande } from '../../../domaine/types.ts'
import { useSite } from '../../../site.tsx'
import type { VenteBde } from '../../../stockage/contrat.ts'
import { stockage } from '../../../stockage/index.ts'
import { aRelire } from './Mots.tsx'

const e = stockage.bde.evenements
const articles = (l: Commande[]) => l.reduce((n, c) => n + c.quantite, 0)

/** « rouge, taille S : 3 », pour acheter la bonne quantité de chaque. */
function Details({ l }: { l: Commande[] }) {
  const sortes = [...new Set(l.map(optionsDe))].filter(Boolean)
  return sortes.length === 0 ? null : <small>{sortes.map((s) => `${s}\u00a0: ${articles(l.filter((c) => optionsDe(c) === s))}`).join('\u00a0; ')}</small>
}

export function Livraison({ d }: { d: VenteBde }) {
  const { vente: v, commandes } = d
  const { aujourdhui } = useSite()
  const aller = useNavigate()
  const { erreur, occupe, lancer } = useAction()
  const [message, dire] = useState('')
  const payees = commandes.filter((c) => c.etat === 'payee' || c.etat === 'remise')
  const pretes = commandes.filter((c) => pretALivrer(c, v, aujourdhui))
  const nouvelles = pretes.filter((c) => !c.etiquette)
  const bloquees = commandes.filter((c) => c.etat === 'payee' && !pretes.includes(c))
  const lignes = etiquettesDe(commandes, v)
  const classes = [...new Set(lignes.map((l) => l.classe))]
  const livre = (id: string) => commandes.find((c) => c.id === id)!.etat === 'remise'
  const livres = lignes.filter((l) => livre(l.id)).length
  const s = (n: number) => (n > 1 ? 's' : '')
  const adresse = `/bde/ventes/${v.id}/imprimer`
  return (
    <>
      <p role="status" className={message ? 'statut' : 'sans-alerte'}>{message}</p>
      <Probleme>{erreur}</Probleme>
      <section>
        <h2>À acheter</h2>
        <ul className="lignes serrees">
          {v.produits.map((p) => {
            const [oui, non] = [payees.filter((c) => c.produitId === p.id), commandes.filter((c) => c.produitId === p.id && c.etat === 'reservee')]
            return <li key={p.id}><b>{compter(p.nom, articles(oui))}</b><Details l={oui} />{non.length > 0 && <small>et {articles(non)} réservé{s(articles(non))} mais pas payé{s(articles(non))}</small>}</li>
          })}
        </ul>
        <p className="lieu">Seul ce qui est payé compte.{aujourdhui <= v.limitePaiement && ` Le total peut monter jusqu'au ${jourLong(v.limitePaiement)}.`}</p>
      </section>

      <section>
        <h2>Étiquettes</h2>
        <p><b>{nouvelles.length} nouvelle{s(nouvelles.length)} étiquette{s(nouvelles.length)} prête{s(nouvelles.length)}.</b>{lignes.length > 0 && ` ${lignes.length} déjà imprimée${s(lignes.length)}.`}</p>
        {bloquees.length > 0 && <p className="alerte">{bloquees.length} commande{s(bloquees.length)} payée{s(bloquees.length)} attend{bloquees.length > 1 && 'ent'} encore pour le petit mot. <Link to={`/bde/ventes/${v.id}/mots`}>{aRelire(d).length > 0 ? 'Relire les mots' : 'Voir les mots'}</Link></p>}
        <div className="pile suite">
          {nouvelles.length > 0 && <Confirmer principal nom={`Préparer ${nouvelles.length} étiquette${s(nouvelles.length)}`} question="Après, ces élèves ne pourront plus changer la personne ni le petit mot." oui="Préparer les étiquettes" faire={() => void lancer(() => e.preparerEtiquettes(v.id), (ids) => void aller(`${adresse}/etiquettes`, { state: { ids } }))} />}
          {lignes.length > 0 && <Link className="bouton second" to={`${adresse}/etiquettes`}>Réimprimer toutes les étiquettes</Link>}
          {lignes.length > 0 && <Link className="bouton second" to={`${adresse}/liste`}>Liste de livraison par classe</Link>}
        </div>
        <p className="lieu">Un envoi anonyme n'a ni nom, ni classe, ni numéro de commande sur l'étiquette et sur la liste.</p>
      </section>

      {lignes.length > 0 && (
        <section>
          <h2>Livrer</h2>
          <p><b>{livres} livré{s(livres)} sur {lignes.length}.</b>{v.livraison && ` Livraison prévue\u00a0: ${jourLong(v.livraison)}.`}</p>
          {classes.map((classe) => {
            const siennes = lignes.filter((l) => l.classe === classe)
            const reste = siennes.filter((l) => !livre(l.id))
            return (
              <div key={classe}>
                <h3>{classe}</h3>
                <ul className="lignes remises">
                  {siennes.map((l) => (
                    <li key={l.id}>
                      <span><b>{l.prenom} {l.initiale}.</b><small>étiquette {l.numero}, {l.quoi}</small></span>
                      {livre(l.id) ? <span className="pastille remise">Livré</span> : <button type="button" className="bouton" disabled={occupe} aria-label={`${l.prenom} ${l.initiale}.\u00a0: livré`} onClick={() => void lancer(() => e.livrer([l.id]))}>Livré</button>}
                    </li>
                  ))}
                </ul>
                {reste.length > 1 && <div className="suite"><Confirmer nom={`Toute la classe ${classe} est livrée`} question={`${reste.length} paquets passent en «\u00a0livré\u00a0».`} oui="Oui, tout est livré" faire={() => void lancer(() => e.livrer(reste.map((l) => l.id)), (n) => dire(`${n} paquets livrés en ${classe}.`))} /></div>}
              </div>
            )
          })}
          <p className="lieu">Une erreur&nbsp;? Ouvre la commande dans «&nbsp;Commandes&nbsp;», puis «&nbsp;Revenir un cran en arrière&nbsp;».</p>
        </section>
      )}
    </>
  )
}
