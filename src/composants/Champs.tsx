import { useId, useState, type ReactNode } from 'react'
import type { Reponse } from '../stockage/contrat.ts'

/** Lance une action du stockage, bloque le double appui et garde le message d'erreur. */
export function useAction() {
  const [erreur, setErreur] = useState('')
  const [occupe, setOccupe] = useState(false)
  async function lancer<T>(action: () => Promise<Reponse<T>>, ensuite?: (valeur: T) => void) {
    if (occupe) return
    setOccupe(true)
    setErreur('')
    try {
      const r = await action()
      if (r.ok) ensuite?.(r.valeur)
      else setErreur(r.message)
    } catch {
      setErreur('Le site ne répond pas. Vérifie ta connexion et réessaie.')
    }
    setOccupe(false)
  }
  return { erreur, setErreur, occupe, lancer }
}

export const Probleme = ({ children }: { children: string }) => <p role="alert" className={children ? 'alerte' : 'sans-alerte'}>{children}</p>

export function Champ({ nom, aide, children }: { nom: string; aide?: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="champ">
      <label htmlFor={id}>{nom}</label>
      {children(id)}
      {aide && <small>{aide}</small>}
    </div>
  )
}

export function Nombre({ nom, valeur, changer, min = 0, max = 99, unite = '', pas = 1 }: { nom: string; valeur: number; changer: (n: number) => void; min?: number; max?: number; unite?: string; pas?: number }) {
  const id = useId()
  const aller = (n: number) => changer(Math.min(max, Math.max(min, n)))
  return (
    <div className="nombre">
      <span id={id}>{nom}</span>
      <div role="group" aria-labelledby={id}>
        <button type="button" aria-label={`${nom}\u00a0: moins`} disabled={valeur <= min} onClick={() => aller(valeur - pas)}>−</button>
        <output aria-live="polite">{valeur}{unite && <small> {unite}</small>}</output>
        <button type="button" aria-label={`${nom}\u00a0: plus`} disabled={valeur >= max} onClick={() => aller(valeur + pas)}>+</button>
      </div>
    </div>
  )
}

export function Choix<T extends string>({ nom, valeur, options, changer }: { nom: string; valeur: T; options: [T, string][]; changer: (v: T) => void }) {
  const id = useId()
  return (
    <div className="champ">
      <span id={id} className="champ-nom">{nom}</span>
      <div className="choix choix-large" role="group" aria-labelledby={id}>
        {options.map(([v, texte]) => <button key={v} type="button" aria-pressed={v === valeur} onClick={() => changer(v)}>{texte}</button>)}
      </div>
    </div>
  )
}

export function Case({ coche, changer, children }: { coche: boolean; changer: (v: boolean) => void; children: ReactNode }) {
  return <label className="case"><input type="checkbox" checked={coche} onChange={(e) => changer(e.target.checked)} /><span>{children}</span></label>
}

export function Copier({ texte, nom = 'Copier' }: { texte: string; nom?: string }) {
  const [fait, setFait] = useState('')
  async function copier() {
    try {
      await navigator.clipboard.writeText(texte)
      setFait('Copié.')
    } catch {
      setFait('Appuie longtemps sur le texte pour le copier.')
    }
  }
  return <><button type="button" className="bouton second" onClick={() => void copier()}>{nom}</button><span role="status" className="petit-message">{fait}</span></>
}

/** Un bouton qui demande une confirmation, sans fenêtre du navigateur. */
export function Confirmer({ nom, question, oui, faire, principal = false }: { nom: string; question: string; oui: string; faire: () => void; principal?: boolean }) {
  const [ouvert, setOuvert] = useState(false)
  if (!ouvert) return <button type="button" className={principal ? 'bouton' : 'bouton second'} onClick={() => setOuvert(true)}>{nom}</button>
  return (
    <div className="confirmer">
      <p>{question}</p>
      <button type="button" className="bouton" onClick={() => { setOuvert(false); faire() }}>{oui}</button>
      <button type="button" className="bouton second" onClick={() => setOuvert(false)}>Non, revenir</button>
    </div>
  )
}
