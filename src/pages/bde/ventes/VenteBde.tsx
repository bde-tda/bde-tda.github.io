import { useEffect, useRef } from 'react'
import { Link, NavLink, useParams } from 'react-router'
import { Lu, Titre } from '../../../composants/Communs.tsx'
import { useLecture, useSite } from '../../../site.tsx'
import { stockage } from '../../../stockage/index.ts'
import { Introuvable } from '../../Introuvable.tsx'
import type { VenteBde as VenteBdeLue } from '../../../stockage/contrat.ts'
import { Livraison } from '../evenements/Livraison.tsx'
import { aRelire, Mots } from '../evenements/Mots.tsx'
import { ReglagesEvenement } from '../evenements/ReglagesEvenement.tsx'
import { Stand } from '../evenements/Stand.tsx'
import { EtatEvenement } from '../Interrupteurs.tsx'
import { Commandes } from './Commandes.tsx'
import { Distribution } from './Distribution.tsx'
import { MailsVente } from './MailsVente.tsx'
import { Paiements } from './Paiements.tsx'
import { ReglagesDeVente } from './ReglagesDeVente.tsx'

const ONGLETS = { commandes: 'Commandes', stand: 'Stand', mots: 'Mots', livraison: 'Livraison', paiements: 'Paiements', distribution: 'Distribution', mails: 'Mails', reglages: 'Réglages' }
type Onglet = keyof typeof ONGLETS

/** Un événement n'affiche que les onglets qui lui servent. */
function ongletsDe({ vente: v, commandes }: VenteBdeLue): Onglet[] {
  if (v.genre === 'pulls') return ['commandes', 'paiements', 'distribution', 'mails', 'reglages']
  const par = (x: 'sur-place' | 'ecole-directe') => v.produits.some((p) => p.paiement === x) || commandes.some((c) => c.paiement === x)
  return ['commandes', ...(par('sur-place') ? ['stand' as const] : []), ...(par('ecole-directe') ? ['paiements' as const] : []), ...(v.produits.some((p) => p.mot) || commandes.some((c) => c.pour?.mot) ? ['mots' as const] : []), 'livraison', 'mails', 'reglages']
}

/** Sur téléphone, les onglets ne tiennent pas : on amène l'onglet ouvert à l'écran. */
function Onglets({ id, choisi, nom, liste, comptes }: { id: string; choisi: Onglet; nom: string; liste: Onglet[]; comptes: Partial<Record<Onglet, number>> }) {
  const barre = useRef<HTMLElement>(null)
  useEffect(() => {
    const b = barre.current
    const a = b?.querySelector<HTMLElement>('.active')
    if (b && a) b.scrollLeft = a.offsetLeft - (b.clientWidth - a.offsetWidth) / 2
  }, [choisi])
  return (
    <nav ref={barre} className="onglets" aria-label={nom}>
      {liste.map((o) => <NavLink key={o} to={`/bde/ventes/${id}/${o}`} className={o === choisi ? 'active' : undefined} aria-current={o === choisi ? 'page' : undefined} preventScrollReset><span>{ONGLETS[o]}{comptes[o] ? <small className="compte">{comptes[o]}</small> : null}</span></NavLink>)}
    </nav>
  )
}

export function VenteBde() {
  const { id = '', onglet = 'commandes' } = useParams()
  const { reglages } = useSite()
  const lecture = useLecture(`vente-bde:${id}`, () => stockage.bde.ventes.lire(id))
  const choisi = onglet as Onglet
  return (
    <Lu de={lecture} refus={<Introuvable />}>
      {(d) => !ongletsDe(d).includes(choisi) ? <Introuvable /> : (
        <>
          <p className="retour"><Link to="/bde/ventes">Ventes</Link></p>
          <Titre onglet={`${ONGLETS[choisi]}, ${d.vente.nom}`}>{d.vente.nom}</Titre>
          {d.vente.genre === 'evenement' && <EtatEvenement v={d.vente} />}
          {d.vente.genre === 'pulls' && !reglages.parties.pulls && <p className="alerte">Les pulls sont coupés&nbsp;: les élèves ne les voient pas. Rien n'est perdu.</p>}
          <Onglets id={id} choisi={choisi} nom={d.vente.nom} liste={ongletsDe(d)} comptes={{ mots: aRelire(d).length }} />
          {choisi === 'commandes' && <Commandes d={d} />}
          {choisi === 'stand' && <Stand d={d} />}
          {choisi === 'mots' && <Mots d={d} />}
          {choisi === 'livraison' && <Livraison d={d} />}
          {choisi === 'paiements' && <Paiements d={d} />}
          {choisi === 'distribution' && <Distribution d={d} />}
          {choisi === 'mails' && <MailsVente d={d} />}
          {choisi === 'reglages' && (d.vente.genre === 'pulls' ? <ReglagesDeVente d={d} /> : <ReglagesEvenement d={d} />)}
        </>
      )}
    </Lu>
  )
}
