import { Link, NavLink, useParams } from 'react-router'
import { Arbre } from '../composants/Arbre.tsx'
import { Avancee, NOMS_ETATS, Places } from '../composants/CarteTournoi.tsx'
import { Classement, Stats } from '../composants/Classement.tsx'
import { Lu, Titre, Vide } from '../composants/Communs.tsx'
import { LigneMatch, parJour, TitreJour } from '../composants/LigneMatch.tsx'
import { Ecusson } from '../composants/Motifs.tsx'
import { heureLisible, jourLong, jourSansNom } from '../domaine/dates.ts'
import { etatTournoi, type EtatTournoi } from '../domaine/etats.ts'
import type { Tournoi } from '../domaine/types.ts'
import { useLecture, useSite } from '../site.tsx'
import type { TournoiComplet } from '../stockage/contrat.ts'
import { stockage } from '../stockage/index.ts'
import { Fermee, Introuvable } from './Introuvable.tsx'

const ONGLETS = { infos: 'Infos', matchs: 'Matchs', poules: 'Poules', arbre: 'Arbre', stats: 'Stats' }
type Onglet = keyof typeof ONGLETS

/** L'onglet utile s'ouvre tout seul selon l'avancée du tournoi. */
function ongletUtile({ tournoi: t, classements }: TournoiComplet, etat: EtatTournoi): Onglet {
  if (etat === 'termine') return 'arbre'
  if (etat !== 'en-cours') return 'infos'
  return t.format === 'poules' && classements.some((c) => !c.fini) ? 'poules' : 'arbre'
}

const NOMS_CRITERES = { difference: 'différence', marques: 'buts marqués', direct: 'résultat du match entre les équipes' }

function Reglement({ t }: { t: Tournoi }) {
  const d = t.durees
  const criteres = t.criteres.map((c) => (c === 'marques' ? `${t.regles.unite}s marqués` : c === 'difference' ? `différence de ${t.regles.unite}s` : NOMS_CRITERES[c]))
  return (
    <section>
      <h2>Comment ça se joue</h2>
      <ul className="regles">
        <li>{d.nbMiTemps > 1 ? `${d.nbMiTemps} mi-temps de ${d.miTemps} minutes, ${d.repos} minutes de repos.` : `${d.miTemps} minutes de jeu.`}</li>
        <li>Victoire {t.points.victoire} points{t.regles.nul ? `, nul ${t.points.nul}` : ''}, défaite {t.points.defaite}.{!t.regles.nul && ' Pas de match nul\u00a0: on joue la prolongation.'}</li>
        {t.format === 'poules' && <li>En cas d'égalité, on regarde dans l'ordre&nbsp;: {criteres.join(', ')}, puis tirage au sort.</li>}
        <li>Une équipe absente perd {t.regles.forfait} à 0. Sois au terrain {d.arrivee} minutes après la sonnerie.</li>
        <li>Si vous vous qualifiez, vous jouez aux dates prévues.</li>
      </ul>
    </section>
  )
}

export function PageTournoi() {
  const { slug = '', onglet } = useParams()
  const { reglages, aujourdhui } = useSite()
  const lecture = useLecture(`tournoi:${slug}`, () => stockage.tournois.lire(slug))
  if (!reglages.parties.tournois) return <Fermee />
  if (onglet && !(onglet in ONGLETS)) return <Introuvable />
  return (
    <Lu de={lecture} refus={<Introuvable />}>
      {(c) => {
        const { tournoi: t, equipes, matchs, classements } = c
        const etat = etatTournoi(t, t.placesPrises, aujourdhui)
        const actuel = (onglet as Onglet | undefined) ?? ongletUtile(c, etat)
        const publie = matchs.length > 0
        const ouvert = etat === 'inscriptions' && t.calendrier === 'aucun'
        const finales = matchs.filter((m) => m.tour !== 'poule')
        const attente = <Vide titre={aujourdhui <= t.cloture ? `Le tirage se fait après la clôture, le ${jourLong(t.cloture)}.` : 'Le BDE prépare le calendrier.'} />
        return (
          <>
            <Titre onglet={`${ONGLETS[actuel]}, ${t.nom}`}>{t.nom}</Titre>
            <nav className="onglets" aria-label="Parties du tournoi">
              {(Object.keys(ONGLETS) as Onglet[]).filter((o) => o !== 'poules' || t.format === 'poules').map((o) => (
                <NavLink key={o} to={`/tournois/${slug}/${o}`} replace preventScrollReset className={() => (o === actuel ? 'active' : '')} aria-current={o === actuel ? 'page' : undefined}>{ONGLETS[o]}</NavLink>
              ))}
            </nav>

            {actuel === 'infos' && (
              <>
                <p className="etat">{NOMS_ETATS[etat]}</p>
                {ouvert && (
                  <div className="appel">
                    <Places t={t} />
                    <p>Prépare les prénoms, les classes et les pauses où vous êtes libres. Ça prend 2 minutes.</p>
                    <Link className="bouton" to={`/tournois/${slug}/inscription`}>Inscrire mon équipe</Link>
                    <Link className="lien-seul" to="/mon-equipe">J'ai déjà un code d'équipe</Link>
                  </div>
                )}
                {etat === 'complet' && <div className="appel"><Places t={t} /><p>Une place peut se libérer. Passe voir le BDE.</p></div>}
                <dl className="fiche">
                  <div><dt>Sport</dt><dd>{t.regles.nom}</dd></div>
                  <div><dt>Format</dt><dd>{t.format === 'poules' ? 'Poules, puis phases finales' : 'Élimination directe'}</dd></div>
                  <div><dt>Équipe</dt><dd>{t.joueursParEquipe} joueurs{t.remplacantsMax > 0 && `, et jusqu'à ${t.remplacantsMax} remplaçants`}</dd></div>
                  <div><dt>Dates</dt><dd>Du {jourSansNom(t.jours[0]!)} au {jourSansNom(t.jours.at(-1)!)}</dd></div>
                  <div><dt>Heure</dt><dd>De {heureLisible(t.pauses.premiere.debut)} à {heureLisible(t.pauses.premiere.fin)}</dd></div>
                  <div><dt>Lieu</dt><dd>{t.terrains.join(', ')}</dd></div>
                  {aujourdhui <= t.cloture && <div><dt>Inscriptions</dt><dd>Jusqu'au {jourLong(t.cloture)} inclus</dd></div>}
                </dl>
                {t.champion && <p className="champion">Vainqueur&nbsp;: <b>{t.champion}</b></p>}
                {publie && !t.termine && <Avancee t={t} />}
                <Reglement t={t} />
                <section>
                  <h2>Les équipes</h2>
                  {equipes.length === 0 ? <p className="lieu">Sois la première équipe.</p> : (
                    <ul className="equipes">{equipes.map((e) => <li key={e.id}><Link to={`/tournois/${slug}/equipe/${e.id}`}><Ecusson nom={e.nom} />{e.nom}</Link></li>)}</ul>
                  )}
                </section>
              </>
            )}

            {actuel === 'matchs' && (publie ? parJour(matchs).map(([jour, liste]) => (
              <section key={jour}>
                <TitreJour jour={jour} niveau={2} />
                <ul className="liste-matchs">{liste.map((m) => <LigneMatch key={m.id} match={m} avecTournoi={false} />)}</ul>
              </section>
            )) : attente)}

            {actuel === 'poules' && (classements.length > 0 ? (
              <>
                <p className="lieu">{classements.length === 1 ? 'Les 2 premiers jouent la finale.' : classements.length === 3 ? 'Le premier de chaque poule et le meilleur deuxième continuent.' : 'Les 2 premiers de chaque poule continuent.'}</p>
                <div className="grille">{classements.map((p) => <Classement key={p.poule} c={p} unite={t.regles.unite} qualifies={classements.length === 3 ? 1 : 2} />)}</div>
              </>
            ) : attente)}

            {actuel === 'arbre' && (finales.length > 0 ? <Arbre key={slug} matchs={finales} champion={t.champion} /> : attente)}
            {actuel === 'stats' && (publie ? <Stats t={c} /> : attente)}
          </>
        )
      }}
    </Lu>
  )
}
