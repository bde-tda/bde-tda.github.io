import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { useSite, type Lecture } from '../site.tsx'

/** Titre de l'onglet et titre en Anton. */
export function Titre({ children, onglet }: { children: ReactNode; onglet: string }) {
  const { reglages } = useSite()
  useEffect(() => {
    document.title = `${onglet} · BDE ${reglages.nomBde}`
  }, [onglet, reglages.nomBde])
  return <h1 className="titre">{children}</h1>
}

/** Dit clairement ce qui n'est pas encore construit. Ces encarts disparaissent étape après étape. */
export const Chantier = ({ etape, children }: { etape: number; children: ReactNode }) => (
  <p className="chantier">
    <strong>Étape {etape} du projet.</strong> {children}
  </p>
)

export const Vide = ({ titre, children }: { titre: string; children?: ReactNode }) => (
  <div className="vide">
    <svg viewBox="0 0 80 96" width="64" aria-hidden="true">
      <path d="M4 95V44C4 24 24 16 40 3C56 16 76 24 76 44V95" />
    </svg>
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
