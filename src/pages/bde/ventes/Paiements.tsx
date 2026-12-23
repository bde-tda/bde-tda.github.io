import { useState } from 'react'
import { Case, Champ, Confirmer, Copier, Probleme, useAction } from '../../../composants/Champs.tsx'
import type { Cas } from '../../../domaine/boutique/comparer.ts'
import { dejaPaye, montantDe, resteAPayer } from '../../../domaine/boutique/commandes.ts'
import { ajouterJours, jourCourt, jourLong } from '../../../domaine/dates.ts'
import { pluriel, prixLisible } from '../../../domaine/etats.ts'
import type { Commande } from '../../../domaine/types.ts'
import { useSite } from '../../../site.tsx'
import type { Envoi, VenteBde } from '../../../stockage/contrat.ts'
import { stockage } from '../../../stockage/index.ts'
import { AjouterCommande, quoi } from './Commandes.tsx'
import { Importer } from './Importer.tsx'

const g = stockage.bde.ventes
const direEnvoi = (e: Envoi) => `${pluriel(e.envoyes, 'mail envoyé', 'mails envoyés')}.${e.sansAdresse ? ` ${pluriel(e.sansAdresse, 'élève', 'élèves')} sans adresse\u00a0: préviens-les de vive voix.` : ''}`

/** « CREPIN Eloise » → nom et prénom : la comptable écrit le nom de famille en majuscules. */
function separer(complet: string): { nom: string; prenom: string } {
  const joli = (s: string) => s.toLowerCase().replace(/(^|[\s'’-])\p{L}/gu, (l) => l.toUpperCase())
  const mots = complet.replace(/^(M\.|Mme|Mlle|Famille)\s+/i, '').split(/\s+/)
  const grands = mots.filter((m) => m === m.toUpperCase() && m.length > 1)
  if (grands.length === 0 || grands.length === mots.length) return { nom: joli(mots[0] ?? ''), prenom: joli(mots.slice(1).join(' ')) }
  return { nom: joli(grands.join(' ')), prenom: mots.filter((m) => !grands.includes(m)).join(' ') }
}

function Surs({ d, dire }: { d: VenteBde; dire: (m: string) => void }) {
  const { surs } = d.comparaison!
  const [ecartes, setEcartes] = useState<string[]>([])
  const { erreur, occupe, lancer } = useAction()
  const choisis = surs.filter((c) => !ecartes.includes(c.cle))
  const total = choisis.reduce((n, c) => n + c.montant, 0)
  return (
    <section>
      <h2>Payé et réservé <small className="compte">{surs.length}</small></h2>
      {surs.length === 0 ? <p>Rien à valider.</p> : (
        <>
          <p>Le nom et le montant sont justes. Décoche si tu as un doute.</p>
          <ul className="lignes serrees">
            {surs.map((c) => (
              <li key={c.cle}><Case coche={!ecartes.includes(c.cle)} changer={(v) => setEcartes(v ? ecartes.filter((x) => x !== c.cle) : [...ecartes, c.cle])}><b>{c.nom}</b>, {prixLisible(c.montant)}<small>{c.commandes.map((id) => d.commandes.find((x) => x.id === id)!).map((x) => `${x.numero} ${x.prenom} ${x.nom}, ${x.classe}`).join(' et ')}</small></Case></li>
            ))}
          </ul>
          <Probleme>{erreur}</Probleme>
          {choisis.length > 0 && <Confirmer principal nom={`Valider ${pluriel(choisis.length, 'élève')} (${prixLisible(total)})`} question={`${pluriel(choisis.reduce((n, c) => n + c.commandes.length, 0), 'commande passe', 'commandes passent')} en «\u00a0payé\u00a0», pour ${prixLisible(total)}.`} oui="Valider les paiements" faire={() => void lancer(() => g.validerSurs(d.vente.id, choisis.map((c) => c.cle)), (n) => dire(`${pluriel(n, 'commande payée', 'commandes payées')}.`))} />}
          {occupe && <p role="status">Un instant…</p>}
        </>
      )}
    </section>
  )
}

function Confirmations({ d, dire }: { d: VenteBde; dire: (m: string) => void }) {
  const { erreur, occupe, lancer } = useAction()
  const attendent = d.commandes.filter((c) => c.etat === 'payee' && !c.confirmeLe)
  if (attendent.length === 0) return null
  return (
    <section className="priorite">
      <h2>Prévenir les familles</h2>
      <p>{pluriel(attendent.length, "commande payée n'a", "commandes payées n'ont")} pas encore reçu le mail «&nbsp;Paiement reçu&nbsp;».</p>
      <Probleme>{erreur}</Probleme>
      <button type="button" className="bouton" disabled={occupe} onClick={() => void lancer(() => g.envoyer(d.vente.id, 'paiement', attendent.map((c) => c.id)), (e) => dire(direEnvoi(e)))}>Envoyer le mail</button>
    </section>
  )
}

const Lignes = ({ c }: { c: Cas }) => c.lignes.length > 0 && <p className="lieu">Liste&nbsp;: {c.lignes.map((l) => [l.nom, l.classe || 'sans classe', l.montant === null ? `«\u00a0${l.brut}\u00a0»` : prixLisible(l.montant), l.date && jourCourt(l.date)].filter(Boolean).join(', ')).join(' / ')}</p>

function CarteCas({ c, d }: { c: Cas; d: VenteBde }) {
  const { erreur, occupe, lancer } = useAction()
  return (
    <li>
      <b>{c.question}</b>
      <Lignes c={c} />
      <Probleme>{erreur}</Probleme>
      <div className="pile">
        {c.reponses.map((r) => <button key={r.id} type="button" className={`bouton place${r.conseillee ? ' conseillee' : ''}`} disabled={occupe} onClick={() => void lancer(() => g.trancher(d.vente.id, c.cle, r.id))}>{r.texte}{r.conseillee && <small>Le plus probable</small>}</button>)}
      </div>
    </li>
  )
}

function SansReservation({ c, d, dire }: { c: Cas; d: VenteBde; dire: (m: string) => void }) {
  const { erreur, occupe, lancer } = useAction()
  const [mode, setMode] = useState<'' | 'creer' | 'relier'>('')
  const [choix, setChoix] = useState('')
  const { reglages } = useSite()
  const prix = d.vente.produits[0]!.prix ?? 0
  const reservees = d.commandes.filter((x) => x.etat === 'reservee' && x.paiement === 'ecole-directe')
  const classe = reglages.classes.find((x) => x.toLowerCase() === c.classe.toLowerCase()) ?? ''
  return (
    <li>
      <b>{c.question}</b>
      <Lignes c={c} />
      <Probleme>{erreur}</Probleme>
      {mode === 'creer' ? <AjouterCommande d={d} pour={c.cle} depart={{ ...separer(c.nom), classe, quantite: prix && c.montant % prix === 0 ? Math.max(1, c.montant / prix) : 1 }} fini={(numero) => { setMode(''); if (numero) dire(`Commande ${numero} créée.`) }} /> : mode === 'relier' ? (
        <div className="pile">
          <Champ nom="Quelle commande&nbsp;?">{(id) => <select id={id} value={choix} onChange={(e) => setChoix(e.target.value)}><option value="">Choisis</option>{reservees.map((x) => <option key={x.id} value={x.id}>{x.numero} {x.prenom} {x.nom}, {x.classe}</option>)}</select>}</Champ>
          <button type="button" className="bouton" disabled={occupe || !choix} onClick={() => void lancer(() => g.relier(d.vente.id, c.cle, choix))}>Relier</button>
          <button type="button" className="bouton second" onClick={() => setMode('')}>Annuler</button>
        </div>
      ) : (
        <div className="pile">
          <button type="button" className="bouton second" onClick={() => setMode('creer')}>Créer sa commande<small>si tu connais sa taille et sa couleur</small></button>
          {reservees.length > 0 && <button type="button" className="bouton second" onClick={() => setMode('relier')}>C'est quelqu'un qui a réservé</button>}
          {c.reponses.map((r) => <Confirmer key={r.id} nom={r.texte} question={`${prixLisible(c.montant)} seront mis de côté\u00a0: ce n'est pas pour cette vente.`} oui="Oui, mettre de côté" faire={() => void lancer(() => g.trancher(d.vente.id, c.cle, r.id))} />)}
        </div>
      )}
    </li>
  )
}

function PasPayees({ d, commandes, dire }: { d: VenteBde; commandes: Commande[]; dire: (m: string) => void }) {
  const { aujourdhui } = useSite()
  const { erreur, occupe, lancer } = useAction()
  const [sur, setSur] = useState(false)
  const { vente: v, liste } = d
  const passee = aujourdhui > v.limitePaiement
  const derniere = liste !== null && liste.arreteeAu >= v.limitePaiement
  const aRelancer = commandes.filter((c) => !c.veutAnnuler && (!c.relanceLe || ajouterJours(c.relanceLe, 3) <= aujourdhui))
  const aAnnuler = commandes.filter((c) => !c.veutAnnuler && dejaPaye(c, d.paiements) === 0)
  return (
    <section>
      <h2>Réservé mais pas payé <small className="compte">{commandes.length}</small></h2>
      {commandes.length === 0 ? <p>Personne.</p> : (
        <>
          <ul className="lignes serrees">
            {commandes.map((c) => <li key={c.id}><b>{c.prenom} {c.nom}, {c.classe}</b><small>{c.numero}, {quoi(c, d.vente)}, {resteAPayer(c, d.paiements) < montantDe(c) ? `il manque ${prixLisible(resteAPayer(c, d.paiements))}` : prixLisible(montantDe(c))}{c.relanceLe && `, relancé le ${jourCourt(c.relanceLe)}`}{c.veutAnnuler && ', veut annuler'}</small></li>)}
          </ul>
          <Probleme>{erreur}</Probleme>
          <div className="pile suite">
            {!passee && (aRelancer.length > 0
              ? <Confirmer nom={`Relancer ${pluriel(aRelancer.length, 'élève')}`} question={`${pluriel(aRelancer.length, 'mail part', 'mails partent')} avec le reste à payer et la date limite.`} oui="Envoyer la relance" faire={() => void lancer(() => g.envoyer(v.id, 'relance', aRelancer.map((c) => c.id)), (e) => dire(direEnvoi(e)))} />
              : <p className="lieu">Relance envoyée. Attends 3 jours avant la suivante.</p>)}
            {passee && aAnnuler.length > 0 && (derniere || sur
              ? <Confirmer nom={`Annuler les ${aAnnuler.length} impayées`} question="Chaque élève reçoit un mail. Tu peux encore rétablir une commande après." oui="Annuler les impayées" faire={() => void lancer(() => g.annulerImpayees(v.id, sur), (n) => dire(`${pluriel(n, 'commande annulée', 'commandes annulées')}.`))} />
              : <p className="alerte">Avant d'annuler, importe une liste arrêtée au {jourLong(v.limitePaiement)} ou après&nbsp;: une famille a pu payer le dernier soir.</p>)}
            {passee && aAnnuler.length > 0 && !derniere && <Case coche={sur} changer={setSur}>La comptable me confirme qu'il n'y a pas d'autre paiement.</Case>}
          </div>
          {occupe && <p role="status">Un instant…</p>}
        </>
      )}
      {!passee && <p className="lieu">Date limite&nbsp;: {jourLong(v.limitePaiement)}. Le site n'annule jamais rien tout seul.</p>}
    </section>
  )
}

export function Paiements({ d }: { d: VenteBde }) {
  const [importe, setImporte] = useState(false)
  const [message, dire] = useState('')
  const { comparaison: r, liste, vente: v } = d
  if (importe) return <><h2>Nouvelle liste de la comptable</h2><Importer d={d} annuler={() => setImporte(false)} fini={() => { setImporte(false); dire('Liste lue. Rien n’est encore validé.'); window.scrollTo(0, 0) }} /></>
  const contact = `Bonjour, nous avons bien votre paiement pour «\u00a0${v.nom}\u00a0», mais il nous manque la réservation. Votre enfant peut passer au BDE, ou réserver sur notre site avant le ${jourLong(v.finVente)}\u00a0: ${new URL(`${import.meta.env.BASE_URL}${v.genre === 'pulls' ? 'pulls' : `vente/${v.slug}`}/`, location.href).href} Merci. Le BDE`
  return (
    <>
      <section className="priorite">
        <h2>Liste de la comptable</h2>
        <p>{liste ? <>Dernière liste importée le {jourLong(liste.le)} : {pluriel(liste.lignes.length, 'ligne')}.</> : 'Aucune liste importée.'}</p>
        <button type="button" className="bouton" onClick={() => { dire(''); setImporte(true) }}>Importer une nouvelle liste</button>
      </section>
      <p role="status" className={message ? 'statut' : 'sans-alerte'}>{message}</p>
      <Confirmations d={d} dire={dire} />
      {r && <Surs d={d} dire={dire} />}
      {r && (
        <section>
          <h2>Cas douteux <small className="compte">{r.douteux.length}</small></h2>
          {r.douteux.length === 0 ? <p>Aucun.</p> : <><p>Une carte, une question. Pas sûr&nbsp;? Laisse la carte&nbsp;: personne n'est relancé ni annulé en attendant.</p><ul className="lignes cas">{r.douteux.map((c) => <CarteCas key={`${c.cle}${c.genre}`} c={c} d={d} />)}</ul></>}
        </section>
      )}
      <PasPayees d={d} dire={dire} commandes={d.commandes.filter((c) => (r ? r.pasPayees.includes(c.id) : c.etat === 'reservee' && c.paiement === 'ecole-directe')).toReversed()} />
      {r && (
        <section>
          <h2>Payé mais sans réservation <small className="compte">{r.sansReservation.length}</small></h2>
          {r.sansReservation.length === 0 ? <p>Personne.</p> : (
            <>
              <ul className="lignes cas">{r.sansReservation.map((c) => <SansReservation key={c.cle} c={c} d={d} dire={dire} />)}</ul>
              <details className="plus"><summary>Comment les contacter&nbsp;?</summary><p>Le site n'a pas leur adresse. La comptable ou la vie scolaire peut envoyer ce texte&nbsp;:</p><p className="statut">{contact}</p><Copier texte={contact} nom="Copier le texte" /><Copier texte={r.sansReservation.map((c) => `${c.nom}, ${c.classe || 'classe inconnue'}, ${prixLisible(c.montant)}`).join('\n')} nom="Copier la liste des noms" /></details>
            </>
          )}
        </section>
      )}
      {r && r.dejaComptes.length > 0 && <details className="plus"><summary>Déjà comptés ({r.dejaComptes.length})</summary><ul className="lignes serrees">{r.dejaComptes.map((x) => <li key={x.nom + x.classe}>{x.nom}{x.classe && `, ${x.classe}`}, {prixLisible(x.montant)}</li>)}</ul></details>}
    </>
  )
}
