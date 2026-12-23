import { BandeauVente } from '../composants/BandeauVente.tsx'
import { Titre } from '../composants/Communs.tsx'
import { useSite } from '../site.tsx'
import { Fermee } from './Introuvable.tsx'

export function Boutique() {
  const { ventes } = useSite()
  if (ventes.length === 0) return <Fermee />
  return (
    <>
      <Titre onglet="Boutique">La boutique</Titre>
      <p className="chapeau">Tu réserves ici. Rien ne se paie sur ce site.</p>
      {ventes.map((v) => <BandeauVente key={v.id} v={v} />)}
    </>
  )
}
