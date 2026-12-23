import { useEffect, useRef } from 'react'
import { Link, NavLink, useParams } from 'react-router'
import { Lu, Titre } from '../../../composants/Communs.tsx'
import { useLecture, useSite } from '../../../site.tsx'
import { stockage } from '../../../stockage/index.ts'
import { Introuvable } from '../../Introuvable.tsx'
import { Commandes } from './Commandes.tsx'
import { Distribution } from './Distribution.tsx'
import { MailsVente } from './MailsVente.tsx'
import { Paiements } from './Paiements.tsx'
import { ReglagesDeVente } from './ReglagesDeVente.tsx'

const ONGLETS = { commandes: 'Commandes', paiements: 'Paiements', distribution: 'Distribution', mails: 'Mails', reglages: 'Réglages' }
type Onglet = keyof typeof ONGLETS

/** Sur téléphone, les cinq onglets ne tiennent pas : on amène l'onglet ouvert à l'écran. */
function Onglets({ id, choisi, nom }: { id: string; choisi: Onglet; nom: string }) {
  const barre = useRef<HTMLElement>(null)
  useEffect(() => {
    const b = barre.current
    const a = b?.querySelector<HTMLElement>('.active')
    if (b && a) b.scrollLeft = a.offsetLeft - (b.clientWidth - a.offsetWidth) / 2
  }, [choisi])
  return (
    <nav ref={barre} className="onglets" aria-label={nom}>
      {Object.entries(ONGLETS).map(([o, titre]) => <NavLink key={o} to={`/bde/ventes/${id}/${o}`} className={o === choisi ? 'active' : undefined} aria-current={o === choisi ? 'page' : undefined} preventScrollReset>{titre}</NavLink>)}
    </nav>
  )
}

export function VenteBde() {
  const { id = '', onglet = 'commandes' } = useParams()
  const { reglages } = useSite()
  const lecture = useLecture(`vente-bde:${id}`, () => stockage.bde.ventes.lire(id))
  if (!(onglet in ONGLETS)) return <Introuvable />
  const choisi = onglet as Onglet
  return (
    <Lu de={lecture} refus={<Introuvable />}>
      {(d) => (
        <>
          <p className="retour"><Link to="/bde/ventes">Ventes</Link></p>
          <Titre onglet={`${ONGLETS[choisi]}, ${d.vente.nom}`}>{d.vente.nom}</Titre>
          {!reglages.parties.pulls && <p className="alerte">Les pulls sont coupés : les élèves ne les voient pas. Rien n'est perdu.</p>}
          <Onglets id={id} choisi={choisi} nom={d.vente.nom} />
          {choisi === 'commandes' && <Commandes d={d} />}
          {choisi === 'paiements' && <Paiements d={d} />}
          {choisi === 'distribution' && <Distribution d={d} />}
          {choisi === 'mails' && <MailsVente d={d} />}
          {choisi === 'reglages' && <ReglagesDeVente d={d} />}
        </>
      )}
    </Lu>
  )
}
