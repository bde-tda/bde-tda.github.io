import { Navigate } from 'react-router'
import { CartesVentes } from '../composants/BandeauVente.tsx'
import { Titre } from '../composants/Communs.tsx'
import { useSite } from '../site.tsx'
import { Fermee } from './Introuvable.tsx'

export function Boutique() {
  const { ventes } = useSite()
  if (ventes.length === 0) return <Fermee />
  // Les pulls d'abord : la boutique s'ouvre directement dessus.
  if (ventes.some((v) => v.genre === 'pulls')) return <Navigate to="/pulls" replace />
  return (
    <>
      <Titre onglet="Boutique">La <em>boutique</em></Titre>
      <p className="chapeau">Tu réserves ici. Rien ne se paie sur ce site.</p>
      <CartesVentes ventes={ventes} />
    </>
  )
}
