import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Copier, Probleme, useAction } from '../composants/Champs.tsx'
import { Lu, Titre, Vide } from '../composants/Communs.tsx'
import { ChoixPull, GuideTailles } from '../composants/Pull.tsx'
import { reservationsOuvertes } from '../domaine/boutique/commandes.ts'
import { jourLong } from '../domaine/dates.ts'
import { prixLisible } from '../domaine/etats.ts'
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

function Annuler({ x }: { x: MaCommande }) {
  const [ouvert, setOuvert] = useState(false)
  const { erreur, occupe, lancer } = useAction()
  const annuler = (dejaPaye: boolean) => void lancer(() => stockage.ventes.annulerCommande(x.commande.secret, dejaPaye), () => setOuvert(false))
  if (!ouvert) return <button type="button" className="bouton second" onClick={() => setOuvert(true)}>Annuler ma réservation</button>
  return (
    <div className="confirmer">
      <p><b>Ta famille a-t-elle déjà payé ?</b></p>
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
  switch (c.etat) {
    case 'reservee':
      if (c.veutAnnuler) return <><b>Demande envoyée.</b> Le BDE vérifie le paiement avec le lycée, puis te répond.</>
      return passee
        ? <><b>La date est passée.</b> On attend la dernière liste du lycée. Si ta famille a payé à temps, ta commande est gardée.</>
        : <><b>Il reste {prixLisible(x.reste)} à payer</b> sur École Directe. Déjà payé ? C'est normal que cette page ne le sache pas encore : le lycée nous envoie la liste de temps en temps.</>
    case 'payee': return <><b>C'est payé.</b> On t'écrit dès que les pulls arrivent.</>
    case 'commandee': return <><b>C'est payé, et ton pull est commandé.</b> On t'écrit dès qu'il arrive.</>
    case 'arrivee': return <><b>Ton pull est arrivé.</b> {x.retrait || 'Passe le chercher au BDE.'}</>
    case 'remise': return <b>Tu as reçu ton pull.</b>
    case 'annulee': return <><b>Réservation annulée.</b> Raison : {c.raison}.</>
  }
}

function Contenu({ x, suite }: { x: MaCommande; suite: Suite | null }) {
  const { commande: c, vente: v, produit: p } = x
  const { aujourdhui } = useSite()
  const [modifie, setModifie] = useState(false)
  const nouveau = suite?.nouveau === true && c.etat === 'reservee'
  const ensemble = nouveau ? (suite.avant ?? []) : []
  const limite = `${jourLong(v.limitePaiement)} à 23\u00a0h\u00a059`
  return (
    <>
      <div className="code">
        <p>{nouveau ? `C'est réservé, ${c.prenom}. Ton numéro :` : `Réservation de ${c.prenom}`}</p>
        <b>{c.numero}</b>
        <p>{c.quantite} pull{c.quantite > 1 && 's'}, {c.couleur.toLowerCase()}, taille {c.taille} : {prixLisible(x.montant)}</p>
      </div>
      <p className="statut"><Etat x={x} /></p>
      {ensemble.length > 1 && <p className="statut"><b>{ensemble.map((e) => e.numero).join(' et ')} : {prixLisible(ensemble.reduce((n, e) => n + e.montant, 0))} en tout.</b></p>}
      {c.etat === 'reservee' && aujourdhui <= v.limitePaiement && !c.veutAnnuler && (
        <section>
          <h2>Comment payer</h2>
          <p>Ta famille paie sur École Directe avant le <b>{limite}</b>, {v.explication.replace(/[.\s]+$/, '')}.</p>
          <p>Sans paiement à cette date, ta réservation sera annulée.</p>
        </section>
      )}
      {nouveau && (
        <section>
          <h2>Garde ton lien</h2>
          <p>Un mail part à <b>{c.mail}</b> avec cette page. Elle sert à changer de taille ou à annuler.</p>
          <div className="pile">
            <Copier texte={location.href.split('?')[0]!} nom="Copier mon lien" />
            {outilsDemo && <Link className="bouton second" to="/envois">Voir le mail (démo)</Link>}
          </div>
          {outilsDemo && <p className="note-demo">Démo : ce lien marche seulement sur cet appareil.</p>}
        </section>
      )}
      {x.modifiable && !c.veutAnnuler && (
        <section>
          <h2>Changer</h2>
          {modifie ? <Modifier x={x} fini={() => setModifie(false)} /> : (
            <div className="pile">
              <button type="button" className="bouton second" onClick={() => setModifie(true)}>Changer la taille ou la couleur</button>
              {c.etat === 'reservee' ? <Annuler x={x} /> : <p className="lieu">Pour annuler une commande payée, passe voir le BDE.</p>}
              <p className="lieu">Possible jusqu'au {limite}.</p>
            </div>
          )}
        </section>
      )}
      {reservationsOuvertes(v, p, aujourdhui) && <Link className={nouveau ? 'bouton' : 'bouton second'} to="/pulls" state={{ eleve: suite?.eleve, avant: suite?.avant } satisfies Suite}>{c.etat === 'annulee' ? 'Réserver à nouveau' : 'Réserver un autre pull'}</Link>}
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
      <Titre onglet="Ma réservation">Ma réservation</Titre>
      <Lu de={lecture} refus={<Vide titre="Ce lien n'ouvre aucune réservation."><p>Copie-le en entier depuis ton mail.{outilsDemo && ' Dans la démo, il marche seulement sur l’appareil qui a réservé.'}</p><Link className="bouton" to="/">Retour à l'accueil</Link></Vide>}>
        {(x) => <Contenu key={secret} x={x} suite={state as Suite | null} />}
      </Lu>
    </>
  )
}
