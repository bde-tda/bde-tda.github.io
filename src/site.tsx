import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Jour, Reglages, Vente } from './domaine/types.ts'
import type { Reponse } from './stockage/contrat.ts'
import { stockage } from './stockage/index.ts'

export type Lecture<T> = { etat: 'chargement' } | { etat: 'pret'; valeur: T } | { etat: 'refus'; motif: string; message: string }

const PANNE = { etat: 'refus', motif: 'reseau', message: 'Le site ne répond pas. Vérifie ta connexion et réessaie.' } as const

/** Lit une donnée et la relit dès que le stockage change. `cle` identifie ce qu'on lit. */
export function useLecture<T>(cle: string, demander: () => Promise<Reponse<T>>): Lecture<T> {
  const [lu, setLu] = useState<{ cle: string; lecture: Lecture<T> }>({ cle, lecture: { etat: 'chargement' } })
  useEffect(() => {
    let actif = true
    const lire = () =>
      demander().then(
        (r) => actif && setLu({ cle, lecture: r.ok ? { etat: 'pret', valeur: r.valeur } : { etat: 'refus', motif: r.motif, message: r.message } }),
        () => actif && setLu({ cle, lecture: PANNE }),
      )
    void lire()
    const arreter = stockage.surChangement(() => void lire())
    return () => {
      actif = false
      arreter()
    }
    // `demander` change à chaque rendu : c'est `cle` qui dit s'il faut relire.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle])
  return lu.cle === cle ? lu.lecture : { etat: 'chargement' }
}

export interface Site {
  reglages: Reglages
  aujourdhui: Jour
  ventes: Vente[]
}

const ContexteSite = createContext<Site | null>(null)

async function lireSite(): Promise<Reponse<Site>> {
  const [aujourdhui, reglages, ventes] = await Promise.all([stockage.aujourdhui(), stockage.reglages.lire(), stockage.ventes.listerVisibles()])
  if (!reglages.ok) return reglages
  if (!ventes.ok) return ventes
  return { ok: true, valeur: { aujourdhui, reglages: reglages.valeur, ventes: ventes.valeur } }
}

export function FournisseurSite({ children }: { children: ReactNode }) {
  const site = useLecture('site', lireSite)
  if (site.etat === 'chargement') return null
  if (site.etat === 'refus') return <p className="panne">{site.message}</p>
  return <ContexteSite value={site.valeur}>{children}</ContexteSite>
}

export function useSite(): Site {
  const site = useContext(ContexteSite)
  if (!site) throw new Error('useSite est utilisé hors du site')
  return site
}
