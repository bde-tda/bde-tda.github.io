import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { ajouterJours, jourComplet, jourLong } from '../domaine/dates.ts'
import { useSite } from '../site.tsx'
import { outilsDemo } from '../stockage/index.ts'

const JOURS_CLES = [
  { jour: '2027-02-10', effet: 'la vente de la Saint-Valentin est finie' },
  { jour: '2027-02-20', effet: 'les réservations de pulls sont fermées' },
]

/** Toujours visible. Il disparaît avec les outils de démo, sur le vrai site. */
export function BandeauDemo() {
  const { aujourdhui } = useSite()
  const panneau = useRef<HTMLDialogElement>(null)
  const [message, setMessage] = useState('')
  if (!outilsDemo) return null
  const demo = outilsDemo
  const fermer = () => panneau.current?.close()

  async function avancer(jour: string) {
    const r = await demo.avancerAu(jour)
    setMessage(r.ok ? `On est maintenant le ${jourLong(jour)}.` : r.message)
  }
  async function remettre() {
    await demo.remettreAZero()
    setMessage('Les exemples sont rechargés.')
  }

  return (
    <>
      <div className="bandeau-demo">
        <span>
          <strong>Démo, données fictives</strong>
          <span className="bandeau-jour"> {jourLong(aujourdhui)}</span>
        </span>
        <button type="button" onClick={() => { setMessage(''); panneau.current?.showModal() }}>
          Outils
        </button>
      </div>
      <dialog ref={panneau} className="panneau" aria-labelledby="titre-demo" onClick={(e) => e.target === e.currentTarget && fermer()}>
        <div className="panneau-contenu">
          <h2 id="titre-demo">Outils de la démo</h2>
          <p>Tout est inventé : équipes, scores, commandes. N'écris jamais de vrai nom ici.</p>
          <p>
            Tes changements restent sur cet appareil. <strong>Deux téléphones ne voient pas les mêmes changements</strong> : c'est normal dans la démo.
          </p>
          {!demo.enregistrementPossible() && <p className="alerte">Ton navigateur refuse d'enregistrer. Tout s'effacera quand tu fermeras la page.</p>}

          <Link className="bouton" to="/bde" onClick={fermer}>Voir l'espace BDE (démo)</Link>
          <Link className="bouton second" to="/envois" onClick={fermer}>Boîte d'envoi (démo)</Link>
          <Link className="bouton second" to="/presentation" onClick={fermer}>Présentation pour le lycée</Link>

          <h3>Avancer le jour</h3>
          <p>La démo se passe le {jourComplet(aujourdhui)}.</p>
          <button type="button" className="bouton second" onClick={() => void avancer(ajouterJours(aujourdhui, 1))}>Jour suivant</button>
          {JOURS_CLES.filter((c) => c.jour > aujourdhui).map((c) => (
            <button key={c.jour} type="button" className="bouton second" onClick={() => void avancer(c.jour)}>
              Aller au {jourLong(c.jour)}
              <small>{c.effet}</small>
            </button>
          ))}

          <h3>Recommencer</h3>
          <button type="button" className="bouton second" onClick={() => void remettre()}>Remettre la démo à zéro</button>
          <p role="status" className="panneau-message">{message}</p>
          <button type="button" className="bouton" onClick={fermer}>Fermer</button>
        </div>
      </dialog>
    </>
  )
}
