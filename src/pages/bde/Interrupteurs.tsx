import { useState } from 'react'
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
    case 'brouillon': return 'Coupé : les élèves ne le voient pas.'
    case 'programmee': return `Visible à partir du ${jourLong(v.debut)}.`
    case 'ouverte': return `Visible. Réservations jusqu'au ${jourLong(v.finVente)}.`
    case 'finie': return v.genre === 'pulls' ? 'Visible, réservations fermées.' : `Fini depuis le ${jourLong(v.finVente)} : les élèves ne le voient plus.`
  }
}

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
                detail={reglages.parties.pulls ? cequeVoitUnEleve(v, aujourdhui) : 'Coupé : les élèves ne le voient pas.'}
                changer={(a) => stockage.reglages.activerPartie('pulls', a)}
              />
            ) : (
              <Interrupteur key={v.id} nom={v.nom} actif={v.active} detail={cequeVoitUnEleve(v, aujourdhui)} changer={(a) => stockage.bde.activerVente(v.id, a)} />
            ),
          )}
        </ul>
      )}
    </Lu>
  )
}
