import { useState } from 'react'
import { Link } from 'react-router'
import { Lu } from '../../composants/Communs.tsx'
import { jourLong } from '../../domaine/dates.ts'
import { etatVente } from '../../domaine/etats.ts'
import type { Jour, Vente } from '../../domaine/types.ts'
import { useLecture, useSite } from '../../site.tsx'
import type { Reponse } from '../../stockage/contrat.ts'
import { stockage } from '../../stockage/index.ts'

export function Interrupteur({ nom, detail, actif, changer }: { nom: string; detail: string; actif: boolean; changer: (actif: boolean) => Promise<Reponse<null>> }) {
  const [erreur, setErreur] = useState('')
  async function basculer() {
    const r = await changer(!actif)
    setErreur(r.ok ? '' : r.message)
  }
  return (
    <li>
      <button type="button" role="switch" aria-checked={actif} className="interrupteur" onClick={() => void basculer()}>
        <span><b>{nom}</b><small>{erreur || detail}</small></span>
        <i aria-hidden="true" />
      </button>
    </li>
  )
}

/** Dit au BDE ce que voient les élèves, pas seulement « activé ». */
function cequeVoitUnEleve(v: Vente, aujourdhui: Jour): string {
  switch (etatVente(v, aujourdhui)) {
    case 'brouillon': return 'Coupé\u00a0: les élèves ne le voient pas.'
    case 'programmee': return `Visible à partir du ${jourLong(v.debut)}.`
    case 'ouverte': return `Visible. Réservations jusqu'au ${jourLong(v.finVente)}.`
    case 'finie': return v.genre === 'pulls' ? 'Visible, réservations fermées.' : `Fini depuis le ${jourLong(v.finVente)}\u00a0: les élèves ne le voient plus.`
  }
}

/** L'interrupteur d'un événement, et de quoi le montrer sans attendre sa date de début. */
export function UnEvenement({ v, nom = v.nom }: { v: Vente; nom?: string }) {
  const { aujourdhui } = useSite()
  const etat = etatVente(v, aujourdhui)
  const [erreur, setErreur] = useState('')
  const maintenant = async () => { const r = await stockage.bde.evenements.regler(v.id, { ...v, debut: aujourdhui }); setErreur(r.ok ? '' : r.message) }
  return (
    <>
      <Interrupteur nom={nom} actif={v.active} detail={cequeVoitUnEleve(v, aujourdhui)} changer={(a) => stockage.bde.activerVente(v.id, a)} />
      {etat === 'programmee' && <li className="sous-interrupteur"><button type="button" className="bouton second" onClick={() => void maintenant()}>Le montrer dès maintenant</button>{erreur && <p className="alerte">{erreur}</p>}</li>}
      {v.active && etat === 'finie' && <li className="sous-interrupteur"><p>Pour le montrer à nouveau, <Link to={`/bde/ventes/${v.id}/reglages`}>change ses dates</Link>.</p></li>}
    </>
  )
}
export const EtatEvenement = ({ v }: { v: Vente }) => <ul className="interrupteurs etat-evenement"><UnEvenement v={v} nom="Montrer aux élèves" /></ul>

export function InterrupteursVentes() {
  const { reglages, aujourdhui } = useSite()
  const ventes = useLecture('ventes-bde', () => stockage.bde.listerVentes())
  return (
    <Lu de={ventes}>
      {(liste) => (
        <ul className="interrupteurs">
          {liste.map((v) =>
            v.genre === 'pulls' ? (
              <Interrupteur
                key={v.id} nom={v.nom} actif={reglages.parties.pulls}
                detail={reglages.parties.pulls ? cequeVoitUnEleve(v, aujourdhui) : 'Coupé\u00a0: les élèves ne le voient pas.'}
                changer={(a) => stockage.reglages.activerPartie('pulls', a)}
              />
            ) : (
              <UnEvenement key={v.id} v={v} />
            ),
          )}
        </ul>
      )}
    </Lu>
  )
}
