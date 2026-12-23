import { useEffect, useState } from 'react'
import { Case, Copier, Probleme, useAction } from '../../composants/Champs.tsx'
import { nomDuJour } from '../../domaine/dates.ts'
import type { Changement } from '../../domaine/tournoi/calendrier.ts'
import type { Tournoi } from '../../domaine/types.ts'
import type { Apercu } from '../../stockage/contrat.ts'
import { stockage } from '../../stockage/index.ts'

/** Montre avant et après. Rien n'est enregistré tant que le BDE n'a pas confirmé. */
export function ApercuCalendrier({ t, changement: premier, fermer }: { t: Tournoi; changement: Changement; fermer: () => void }) {
  const [changement, setChangement] = useState(premier)
  const [inclure, setInclure] = useState(false)
  const [a, setA] = useState<Apercu | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const { erreur, setErreur, occupe, lancer } = useAction()
  const g = stockage.bde.tournois
  useEffect(() => {
    if (message !== null) return
    let actif = true
    setErreur('')
    void g.apercu(t.id, changement, inclure).then((r) => {
      if (!actif) return
      if (r.ok) setA(r.valeur)
      else {
        setA(null)
        setErreur(r.message)
      }
    })
    return () => { actif = false }
    // Une nouvelle version du tournoi rend l'aperçu périmé : on le refait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changement, inclure, t.version, message])

  if (message !== null) return (
    <section className="apercu">
      <h2>C'est appliqué</h2>
      {message && t.calendrier === 'publie' ? <><p>Préviens les équipes avec ce message.</p><textarea readOnly rows={8} value={message} aria-label="Message à envoyer aux équipes" /><Copier texte={message} nom="Copier le message" /></> : <p>Aucun horaire n'a changé.</p>}
      <button type="button" className="bouton" onClick={fermer}>Voir le calendrier</button>
    </section>
  )
  const connus = new Set(t.jours.map(nomDuJour))
  const nouveaux = [...new Set((changement.jours ?? []).map(nomDuJour))].filter((j) => !connus.has(j))
  return (
    <section className="apercu">
      <h2>Ce qui va changer</h2>
      <Probleme>{erreur}</Probleme>
      {a && (
        <>
          <p role="status"><b>{a.resume}</b></p>
          {a.lignes.length > 0 && (
            <ul className="lignes changements">
              {a.lignes.map((l) => (
                <li key={l.match} className={l.genre}>
                  <b>{l.titre}</b><span>{l.equipes}</span>
                  <span className="avant"><span className="hors-ecran">Avant&nbsp;: </span>{l.avant}</span>
                  <span className="apres"><span className="hors-ecran">Après&nbsp;: </span>{l.apres}</span>
                </li>
              ))}
            </ul>
          )}
          {a.problemes.length > 0 && (
            <div className="verdict non">
              <p><b>Il reste {a.problemes.length} match{a.problemes.length > 1 ? 's' : ''} sans place</b></p>
              <ul>{a.problemes.map((p) => <li key={p.titre}>{p.titre} : {p.raison}</li>)}</ul>
            </div>
          )}
          {a.solutions.length > 0 && <div className="pile"><p className="champ-nom">Solutions possibles</p>{a.solutions.map((s) => <button key={s.texte} type="button" className="bouton second" onClick={() => setChangement({ ...changement, ...s.changement })}>{s.texte}</button>)}</div>}
          {nouveaux.length > 0 && <p className="alerte">Les équipes n'ont pas dit si elles sont libres le {nouveaux.join(' et le ')}. Demande-leur avant de confirmer.</p>}
          <Case coche={inclure} changer={setInclure}>Déplacer aussi les matchs d'aujourd'hui pas encore joués</Case>
        </>
      )}
      <div className="actions">
        <button type="button" className="bouton second" onClick={fermer}>Ne rien changer</button>
        {a && <button type="button" className="bouton" disabled={occupe} onClick={() => void lancer(() => g.confirmer(t.id, changement, inclure, a.version), () => setMessage(a.message))}>Confirmer</button>}
      </div>
    </section>
  )
}
