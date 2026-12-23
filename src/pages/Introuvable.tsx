import { Link } from 'react-router'
import { Titre, Vide } from '../composants/Communs.tsx'

/** L'adresse n'existe pas. */
export const Introuvable = () => (
  <>
    <Titre onglet="Page introuvable">Page introuvable</Titre>
    <Vide titre="Cette adresse n'existe pas.">
      <p>Le lien est peut-être mal recopié.</p>
      <Link className="bouton" to="/">Retour à l'accueil</Link>
    </Vide>
  </>
)

/** La page existe, mais le BDE l'a coupée ou sa date est passée. */
export const Fermee = () => (
  <>
    <Titre onglet="Page fermée">C'est fermé</Titre>
    <Vide titre="Cette page n'est pas ouverte en ce moment.">
      <Link className="bouton" to="/">Retour à l'accueil</Link>
    </Vide>
  </>
)

/** Dernier filet, si une page plante. */
export const Erreur = () => (
  <main className="panne">
    <h1>Oups</h1>
    <p>Cette page a eu un problème. Recharge-la. Si ça continue, préviens le BDE.</p>
    <a className="bouton" href={import.meta.env.BASE_URL}>Retour à l'accueil</a>
  </main>
)
