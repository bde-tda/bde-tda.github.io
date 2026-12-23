import type { Critere } from '../domaine/types.ts'
import { Ecusson } from './Motifs.tsx'
import type { ClassementAffiche, LigneStat, TournoiComplet } from '../stockage/contrat.ts'

const GRACE: Record<Critere | 'tirage', (unite: string) => string> = {
  difference: (u) => `à la différence de ${u}s`,
  marques: (u) => `au nombre de ${u}s marqués`,
  direct: () => 'au résultat de leur match',
  tirage: () => 'au tirage au sort',
}
const signe = (n: number) => (n > 0 ? `+${n}` : String(n).replace('-', '−'))

export function Classement({ c, unite, qualifies = 2 }: { c: ClassementAffiche; unite: string; qualifies?: number }) {
  const phrases = c.lignes.flatMap((l, i) => {
    const suivant = c.lignes[i + 1]
    return l.grace && suivant && l.points === suivant.points && l.joues > 0 ? [`${l.nom} devant ${suivant.nom} grâce ${GRACE[l.grace](unite)}.`] : []
  })
  return (
    <div className="classement">
      <table>
        <caption>Poule {c.poule}{!c.fini && <small> classement provisoire</small>}</caption>
        <thead>
          <tr>
            <th scope="col"><abbr title="Rang">N°</abbr></th><th scope="col" className="nom">Équipe</th>
            <th scope="col"><abbr title="Matchs joués">J</abbr></th>
            <th scope="col" className="large"><abbr title="Gagnés">G</abbr></th><th scope="col" className="large"><abbr title="Nuls">N</abbr></th><th scope="col" className="large"><abbr title="Perdus">P</abbr></th>
            <th scope="col"><abbr title="Différence">+/−</abbr></th><th scope="col"><abbr title="Points">Pts</abbr></th>
          </tr>
        </thead>
        <tbody>
          {c.lignes.map((l, i) => (
            <tr key={l.equipe} className={i < qualifies && !l.abandon ? 'qualifiee' : undefined}>
              <td>{l.abandon ? '–' : l.rang}</td><th scope="row" className="nom"><span><Ecusson nom={l.nom} /><span>{l.nom}{l.abandon && <small> abandon</small>}</span></span></th>
              <td>{l.joues}</td><td className="large">{l.gagnes}</td><td className="large">{l.nuls}</td><td className="large">{l.perdus}</td>
              <td>{signe(l.difference)}</td><td className="pts">{l.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {phrases.map((p) => <p key={p} className="lieu">{p}</p>)}
    </div>
  )
}

const nombre = (n: number) => n.toFixed(1).replace('.', ',')

function Liste({ titre, lignes, detail }: { titre: string; lignes: LigneStat[]; detail: (l: LigneStat) => { fort: string; petit: string } }) {
  return (
    <section>
      <h2>{titre}</h2>
      <ol className="podium">
        {lignes.map((l) => {
          const d = detail(l)
          return (
            <li key={`${l.nom}${l.equipe}`} className={l.rang === 1 ? 'premier' : undefined}>
              <span className="podium-rang">{l.rang}</span>
              <span><b>{l.nom}</b><small>{d.petit}</small></span>
              <span className="podium-total">{d.fort}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export function Stats({ t: { tournoi, stats } }: { t: TournoiComplet }) {
  const { unite } = tournoi.regles
  const s = (n: number) => `${n} ${unite}${n > 1 ? 's' : ''}`
  if (stats.total === 0) return <p className="lieu">Pas encore de {unite} marqué.</p>
  const moyenne = (l: LigneStat) => ({ fort: nombre(l.total / l.matchs), petit: `${s(l.total)} en ${l.matchs} match${l.matchs > 1 ? 's' : ''}` })
  return (
    <div className="stats">
      {stats.buteurs.length > 0 && (
        <Liste titre={unite === 'but' ? 'Meilleurs buteurs' : 'Meilleurs marqueurs'} lignes={stats.buteurs.slice(0, 10)} detail={(l) => ({ fort: String(l.total), petit: l.equipe })} />
      )}
      {stats.attaque.length > 0 && <Liste titre="Meilleure attaque" lignes={stats.attaque} detail={moyenne} />}
      {stats.defense.length > 0 && <Liste titre="Meilleure défense" lignes={stats.defense} detail={(l) => ({ ...moyenne(l), petit: `${s(l.total)} encaissé${l.total > 1 ? 's' : ''} en ${l.matchs} match${l.matchs > 1 ? 's' : ''}` })} />}
      {stats.attribues < stats.total && <p className="lieu">{stats.attribues} {unite}s attribués sur {stats.total}.</p>}
      <p className="lieu">
        Attaque et défense&nbsp;: en moyenne par match, à partir de 2 matchs joués. Les forfaits et les tirs au but ne comptent pas.
        {stats.aAttendre.length > 0 && ` Pas encore assez de matchs\u00a0: ${stats.aAttendre.join(', ')}.`}
      </p>
    </div>
  )
}
