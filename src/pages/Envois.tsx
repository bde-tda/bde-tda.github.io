import { Fragment } from 'react'
import { Link } from 'react-router'
import { Titre, Vide, Lu } from '../composants/Communs.tsx'
import { NOMS_MAILS } from '../domaine/boutique/mails.ts'
import { jourCourt } from '../domaine/dates.ts'
import type { TexteMail } from '../domaine/types.ts'
import { useLecture } from '../site.tsx'
import { outilsDemo } from '../stockage/index.ts'
import { Introuvable } from './Introuvable.tsx'

/** Le texte d'un mail. Le lien personnel devient cliquable. */
export function CorpsMail({ m }: { m: TexteMail }) {
  return (
    <div className="mail-corps">
      {m.texte.split('\n').map((l, i) => (
        <p key={i}>{l.split(/(https?:\/\/\S+\/commande\/#\w+)/).map((bout, j) => <Fragment key={j}>{j % 2 ? <Link to={`/commande#${bout.split('#')[1]}`}>{bout}</Link> : bout}</Fragment>)}</p>
      ))}
    </div>
  )
}

export function Envois() {
  const lecture = useLecture('envois', async () => outilsDemo ? outilsDemo.boiteDEnvoi() : { ok: false as const, motif: 'introuvable' as const, message: '' })
  if (!outilsDemo) return <Introuvable />
  return (
    <>
      <Titre onglet="Boîte d'envoi (démo)">Boîte d'envoi (démo)</Titre>
      <p className="chapeau">Aucun mail ne part de la démo. Ceux qui seraient partis s'affichent ici.</p>
      <Lu de={lecture}>
        {(mails) => mails.length === 0 ? <Vide titre="Aucun mail pour l'instant."><Link className="bouton" to="/boutique">Voir la boutique</Link></Vide> : (
          <ul className="mails">
            {mails.map((m, i) => (
              <li key={m.id}>
                <details open={i === 0}>
                  <summary><b>{m.objet}</b><small>{NOMS_MAILS[m.modele].nom}, {jourCourt(m.le)} à {m.heure.replace(':', ' h ')}</small></summary>
                  <p className="mail-a">À&nbsp;: {m.a}</p>
                  <CorpsMail m={m} />
                </details>
              </li>
            ))}
          </ul>
        )}
      </Lu>
    </>
  )
}
