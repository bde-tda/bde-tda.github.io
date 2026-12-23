import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { adresseVente } from '../composants/BandeauVente.tsx'
import { Champ, Copier, Probleme, useAction } from '../composants/Champs.tsx'
import { Lu, Titre, Vide } from '../composants/Communs.tsx'
import { ChampsPour } from '../composants/Destinataire.tsx'
import { ChoixPull, GuideTailles } from '../composants/Pull.tsx'
import { reservationsOuvertes } from '../domaine/boutique/commandes.ts'
import { compter, limiteMot, MOT_MAX, optionsDe } from '../domaine/boutique/evenements.ts'
import { jourLong } from '../domaine/dates.ts'
import { prixLisible } from '../domaine/etats.ts'
import type { PourSaisie } from '../domaine/types.ts'
import { useLecture, useSite } from '../site.tsx'
import type { MaCommande } from '../stockage/contrat.ts'
import { outilsDemo, stockage } from '../stockage/index.ts'
import type { Suite } from './Pulls.tsx'

function Modifier({ x, fini }: { x: MaCommande; fini: () => void }) {
  const [choix, setChoix] = useState({ couleur: x.commande.couleur, taille: x.commande.taille })
  const { erreur, occupe, lancer } = useAction()
  const change = choix.couleur !== x.commande.couleur || choix.taille !== x.commande.taille
  return (
    <form className="formulaire" noValidate onSubmit={(e) => { e.preventDefault(); void lancer(() => stockage.ventes.modifierCommande(x.commande.secret, choix.taille, choix.couleur), fini) }}>
      <ChoixPull p={x.produit} {...choix} changer={(c) => setChoix({ ...choix, ...c })} />
      <GuideTailles p={x.produit} />
      <Probleme>{erreur}</Probleme>
      <div className="actions">
        <button type="button" className="bouton second" onClick={fini}>Ne rien changer</button>
        <button type="submit" className="bouton" disabled={occupe || !change}>Enregistrer</button>
      </div>
    </form>
  )
}

/** Changer la personne, le mot, ou anonyme et signé. Après la limite de paiement, seul un mot refusé se réécrit. */
function ModifierPour({ x, fini }: { x: MaCommande; fini: () => void }) {
  const [pour, setPour] = useState<PourSaisie>(x.commande.pour!)
  const { erreur, occupe, lancer } = useAction()
  return (
    <form className="formulaire" noValidate onSubmit={(e) => { e.preventDefault(); void lancer(() => stockage.ventes.modifierPour(x.commande.secret, pour), fini) }}>
      {x.modifiable ? <ChampsPour x={pour} changer={setPour} p={x.produit} de={x.signature} /> : (
        <Champ nom="Nouveau petit mot" aide="Laisse vide pour livrer sans petit mot.">{(id) => <textarea id={id} rows={3} value={pour.mot} maxLength={MOT_MAX} onChange={(e) => setPour({ ...pour, mot: e.target.value })} />}</Champ>
      )}
      <Probleme>{erreur}</Probleme>
      <div className="actions">
        <button type="button" className="bouton second" onClick={fini}>Ne rien changer</button>
        <button type="submit" className="bouton" disabled={occupe}>Enregistrer</button>
      </div>
    </form>
  )
}

/** Caché au départ : on peut montrer son numéro au stand sans montrer pour qui c'est. */
function Detail({ x }: { x: MaCommande }) {
  const { pour, etat } = x.commande
  if (!pour) return null
  const suivi = { aucun: '', 'a-relire': etat === 'annulee' ? '' : "Le BDE ne l'a pas encore lu.", accepte: 'Lu et accepté par le BDE.', 'a-corriger': 'À revoir.' }[pour.etatMot]
  return (
    <details className="plus">
      <summary>Voir pour qui</summary>
      <dl className="fiche">
        <div><dt>Pour</dt><dd>{pour.prenom} {pour.initiale}., {pour.classe}</dd></div>
        <div><dt>Petit mot</dt><dd className="long">{pour.mot || 'aucun'}{suivi && <small className="ligne">{suivi}</small>}</dd></div>
        <div><dt>Envoi</dt><dd>{pour.signe ? 'signé' : 'anonyme'}</dd></div>
      </dl>
    </details>
  )
}

function Annuler({ x }: { x: MaCommande }) {
  const [ouvert, setOuvert] = useState(false)
  const { erreur, occupe, lancer } = useAction()
  const annuler = (dejaPaye: boolean) => void lancer(() => stockage.ventes.annulerCommande(x.commande.secret, dejaPaye), () => setOuvert(false))
  if (!ouvert) return <button type="button" className="bouton second" onClick={() => setOuvert(true)}>Annuler ma réservation</button>
  if (x.commande.paiement === 'sur-place') return (
    <div className="confirmer">
      <p><b>Annuler ta réservation&nbsp;?</b></p>
      <Probleme>{erreur}</Probleme>
      <button type="button" className="bouton" disabled={occupe} onClick={() => annuler(false)}>Oui, annuler</button>
      <button type="button" className="bouton second" onClick={() => setOuvert(false)}>Garder ma réservation</button>
    </div>
  )
  return (
    <div className="confirmer">
      <p><b>Ta famille a-t-elle déjà payé&nbsp;?</b></p>
      <Probleme>{erreur}</Probleme>
      <button type="button" className="bouton" disabled={occupe} onClick={() => annuler(false)}>Non, annuler la réservation</button>
      <button type="button" className="bouton second" disabled={occupe} onClick={() => annuler(true)}>Oui, prévenir le BDE</button>
      <button type="button" className="bouton second" onClick={() => setOuvert(false)}>Garder ma réservation</button>
    </div>
  )
}

/** Où en est la commande, en une phrase que l'élève comprend. */
function Etat({ x }: { x: MaCommande }) {
  const { aujourdhui } = useSite()
  const { commande: c, vente: v } = x
  const passee = aujourdhui > v.limitePaiement
  const livraison = v.livraison ? `Livraison\u00a0: ${jourLong(v.livraison)}.` : ''
  if (v.genre === 'evenement') switch (c.etat) {
    case 'reservee':
      if (c.paiement === 'ecole-directe') break
      return passee
        ? <><b>La date pour payer est passée.</b> Sans paiement, ta réservation n'est pas livrée. Une question&nbsp;? Passe voir le BDE.</>
        : <><b>Il reste {prixLisible(x.reste)} à payer</b> au BDE, en espèces ou par carte. Donne ton numéro&nbsp;: {c.numero}.</>
    case 'remise': return <b>C'est livré.</b>
    case 'annulee': break
    default: return <><b>C'est payé.</b> {livraison}</>
  }
  switch (c.etat) {
    case 'reservee':
      if (c.veutAnnuler) return <><b>Demande envoyée.</b> Le BDE vérifie le paiement avec le lycée, puis te répond.</>
      return passee
        ? <><b>La date est passée.</b> On attend la dernière liste du lycée. Si ta famille a payé à temps, ta commande est gardée.</>
        : <><b>Il reste {prixLisible(x.reste)} à payer</b> sur École Directe. Déjà payé&nbsp;? C'est normal que cette page ne le sache pas encore&nbsp;: le lycée nous envoie la liste de temps en temps.</>
    case 'payee': return <><b>C'est payé.</b> On t'écrit dès que les pulls arrivent.</>
    case 'commandee': return <><b>C'est payé, et ton pull est commandé.</b> On t'écrit dès qu'il arrive.</>
    case 'arrivee': return <><b>Ton pull est arrivé.</b> {x.retrait || 'Passe le chercher au BDE.'}</>
    case 'remise': return <b>Tu as reçu ton pull.</b>
    case 'annulee': return <><b>Réservation annulée.</b> Raison&nbsp;: {c.raison}.</>
  }
}

function Contenu({ x, suite }: { x: MaCommande; suite: Suite | null }) {
  const { commande: c, vente: v, produit: p } = x
  const { aujourdhui } = useSite()
  const [modifie, setModifie] = useState(false)
  const [taille, setTaille] = useState(false)
  const nouveau = suite?.nouveau === true && c.etat === 'reservee'
  const ensemble = nouveau ? (suite.avant ?? []) : []
  const evenement = v.genre === 'evenement'
  const refus = c.pour?.etatMot === 'a-corriger' && x.motCorrigeable
  const limite = `${jourLong(v.limitePaiement)} à 23\u00a0h\u00a059`
  return (
    <>
      <div className="code">
        <p>{nouveau ? `C'est réservé, ${c.prenom}. Ton numéro\u00a0:` : `Réservation ${/^[aeiouyàâéèêëîïôœùûü]/i.test(c.prenom) ? "d'" : 'de '}${c.prenom}`}</p>
        <b>{c.numero}</b>
        <p>{evenement ? [compter(p.nom, c.quantite), optionsDe(c)].filter(Boolean).join(', ') : `${c.quantite} pull${c.quantite > 1 ? 's' : ''}, ${c.couleur.toLowerCase()}, taille ${c.taille}`} : {prixLisible(x.montant)}</p>
      </div>
      <p className="statut"><Etat x={x} /></p>
      {refus && (
        <section className="appel">
          <h2>Ton petit mot est à revoir</h2>
          <p>Le BDE l'a lu. Il ne peut pas le livrer comme ça&nbsp;: {c.pour!.raisonMot}.</p>
          {modifie ? <ModifierPour x={x} fini={() => setModifie(false)} /> : <button type="button" className="bouton" onClick={() => setModifie(true)}>Changer mon petit mot</button>}
          <p>Possible jusqu'au {jourLong(limiteMot(v) ?? v.limitePaiement)}. Après, on livre sans petit mot.</p>
        </section>
      )}
      <Detail x={x} />
      {ensemble.length > 1 && <p className="statut"><b>{ensemble.map((e) => e.numero).join(' et ')} : {prixLisible(ensemble.reduce((n, e) => n + e.montant, 0))} en tout.</b></p>}
      {c.etat === 'reservee' && aujourdhui <= v.limitePaiement && !c.veutAnnuler && (
        <section>
          <h2>Comment payer</h2>
          {c.paiement === 'sur-place'
            ? <p>Au plus tard le <b>{jourLong(v.limitePaiement)}</b>, {v.explication.replace(/[.\s]+$/, '')}.</p>
            : <p>Ta famille paie sur École Directe avant le <b>{limite}</b>, {(evenement ? v.explicationEcole : v.explication).replace(/[.\s]+$/, '')}.</p>}
          <p>{evenement ? 'Sans paiement à cette date, ta réservation ne sera pas livrée.' : 'Sans paiement à cette date, ta réservation sera annulée.'}</p>
        </section>
      )}
      {nouveau && (
        <section>
          <h2>Garde ton lien</h2>
          <p>Un mail part à <b>{c.mail}</b> avec cette page. {evenement ? 'Elle sert à changer ou à annuler ta réservation.' : 'Elle sert à changer de taille ou à annuler.'}</p>
          <div className="pile">
            <Copier texte={location.href.split('?')[0]!} nom="Copier mon lien" />
            {outilsDemo && <Link className="bouton second" to="/envois">Voir le mail (démo)</Link>}
          </div>
          {outilsDemo && <p className="note-demo">Démo&nbsp;: ce lien marche seulement sur cet appareil.</p>}
        </section>
      )}
      {x.modifiable && !c.veutAnnuler && !(refus && modifie) && (
        <section>
          <h2>Changer</h2>
          {taille ? <Modifier x={x} fini={() => setTaille(false)} /> : modifie ? <ModifierPour x={x} fini={() => setModifie(false)} /> : (
            <div className="pile">
              {c.pour && !refus && <button type="button" className="bouton second" onClick={() => setModifie(true)}>Changer la personne{p.mot && ', le petit mot'}{p.anonymeOk && ' ou la signature'}</button>}
              {p.couleurs.length + p.tailles.length > 0 && <button type="button" className="bouton second" onClick={() => setTaille(true)}>Changer {[p.tailles.length > 0 && 'la taille', p.couleurs.length > 0 && 'la couleur'].filter(Boolean).join(' ou ')}</button>}
              {c.etat === 'reservee' ? <Annuler x={x} /> : <p className="lieu">Pour annuler une réservation payée, passe voir le BDE.</p>}
              <p className="lieu">Possible jusqu'au {limite}.</p>
            </div>
          )}
        </section>
      )}
      {reservationsOuvertes(v, p, aujourdhui) && <Link className={nouveau ? 'bouton' : 'bouton second'} to={adresseVente(v)} state={{ eleve: suite?.eleve, avant: suite?.avant } satisfies Suite}>{c.etat === 'annulee' ? 'Réserver à nouveau' : evenement ? (p.destinataire ? 'Réserver pour une autre personne' : 'Réserver autre chose') : 'Réserver un autre pull'}</Link>}
    </>
  )
}

/** Le secret est après le « # » : l'hébergeur du site ne le reçoit pas. Ouvrir la page ne change jamais rien. */
export function Commande() {
  const { hash, state } = useLocation()
  const secret = hash.slice(1)
  const lecture = useLecture(`commande:${secret}`, () => stockage.ventes.ouvrirCommande(secret))
  return (
    <>
      <Titre onglet="Ma réservation">Ma <em>réservation</em></Titre>
      <Lu de={lecture} refus={<Vide titre="Ce lien n'ouvre aucune réservation."><p>Copie-le en entier depuis ton mail.{outilsDemo && ' Dans la démo, il marche seulement sur l’appareil qui a réservé.'}</p><Link className="bouton" to="/">Retour à l'accueil</Link></Vide>}>
        {(x) => <Contenu key={secret} x={x} suite={state as Suite | null} />}
      </Lu>
    </>
  )
}
