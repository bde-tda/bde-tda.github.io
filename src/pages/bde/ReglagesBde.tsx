import { useState } from 'react'
import { Link } from 'react-router'
import { Champ, Confirmer, Probleme, useAction } from '../../composants/Champs.tsx'
import { Lu, Titre } from '../../composants/Communs.tsx'
import type { TextesSite } from '../../domaine/types.ts'
import { useLecture, useSite } from '../../site.tsx'
import { outilsDemo, stockage } from '../../stockage/index.ts'
import { Interrupteur, InterrupteursVentes } from './Interrupteurs.tsx'

function Textes() {
  const { reglages } = useSite()
  const { erreur, occupe, lancer } = useAction()
  const [fait, dire] = useState('')
  const [t, setT] = useState({ nomBde: reglages.nomBde, mandat: reglages.mandat, accueil: reglages.accueil, ouNousTrouver: reglages.ouNousTrouver })
  const [classes, setClasses] = useState(reglages.classes.join('\n'))
  const changer = (x: Partial<typeof t>) => { dire(''); setT({ ...t, ...x }) }
  const envoyer = () => {
    const textes: TextesSite = { ...t, classes: classes.split('\n') }
    void lancer(() => stockage.reglages.regler(textes), () => dire('Enregistré. Les élèves voient déjà le changement.'))
  }
  return (
    <form className="formulaire" noValidate onSubmit={(e) => { e.preventDefault(); envoyer() }}>
      <section>
        <h2>Les textes du site</h2>
        <div className="deux">
          <Champ nom="Nom du BDE">{(id) => <input id={id} value={t.nomBde} maxLength={24} onChange={(e) => changer({ nomBde: e.target.value })} />}</Champ>
          <Champ nom="Mandat">{(id) => <input id={id} value={t.mandat} maxLength={9} inputMode="numeric" placeholder="2026-2027" onChange={(e) => changer({ mandat: e.target.value })} />}</Champ>
        </div>
        <Champ nom="Phrase d'accueil (facultatif)" aide="Sous le titre de l'accueil. Laisse vide pour ne rien afficher.">{(id) => <textarea id={id} rows={2} value={t.accueil} maxLength={140} onChange={(e) => changer({ accueil: e.target.value })} />}</Champ>
        <Champ nom="Où nous trouver" aide="En bas de chaque page.">{(id) => <textarea id={id} rows={2} value={t.ouNousTrouver} maxLength={140} onChange={(e) => changer({ ouNousTrouver: e.target.value })} />}</Champ>
      </section>
      <section>
        <h2>Les classes</h2>
        <Champ nom="Une classe par ligne" aide="C'est la liste que voient les élèves dans les formulaires. À mettre à jour à chaque rentrée.">{(id) => <textarea id={id} rows={8} value={classes} autoCapitalize="characters" onChange={(e) => { dire(''); setClasses(e.target.value) }} />}</Champ>
      </section>
      <Probleme>{erreur}</Probleme>
      <button type="submit" className="bouton" disabled={occupe}>Enregistrer les textes et les classes</button>
      <p role="status" className="petit-message">{fait}</p>
    </form>
  )
}

function Membres() {
  const membres = useLecture('membres', () => stockage.bde.membres.lister())
  const { erreur, occupe, lancer } = useAction()
  const [m, setM] = useState({ nom: '', mail: '' })
  return (
    <section>
      <h2>Les membres du BDE</h2>
      <p>Seules ces personnes pourront ouvrir l'espace BDE du vrai site, avec un code reçu par mail.{outilsDemo && " Dans la démo, tout le monde peut l'ouvrir."}</p>
      <Lu de={membres}>
        {(liste) => (
          <ul className="lignes suite">
            {liste.map((x) => (
              <li key={x.id}>
                <b>{x.nom}</b><span>{x.mail}</span>
                <Confirmer nom={`Retirer ${x.nom}`} question={`${x.nom} ne pourra plus ouvrir l'espace BDE.`} oui="Retirer de la liste" faire={() => void lancer(() => stockage.bde.membres.retirer(x.id))} />
              </li>
            ))}
          </ul>
        )}
      </Lu>
      <Probleme>{erreur}</Probleme>
      <form className="formulaire suite" noValidate onSubmit={(e) => { e.preventDefault(); void lancer(() => stockage.bde.membres.ajouter(m), () => setM({ nom: '', mail: '' })) }}>
        <Champ nom="Prénom ou rôle">{(id) => <input id={id} value={m.nom} maxLength={40} placeholder="Communication" onChange={(e) => setM({ ...m, nom: e.target.value })} />}</Champ>
        <Champ nom="Adresse mail" aide={outilsDemo ? "Démo\u00a0: invente une adresse, comme com@exemple.fr." : undefined}>{(id) => <input id={id} type="email" value={m.mail} autoComplete="off" onChange={(e) => setM({ ...m, mail: e.target.value })} />}</Champ>
        <button type="submit" className="bouton second" disabled={occupe}>Ajouter cette personne</button>
      </form>
    </section>
  )
}

export function ReglagesBde() {
  const { reglages } = useSite()
  const { tournois } = reglages.parties
  return (
    <>
      <Titre onglet="Réglages, espace BDE">Réglages</Titre>
      <h2>Les parties du site</h2>
      <p>Une partie coupée disparaît du menu et de l'accueil. Rien n'est effacé.</p>
      <ul className="interrupteurs">
        <Interrupteur
          nom="Tournois" actif={tournois} detail={tournois ? 'Visible.' : 'Coupé\u00a0: les élèves ne le voient pas.'}
          changer={(a) => stockage.reglages.activerPartie('tournois', a)}
        />
      </ul>
      <InterrupteursVentes />
      <Textes />
      <Membres />
      <section>
        <h2>Effacer les données des élèves</h2>
        <p>Quand un tournoi ou une vente est terminé, ouvre ses réglages&nbsp;: le bouton pour effacer les noms est tout en bas.</p>
        <div className="actions suite"><Link className="bouton second" to="/bde/tournois">Choisir un tournoi</Link><Link className="bouton second" to="/bde/ventes">Choisir une vente</Link></div>
      </section>
      <section>
        <h2>Les mails</h2>
        <p>Chaque vente a ses propres mails. Ouvre-la, puis va dans l'onglet «&nbsp;Mails&nbsp;».</p>
      </section>
    </>
  )
}
