import { useState } from 'react'
import { Champ, Confirmer, Probleme, useAction } from '../../../composants/Champs.tsx'
import { ChampsDuDestinataire, ChampsOptions, ChoixProduit, prendre } from '../../../composants/ChampsEvenement.tsx'
import { ChampsEleve, ChampsProduit, saisieVide } from '../../../composants/FormulaireCommande.tsx'
import { csvCommandes, dejaPaye, estUnDouble, montantDe, nomEtat, ORDRE_ETATS, resteAPayer } from '../../../domaine/boutique/commandes.ts'
import { compter, csvEvenement, optionsDe, restant } from '../../../domaine/boutique/evenements.ts'
import { jourCourt, jourLong } from '../../../domaine/dates.ts'
import { pluriel, prixLisible } from '../../../domaine/etats.ts'
import { simplifier } from '../../../domaine/tournoi/inscription.ts'
import type { Commande, CommandeSaisie, Vente } from '../../../domaine/types.ts'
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

const SIGNE = (c: Commande) => (c.pour ? (c.pour.signe ? ', signé' : ', anonyme') : '')
export const quoi = (c: Commande, v: Vente) => (v.genre === 'pulls' ? decrire(c) : [compter(v.produits.find((p) => p.id === c.produitId)?.nom ?? 'article', c.quantite), optionsDe(c)].filter(Boolean).join(', ') + SIGNE(c))

/** Pour un envoi anonyme, voir les deux noms ensemble laisse une trace. */
function PourQui({ c }: { c: Commande }) {
  const [vu, setVu] = useState(c.pour?.signe ?? true)
  if (!c.pour) return null
  if (!vu) return <button type="button" className="bouton second" onClick={() => void stockage.bde.evenements.voirAcheteur(c.id).then((r) => r.ok && setVu(true))}>Voir pour qui<small>envoi anonyme&nbsp;: ce sera noté dans l'historique</small></button>
  return (
    <dl className="fiche">
      <div><dt>Pour</dt><dd>{c.pour.prenom} {c.pour.initiale}., {c.pour.classe}</dd></div>
      <div><dt>Petit mot</dt><dd className="long">{c.pour.mot || 'aucun'}</dd></div>
      <div><dt>Envoi</dt><dd>{c.pour.signe ? 'signé' : 'anonyme'}</dd></div>
      {c.etiquette && <div><dt>Étiquette</dt><dd>{c.etiquette}</dd></div>}
    </dl>
  )
}

export const decrire = (c: Commande) => `${c.quantite > 1 ? `${c.quantite} pulls, ` : ''}${c.couleur.toLowerCase()} ${c.taille}`

function Fiche({ c, d }: { c: Commande; d: VenteBde }) {
  const { erreur, occupe, lancer } = useAction()
  const [note, setNote] = useState(c.note)
  const recu = dejaPaye(c, d.paiements)
  const reste = resteAPayer(c, d.paiements)
  const { genre } = d.vente
  const place = c.paiement === 'sur-place'
  const payer = (moyen: 'especes' | 'carte') => void lancer(() => stockage.bde.evenements.encaisser([c.id], moyen))
  const agir = (action: () => ReturnType<typeof g.reculer>) => void lancer(action)
  return (
    <li>
      <details>
        <summary>
          <b>{c.prenom} {c.nom}</b><span className={`pastille ${c.etat}`}>{nomEtat(c.etat, genre)}</span>
          <small>{c.numero}, {c.classe}, {quoi(c, d.vente)}{c.veutAnnuler && ', veut annuler'}{c.note && ', note'}</small>
        </summary>
        {c.veutAnnuler && (
          <div className="confirmer">
            <p>L'élève veut annuler et dit que sa famille a déjà payé. Vérifie avec la comptable.</p>
            <button type="button" className="bouton second" onClick={() => agir(() => g.garder(c.id))}>Garder la commande</button>
          </div>
        )}
        {estUnDouble(c, d.commandes) && <p className="alerte">Doublon possible&nbsp;: le même élève a réservé deux fois la même chose.</p>}
        <dl className="fiche">
          <div><dt>Montant</dt><dd>{prixLisible(montantDe(c))}{recu > 0 && reste > 0 && `, ${prixLisible(recu)} reçus, il manque ${prixLisible(reste)}`}{c.acceptee && ', accepté comme ça'}</dd></div>
          <div><dt>Mail</dt><dd className="long">{c.mail || 'aucun'}</dd></div>
          <div><dt>Réservé le</dt><dd>{jourLong(c.le)}</dd></div>
          {c.relanceLe && <div><dt>Relancé le</dt><dd>{jourLong(c.relanceLe)}</dd></div>}
          {c.etat === 'annulee' && <div><dt>Raison</dt><dd>{c.raison}</dd></div>}
        </dl>
        <PourQui c={c} />
        <form className="note" onSubmit={(e) => { e.preventDefault(); agir(() => g.noter(c.id, note)) }}>
          <Champ nom="Note du BDE" aide="L'élève ne la voit pas.">{(id) => <input id={id} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />}</Champ>
          {note.trim() !== c.note && <button type="submit" className="bouton second">Enregistrer la note</button>}
        </form>
        <Probleme>{erreur}</Probleme>
        <div className="pile">
          {c.etat === 'reservee' && place && <div className="actions"><button type="button" className="bouton" disabled={occupe} onClick={() => payer('especes')}>Payé en espèces</button><button type="button" className="bouton" disabled={occupe} onClick={() => payer('carte')}>Payé par carte</button></div>}
          {c.etat === 'reservee' && !place && <AvecPhrase nom="Marquer payé à la main" question="Comment le sais-tu&nbsp;?" aide="Cette phrase va dans la note et l'historique." exemple="Vu avec la comptable" oui={`Noter ${prixLisible(reste)} payés`} faire={(p) => agir(() => g.payerALaMain(c.id, p))} />}
          {c.etat === 'arrivee' && <button type="button" className="bouton" disabled={occupe} onClick={() => agir(() => g.remettre(c.id))}>Pull remis</button>}
          {!['reservee', 'annulee'].includes(c.etat) && <Confirmer nom="Revenir un cran en arrière" question={c.etat === 'payee' ? 'La commande redevient «\u00a0réservé\u00a0». ' + (place ? 'Son paiement est effacé.' : 'Son paiement retourne dans «\u00a0à traiter\u00a0».') : "Pour corriger une erreur. Aucun mail ne part."} oui="Revenir en arrière" faire={() => agir(() => g.reculer(c.id))} />}
          {!['annulee', 'remise'].includes(c.etat) && <AvecPhrase nom="Annuler la commande" question="Pourquoi&nbsp;?" aide={`${c.etiquette ? 'Son étiquette est déjà imprimée\u00a0: pense à la jeter. ' : ''}L'élève lira cette raison dans un mail.${recu > 0 ? ` ${prixLisible(recu)} iront dans «\u00a0à rembourser\u00a0».` : ''}${c.lot ? ' Attention, ce pull est déjà commandé au fournisseur.' : ''}`} exemple="tu l'as demandé" oui="Annuler la commande" faire={(p) => agir(() => g.annuler(c.id, p))} />}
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

const VIDE: CommandeSaisie = { prenom: '', nom: '', classe: '', mail: '', taille: '', couleur: '', quantite: 1, pour: null }

/** Aussi utilisé pour ceux qui ont payé sans réserver. */
export function AjouterCommande({ d, depart = {}, pour, fini }: { d: VenteBde; depart?: Partial<CommandeSaisie>; pour?: string; fini: (numero?: string) => void }) {
  const v = d.vente
  const [s, changer] = useState<CommandeSaisie>(() => (v.genre === 'evenement' ? (v.produits.length === 1 ? prendre({ ...VIDE, ...depart }, v.produits[0]!) : { ...VIDE, ...depart }) : { ...saisieVide(v.produits[0]!), ...depart }))
  const p = v.genre === 'evenement' ? v.produits.find((x) => x.id === s.produitId) : v.produits[0]
  const restes = Object.fromEntries(v.produits.map((x) => [x.id, restant(x, d.commandes)]))
  const { erreur, occupe, lancer } = useAction()
  return (
    <form className="formulaire" noValidate onSubmit={(e) => { e.preventDefault(); void lancer(() => g.ajouterCommande(d.vente.id, s, pour), fini) }}>
      {outilsDemo && !pour && <div className="note-demo"><p>C'est une démo&nbsp;: n'écris pas de vrais noms.</p><button type="button" className="bouton second" onClick={() => changer({ ...s, ...outilsDemo!.exempleCommande(), taille: s.taille, couleur: s.couleur, ...(p?.destinataire ? { pour: { ...outilsDemo!.exemplePour(), signe: s.pour?.signe ?? null } } : {}) })}>Remplir avec un exemple</button></div>}
      {v.genre === 'pulls' && p && <ChampsProduit s={s} changer={changer} p={p} />}
      {v.genre === 'evenement' && <ChoixProduit v={v} restant={restes} choisi={p?.id} choisir={(x) => changer(prendre(s, x))} />}
      {v.genre === 'evenement' && p && <><ChampsOptions s={s} changer={changer} p={p} reste={restes[p.id] ?? null} /><ChampsDuDestinataire s={s} changer={changer} p={p} /><h3>Celui qui paie</h3></>}
      <ChampsEleve s={s} changer={changer} mailFacultatif />
      <Probleme>{erreur}</Probleme>
      <div className="actions"><button type="button" className="bouton second" onClick={() => fini()}>Annuler</button><button type="submit" className="bouton" disabled={occupe || !p}>Créer la commande</button></div>
    </form>
  )
}

export function Chiffres({ d }: { d: VenteBde }) {
  const { resume: r } = d
  return (
    <dl className="chiffres">
      <div><dt>Commandes</dt><dd>{r.commandes}<small>{r.articles} {d.vente.genre === 'pulls' ? 'pull' : 'article'}{r.articles > 1 && 's'}</small></dd></div>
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
  const { vente: v } = d
  const pulls = v.genre === 'pulls'
  const etats = ORDRE_ETATS.filter((e) => pulls || (e !== 'commandee' && e !== 'arrivee'))
  const [ajoute, setAjoute] = useState(false)
  const { erreur, lancer } = useAction()
  if (d.bilan && d.commandes.length === 0) return <p className="statut"><b>Données effacées le {jourLong(d.bilan.le)}.</b> Il reste les totaux&nbsp;: {pluriel(d.bilan.commandes, 'commande')}, {pluriel(d.bilan.articles, pulls ? 'pull' : 'article')}, {prixLisible(d.bilan.paye)} payés.</p>
  const mots = simplifier(cherche).split(' ').filter(Boolean)
  const vues = d.commandes.filter((c) => (!etat || c.etat === etat) && (!classe || c.classe === classe) && (!taille || (pulls ? c.taille : c.produitId) === taille) && mots.every((m) => simplifier(`${c.prenom} ${c.nom} ${c.numero}`).includes(m)))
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
          <p>Le site ne rembourse rien. {v.produits.some((p) => p.paiement === 'ecole-directe') ? 'La comptable le fait, puis tu coches ici.' : 'Rends l’argent au stand, puis coche ici.'}</p>
          <ul className="lignes">{aRendre.map((r) => <li key={r.id}><b>{r.qui}{r.classe && `, ${r.classe}`} : {prixLisible(r.montant)}</b><span>{r.raison}</span><button type="button" className="bouton second" onClick={() => void lancer(() => g.rembourser(r.id))}>C'est remboursé</button></li>)}</ul>
        </section>
      )}
      <section>
        <div className="filtres">
          <Champ nom="Chercher">{(id) => <input id={id} type="search" value={cherche} placeholder="Nom ou numéro" onChange={(e) => setCherche(e.target.value)} />}</Champ>
          <Champ nom="État">{(id) => <select id={id} value={etat} onChange={(e) => setEtat(e.target.value)}><option value="">Tous</option>{etats.map((e) => <option key={e} value={e}>{nomEtat(e, v.genre)}</option>)}</select>}</Champ>
          <Champ nom="Classe">{(id) => <select id={id} value={classe} onChange={(e) => setClasse(e.target.value)}><option value="">Toutes</option>{reglages.classes.map((c) => <option key={c}>{c}</option>)}</select>}</Champ>
          {!pulls && v.produits.length > 1 && <Champ nom="Produit">{(id) => <select id={id} value={taille} onChange={(e) => setTaille(e.target.value)}><option value="">Tous</option>{v.produits.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select>}</Champ>}
          {pulls && <Champ nom="Taille">{(id) => <select id={id} value={taille} onChange={(e) => setTaille(e.target.value)}><option value="">Toutes</option>{tailles.map((t) => <option key={t}>{t}</option>)}</select>}</Champ>}
        </div>
        <p className="lieu" role="status">{vues.length} commande{vues.length > 1 ? 's' : ''}{filtre ? ' trouvée' : ''}{filtre && vues.length > 1 ? 's' : ''}</p>
        <ul className="lignes commandes">{vues.map((c) => <Fiche key={c.id} c={c} d={d} />)}</ul>
      </section>
      {ajoute ? <section><h2>Ajouter une commande</h2><AjouterCommande d={d} fini={() => setAjoute(false)} /></section> : (
        <div className="pile suite">
          <button type="button" className="bouton second" onClick={() => setAjoute(true)}>Ajouter une commande</button>
          <button type="button" className="bouton second" disabled={vues.length === 0} onClick={() => telecharger(`commandes-${aujourdhui}.csv`, pulls ? csvCommandes(vues, d.paiements) : csvEvenement(vues, v, (c) => nomEtat(c.etat, v.genre)))}>Exporter en CSV<small>{filtre ? 'les commandes trouvées' : 'toutes les commandes'}{pulls ? ', lisible dans Excel' : ', sans les petits mots ni le nom des anonymes'}</small></button>
        </div>
      )}
    </>
  )
}
