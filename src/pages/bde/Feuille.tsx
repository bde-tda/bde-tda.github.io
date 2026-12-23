import { Link } from 'react-router'
import { Lu, Titre } from '../../composants/Communs.tsx'
import { heureLisible, jourLong } from '../../domaine/dates.ts'
import { enPhrase } from '../../domaine/tournoi/arbre.ts'
import { useLecture, useSite } from '../../site.tsx'
import type { FeuilleMatch, Reponse } from '../../stockage/contrat.ts'
import { stockage } from '../../stockage/index.ts'

async function lireFeuilles(): Promise<Reponse<FeuilleMatch[]>> {
  const r = await stockage.bde.resume()
  if (!r.ok) return r
  const feuilles = await Promise.all(r.valeur.duJour.map((m) => stockage.bde.tournois.lireMatch(m.id)))
  return { ok: true, valeur: feuilles.flatMap((f) => (f.ok ? [f.valeur] : [])) }
}

/** Le téléphone est interdit au lycée : on note les buts au stylo, puis on recopie. */
export function Feuille() {
  const { aujourdhui } = useSite()
  const lecture = useLecture('feuille', lireFeuilles)
  return (
    <div className="papier">
      <p className="retour"><Link to="/bde">Aujourd'hui</Link></p>
      <Titre onglet="Feuille du midi">Feuille du midi</Titre>
      <p>{jourLong(aujourdhui)}. Une croix par but dans les cases.</p>
      <button type="button" className="bouton" onClick={() => window.print()}>Imprimer</button>
      <Lu de={lecture}>
        {(feuilles) => feuilles.length === 0 ? <p>Pas de match aujourd'hui.</p> : feuilles.map(({ match: m, tournoi: t, joueursA, joueursB }) => (
          <section key={m.id} className="feuille">
            <h2>{heureLisible(m.debut)}, {m.nomA} – {m.nomB}</h2>
            <p>{t.nom}, {enPhrase(m.titre)}, {m.terrain.toLowerCase()}. {t.durees.nbMiTemps > 1 ? `${t.durees.nbMiTemps} mi-temps de ${t.durees.miTemps} min, repos ${t.durees.repos} min.` : `${t.durees.miTemps} min de jeu.`}</p>
            <div className="feuille-equipes">
              {([[m.nomA, joueursA], [m.nomB, joueursB]] as const).map(([nom, joueurs]) => (
                <table key={nom}>
                  <thead><tr><th>{nom}</th><th>Buts</th></tr></thead>
                  <tbody>{[...joueurs.map((j) => j.nom), 'Sans nom'].map((j) => <tr key={j}><td>{j}</td><td /></tr>)}<tr className="total"><td>Score final</td><td /></tr></tbody>
                </table>
              ))}
            </div>
          </section>
        ))}
      </Lu>
    </div>
  )
}
