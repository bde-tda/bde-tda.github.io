import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { useSite, type Lecture } from '../site.tsx'

/** Titre de l'onglet et titre de la page. */
export function Titre({ children, onglet }: { children: ReactNode; onglet: string }) {
  const { reglages } = useSite()
  useEffect(() => {
    document.title = `${onglet} · BDE ${reglages.nomBde}`
  }, [onglet, reglages.nomBde])
  return <h1 className="titre">{children}</h1>
}

export const Vide = ({ titre, children }: { titre: string; children?: ReactNode }) => (
  <div className="vide">
    <p className="vide-titre">{titre}</p>
    {children}
  </div>
)

/** Affiche le contenu quand il est lu, ou un message clair. */
export function Lu<T>({ de, children, refus }: { de: Lecture<T>; children: (valeur: T) => ReactNode; refus?: ReactNode }) {
  if (de.etat === 'chargement') return <p className="lecture" role="status">Chargement…</p>
  if (de.etat === 'refus') return refus && de.motif === 'introuvable' ? refus : <Vide titre={de.message} />
  return children(de.valeur)
}
