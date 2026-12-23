import { useState } from 'react'
import { Champ, Confirmer, Probleme, useAction } from '../../../composants/Champs.tsx'
import { ChampsEleve, ChampsProduit, saisieVide } from '../../../composants/FormulaireCommande.tsx'
import { csvCommandes, dejaPaye, estUnDouble, montantDe, NOMS_ETATS_COMMANDE, ORDRE_ETATS, resteAPayer } from '../../../domaine/boutique/commandes.ts'
import { jourCourt, jourLong } from '../../../domaine/dates.ts'
import { prixLisible } from '../../../domaine/etats.ts'
import { simplifier } from '../../../domaine/tournoi/inscription.ts'
import type { Commande, CommandeSaisie } from '../../../domaine/types.ts'
import { useSite } from '../../../site.tsx'
import type { VenteBde } from '../../../stockage/contrat.ts'
import { outilsDemo, stockage } from '../../../stockage/index.ts'
import { telecharger } from '../../../telecharger.ts'

const g = stockage.bde.ventes

/** Demande une phrase, puis agit. */
function AvecPhrase({ nom, question, aide, exemple, oui, faire }: { nom: string; question: string; aide: string; exemple: string; oui: string; faire: (phrase: string) => void }) {
  const [ouvert, setOuvert] = useState(false)
  const [phrase, setPhrase] = useState('')
  if (!ouvert) return <button type="button" className="bouton second" onClick={() => setOuvert(true)}>{nom}</button>
  return (
    <div className="confirmer">
      <Champ nom={question} aide={aide}>{(id) => <input id={id} value={phrase} maxLength={140} placeholder={exemple} onChange={(e) => setPhrase(e.target.value)} />}</Champ>
      <button type="button" className="bouton" onClick={() => faire(phrase)}>{oui}</button>
      <button type="button" className="bouton second" onClick={() => setOuvert(false)}>Non, revenir</button>
    </div>
  )
}

export const decrire = (c: Commande) => `${c.quantite > 1 ? `${c.quantite} pulls, ` : ''}${c.couleur.toLowerCase()} ${c.taille}`

function Fiche({ c, d }: { c: Commande; d: VenteBde }) {
  const { erreur, occupe, lancer } = useAction()
  const [note, setNote] = useState(c.note)
  const recu = dejaPaye(c, d.paiements)
  const reste = resteAPayer(c, d.paiements)
  const agir = (action: () => ReturnType<typeof g.reculer>) => void lancer(action)
  return (
    <li>
      <details>
        <summary>
          <b>{c.prenom} {c.nom}</b><span className={`pastille ${c.etat}`}>{NOMS_ETATS_COMMANDE[c.etat]}</span>
          <small>{c.numero}, {c.classe}, {decrire(c)}{c.veutAnnuler && ', veut annuler'}{c.note && ', note'}</small>
        </summary>
        {c.veutAnnuler && (
          <div className="confirmer">
            <p>L'élève veut annuler et dit que sa famille a déjà payé. Vérifie avec la comptable.</p>
            <button type="button" className="bouton second" onClick={() => agir(() => g.garder(c.id))}>Garder la commande</button>
          </div>
        )}
        {estUnDouble(c, d.commandes) && <p className="alerte">Doublon possible : le même élève a réservé deux fois le même pull.</p>}
        <dl className="fiche">
          <div><dt>Montant</dt><dd>{prixLisible(montantDe(c))}{recu > 0 && reste > 0 && `, ${prixLisible(recu)} reçus, il manque ${prixLisible(reste)}`}{c.acceptee && ', accepté comme ça'}</dd></div>
          <div><dt>Mail</dt><dd className="long">{c.mail || 'aucun'}</dd></div>
          <div><dt>Réservé le</dt><dd>{jourLong(c.le)}</dd></div>
          {c.relanceLe && <div><dt>Relancé le</dt><dd>{jourLong(c.relanceLe)}</dd></div>}
          {c.etat === 'annulee' && <div><dt>Raison</dt><dd>{c.raison}</dd></div>}
        </dl>
        <form className="note" onSubmit={(e) => { e.preventDefault(); agir(() => g.noter(c.id, note)) }}>
          <Champ nom="Note du BDE" aide="L'élève ne la voit pas.">{(id) => <input id={id} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />}</Champ>
          {note.trim() !== c.note && <button type="submit" className="bouton second">Enregistrer la note</button>}
        </form>
        <Probleme>{erreur}</Probleme>
        <div className="pile">
          {c.etat === 'reservee' && <AvecPhrase nom="Marquer payé à la main" question="Comment le sais-tu ?" aide="Cette phrase va dans la note et l'historique." exemple="Vu avec la comptable" oui={`Noter ${prixLisible(reste)} payés`} faire={(p) => agir(() => g.payerALaMain(c.id, p))} />}
          {c.etat === 'arrivee' && <button type="button" className="bouton" disabled={occupe} onClick={() => agir(() => g.remettre(c.id))}>Pull remis</button>}
          {!['reservee', 'annulee'].includes(c.etat) && <Confirmer nom="Revenir un cran en arrière" question={c.etat === 'payee' ? 'La commande redevient « réservé ». Son paiement retourne dans « à traiter ».' : "Pour corriger une erreur. Aucun mail ne part."} oui="Revenir en arrière" faire={() => agir(() => g.reculer(c.id))} />}
          {!['annulee', 'remise'].includes(c.etat) && <AvecPhrase nom="Annuler la commande" question="Pourquoi ?" aide={`L'élève lira cette raison dans un mail.${recu > 0 ? ` ${prixLisible(recu)} iront dans « à rembourser ».` : ''}${c.lot ? ' Attention, ce pull est déjà commandé au fournisseur.' : ''}`} exemple="tu l'as demandé" oui="Annuler la commande" faire={(p) => agir(() => g.annuler(c.id, p))} />}
          {c.etat === 'annulee' && <button type="button" className="bouton second" disabled={occupe} onClick={() => agir(() => g.retablir(c.id))}>Rétablir la commande</button>}
        </div>
        <details className="plus">
          <summary>Historique</summary>
          <ul className="historique">{c.historique.toReversed().map((h, i) => <li key={i}><small>{jourCourt(h.le)}, {h.heure.replace(':', ' h ')}, {h.qui === 'eleve' ? "l'élève" : outilsDemo ? 'membre du BDE (démo)' : 'membre du BDE'}</small>{h.texte}</li>)}</ul>
        </details>
      </details>
    </li>
  )
}

/** Aussi utilisé pour ceux qui ont payé sans réserver. */
export function AjouterCommande({ d, depart = {}, pour, fini }: { d: VenteBde; depart?: Partial<CommandeSaisie>; pour?: string; fini: (numero?: string) => void }) {
  const p = d.vente.produits[0]!
  const [s, changer] = useState<CommandeSaisie>({ ...saisieVide(p), ...depart })
  const { erreur, occupe, lancer } = useAction()
  return (
    <form className="formulaire" noValidate onSubmit={(e) => { e.preventDefault(); void lancer(() => g.ajouterCommande(d.vente.id, s, pour), fini) }}>
      {outilsDemo && !pour && <div className="note-demo"><p>C'est une démo : n'écris pas de vrais noms.</p><button type="button" className="bouton second" onClick={() => changer({ ...s, ...outilsDemo!.exempleCommande() })}>Remplir avec un exemple</button></div>}
      <ChampsProduit s={s} changer={changer} p={p} />
      <ChampsEleve s={s} changer={changer} mailFacultatif />
      <Probleme>{erreur}</Probleme>
      <div className="actions"><button type="button" className="bouton second" onClick={() => fini()}>Annuler</button><button type="submit" className="bouton" disabled={occupe}>Créer la commande</button></div>
    </form>
  )
}

export function Chiffres({ d }: { d: VenteBde }) {
  const { resume: r } = d
  return (
    <dl className="chiffres">
      <div><dt>Commandes</dt><dd>{r.commandes}</dd><small>{r.articles} pulls</small></div>
      <div><dt>Attendu</dt><dd>{prixLisible(r.attendu)}</dd></div>
      <div><dt>Payé</dt><dd>{prixLisible(r.paye)}</dd></div>
      <div><dt>Manque</dt><dd>{prixLisible(r.manque)}</dd></div>
    </dl>
  )
}

export function Commandes({ d }: { d: VenteBde }) {
  const { reglages, aujourdhui } = useSite()
  const [cherche, setCherche] = useState('')
  const [etat, setEtat] = useState('')
  const [classe, setClasse] = useState('')
  const [taille, setTaille] = useState('')
  const [ajoute, setAjoute] = useState(false)
  const { erreur, lancer } = useAction()
  if (d.bilan && d.commandes.length === 0) return <p className="statut"><b>Données effacées le {jourLong(d.bilan.le)}.</b> Il reste les totaux : {d.bilan.commandes} commandes, {d.bilan.articles} pulls, {prixLisible(d.bilan.paye)} payés.</p>
  const mots = simplifier(cherche).split(' ').filter(Boolean)
  const vues = d.commandes.filter((c) => (!etat || c.etat === etat) && (!classe || c.classe === classe) && (!taille || c.taille === taille) && mots.every((m) => simplifier(`${c.prenom} ${c.nom} ${c.numero}`).includes(m)))
  const tailles = [...new Set([...d.vente.produits[0]!.tailles, ...d.commandes.map((c) => c.taille)])]
  const filtre = etat || classe || taille || cherche
  const aRendre = d.remboursements.filter((r) => !r.fait)
  return (
    <>
      <Chiffres d={d} />
      <Probleme>{erreur}</Probleme>
      {aRendre.length > 0 && (
        <section>
          <h2>À rembourser</h2>
          <p>Le site ne rembourse rien. La comptable le fait, puis tu coches ici.</p>
          <ul className="lignes">{aRendre.map((r) => <li key={r.id}><b>{r.qui}{r.classe && `, ${r.classe}`} : {prixLisible(r.montant)}</b><span>{r.raison}</span><button type="button" className="bouton second" onClick={() => void lancer(() => g.rembourser(r.id))}>C'est remboursé</button></li>)}</ul>
        </section>
      )}
      <section>
        <div className="filtres">
          <Champ nom="Chercher">{(id) => <input id={id} type="search" value={cherche} placeholder="Nom ou numéro" onChange={(e) => setCherche(e.target.value)} />}</Champ>
          <Champ nom="État">{(id) => <select id={id} value={etat} onChange={(e) => setEtat(e.target.value)}><option value="">Tous</option>{ORDRE_ETATS.map((e) => <option key={e} value={e}>{NOMS_ETATS_COMMANDE[e]}</option>)}</select>}</Champ>
          <Champ nom="Classe">{(id) => <select id={id} value={classe} onChange={(e) => setClasse(e.target.value)}><option value="">Toutes</option>{reglages.classes.map((c) => <option key={c}>{c}</option>)}</select>}</Champ>
          <Champ nom="Taille">{(id) => <select id={id} value={taille} onChange={(e) => setTaille(e.target.value)}><option value="">Toutes</option>{tailles.map((t) => <option key={t}>{t}</option>)}</select>}</Champ>
        </div>
        <p className="lieu" role="status">{vues.length} commande{vues.length > 1 ? 's' : ''}{filtre ? ' trouvée' : ''}{filtre && vues.length > 1 ? 's' : ''}</p>
        <ul className="lignes commandes">{vues.map((c) => <Fiche key={c.id} c={c} d={d} />)}</ul>
      </section>
      {ajoute ? <section><h2>Ajouter une commande</h2><AjouterCommande d={d} fini={() => setAjoute(false)} /></section> : (
        <div className="pile suite">
          <button type="button" className="bouton second" onClick={() => setAjoute(true)}>Ajouter une commande</button>
          <button type="button" className="bouton second" disabled={vues.length === 0} onClick={() => telecharger(`commandes-${aujourdhui}.csv`, csvCommandes(vues, d.paiements))}>Exporter en CSV<small>{filtre ? 'les commandes trouvées' : 'toutes les commandes'}, lisible dans Excel</small></button>
        </div>
      )}
    </>
  )
}
