import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { Choix } from '../../../composants/Champs.tsx'
import { Lu, Titre } from '../../../composants/Communs.tsx'
import { etiquettesDe, type Etiquette } from '../../../domaine/boutique/evenements.ts'
import { jourLong } from '../../../domaine/dates.ts'
import { useLecture, useSite } from '../../../site.tsx'
import type { VenteBde } from '../../../stockage/contrat.ts'
import { outilsDemo, stockage } from '../../../stockage/index.ts'
import { Introuvable } from '../../Introuvable.tsx'

const PAR_PAGE = 10

function Etiquettes({ lignes, nom }: { lignes: Etiquette[]; nom: string }) {
  const { reglages } = useSite()
  const pages = Array.from({ length: Math.ceil(lignes.length / PAR_PAGE) }, (_, i) => lignes.slice(i * PAR_PAGE, (i + 1) * PAR_PAGE))
  return pages.map((page) => (
    <ul key={page[0]!.id} className="planche">
      {page.map((l) => (
        <li key={l.id} className="paquet">
          <p className={l.prenom.length > 18 ? 'paquet-qui nom-long' : 'paquet-qui'}><b>{l.prenom} {l.initiale}.</b><span>{l.classe}</span></p>
          <p className={l.mot.length > 120 ? 'paquet-mot long-mot' : 'paquet-mot'}>{l.mot}</p>
          <p>{l.de}</p>
          <p className="paquet-pied"><span>{l.numero}</span><span>{l.quoi}</span><span>{outilsDemo ? 'Démo, données fictives' : `${nom}, BDE ${reglages.nomBde}`}</span></p>
        </li>
      ))}
    </ul>
  ))
}

const Liste = ({ lignes }: { lignes: Etiquette[] }) => [...new Set(lignes.map((l) => l.classe))].map((classe) => {
  const siennes = lignes.filter((l) => l.classe === classe)
  return (
    <section key={classe} className="feuille liste-classe">
      <h2>{classe}</h2>
      <table>
        <thead><tr><th>Étiquette</th><th>Pour</th><th>Quoi</th><th>Livré</th></tr></thead>
        <tbody>{siennes.map((l) => <tr key={l.id}><td>{l.numero}</td><td>{l.prenom} {l.initiale}.</td><td>{l.quoi}</td><td /></tr>)}</tbody>
      </table>
      <p>{siennes.length} paquet{siennes.length > 1 && 's'}</p>
    </section>
  )
})

function Page({ d, liste }: { d: VenteBde; liste: boolean }) {
  const toutes = etiquettesDe(d.commandes, d.vente)
  const ids = (useLocation().state as { ids?: string[] } | null)?.ids
  const nouvelles = ids ? toutes.filter((l) => ids.includes(l.id)) : []
  const [choix, setChoix] = useState<'nouvelles' | 'toutes'>(nouvelles.length > 0 ? 'nouvelles' : 'toutes')
  const lignes = !liste && choix === 'nouvelles' ? nouvelles : toutes
  const titre = liste ? 'Liste de livraison' : 'Étiquettes'
  return (
    <div className={liste ? 'papier' : 'papier papier-etiquettes'}>
      <p className="retour"><Link to={`/bde/ventes/${d.vente.id}/livraison`}>Livraison</Link></p>
      <Titre onglet={`${titre}, ${d.vente.nom}`}>{titre}</Titre>
      <p>{d.vente.nom}{d.vente.livraison && `, ${jourLong(d.vente.livraison)}`}. {liste ? 'Une croix par paquet livré.' : 'Dix étiquettes par feuille A4. Imprime à 100 %, puis coupe sur les traits.'}</p>
      {!liste && nouvelles.length > 0 && nouvelles.length < toutes.length && <Choix nom="Imprimer" valeur={choix} options={[['nouvelles', `Les nouvelles (${nouvelles.length})`], ['toutes', `Toutes (${toutes.length})`]]} changer={setChoix} />}
      {lignes.length === 0 ? <p className="statut">Aucune étiquette. Prépare-les d'abord dans «&nbsp;Livraison&nbsp;».</p> : <button type="button" className="bouton" onClick={() => window.print()}>Imprimer</button>}
      {liste ? <Liste lignes={lignes} /> : <Etiquettes lignes={lignes} nom={d.vente.nom} />}
    </div>
  )
}

export function Imprimer() {
  const { id = '', quoi = '' } = useParams()
  const lecture = useLecture(`vente-bde:${id}`, () => stockage.bde.ventes.lire(id))
  if (quoi !== 'etiquettes' && quoi !== 'liste') return <Introuvable />
  return <Lu de={lecture} refus={<Introuvable />}>{(d) => (d.vente.genre === 'evenement' ? <Page d={d} liste={quoi === 'liste'} /> : <Introuvable />)}</Lu>
}
