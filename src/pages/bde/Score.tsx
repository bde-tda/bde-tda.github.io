import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useBrouillon } from '../../brouillon.ts'
import { Confirmer, Nombre, Probleme, useAction } from '../../composants/Champs.tsx'
import { Lu, Titre } from '../../composants/Communs.tsx'
import { heureLisible, jourLong } from '../../domaine/dates.ts'
import type { SaisieScore } from '../../domaine/tournoi/statistiques.ts'
import type { Buteur, Cote, Match } from '../../domaine/types.ts'
import { useLecture } from '../../site.tsx'
import type { FeuilleMatch, JoueurPublic, ResultatScore, Suite } from '../../stockage/contrat.ts'
import { stockage } from '../../stockage/index.ts'
import { Introuvable } from '../Introuvable.tsx'

const COTES: Cote[] = ['a', 'b']
/** Clés d'une équipe : le numéro du joueur, « ? » sans nom, « csc » contre son camp. */
type Buts = Record<Cote, Record<string, number>>
interface Brouillon { buts: Buts; tab: { a: number; b: number } | null }

const somme = (x: Record<string, number>) => Object.values(x).reduce((s, n) => s + n, 0)

function depart(m: Match): Brouillon {
  const buts: Buts = { a: {}, b: {} }
  for (const x of m.buteurs) buts[x.cote][x.joueur ?? 'csc'] = x.n
  if (m.score && !m.forfait) for (const c of COTES) {
    const reste = m.score[c] - somme(buts[c])
    if (reste > 0) buts[c]['?'] = reste
  }
  return { buts, tab: m.tirsAuBut }
}

const saisie = (b: Brouillon, avecTab: boolean): SaisieScore => ({
  score: { a: somme(b.buts.a), b: somme(b.buts.b) },
  tirsAuBut: avecTab ? b.tab : null,
  forfait: null,
  buteurs: COTES.flatMap((cote) => Object.entries(b.buts[cote]).filter(([k, n]) => k !== '?' && n > 0).map(([k, n]): Buteur => ({ cote, joueur: k === 'csc' ? null : k, n }))),
})

function Bilan({ f, r, corriger }: { f: FeuilleMatch; r: ResultatScore; corriger: () => void }) {
  const resume = useLecture('resume', () => stockage.bde.resume())
  const suivant = resume.etat === 'pret' ? [...resume.valeur.aSaisir, ...resume.valeur.duJour.filter((m) => !m.score && m.idA && m.idB)].find((m) => m.id !== f.match.id) : undefined
  const { match: m } = f
  return (
    <div className="bilan">
      <p className="bilan-ok" role="status">{m.score ? 'Score validé' : 'Score effacé'}</p>
      {m.score && <p className="bilan-score">{m.nomA} <b>{m.score.a} – {m.score.b}</b> {m.nomB}</p>}
      {r.effets.length > 0 && <ul className="regles">{r.effets.map((e) => <li key={e}>{e}</li>)}</ul>}
      <div className="pile">
        {suivant && <Link className="bouton" to={`/bde/score/${suivant.id}`}>Match suivant<small>{suivant.nomA} – {suivant.nomB}</small></Link>}
        <Link className={suivant ? 'bouton second' : 'bouton'} to="/bde">Retour à aujourd'hui</Link>
        <Link className="bouton second" to={`/tournois/${m.tournoiSlug}/${m.tour === 'poule' ? 'poules' : 'arbre'}`}>Voir {m.tour === 'poule' ? 'le classement' : "l'arbre"}</Link>
        <button type="button" className="bouton second" onClick={corriger}>Corriger ce score</button>
      </div>
    </div>
  )
}

function Ecran({ f }: { f: FeuilleMatch }) {
  const { match: m, tournoi: t } = f
  const parBut = m.regles.unite === 'but'
  const [d, changer, vider] = useBrouillon<Brouillon>(`score:${m.id}:${t.version}`, depart(m))
  const [retirer, setRetirer] = useState(false)
  const [fini, setFini] = useState<ResultatScore | null>(null)
  const [attente, setAttente] = useState<{ r: ResultatScore; s: SaisieScore | null } | null>(null)
  const { erreur, setErreur, occupe, lancer } = useAction()
  const [a, b] = [somme(d.buts.a), somme(d.buts.b)]
  const nul = a === b
  const avecTab = m.tour !== 'poule' && nul && m.regles.nul

  if (fini) return <Bilan f={f} r={fini} corriger={() => setFini(null)} />

  function envoyer(s: SaisieScore | null, suite: Suite) {
    void lancer(() => stockage.bde.tournois.enregistrerScore(m.id, s, suite), (r) => {
      if (r.etat === 'enregistre') {
        vider()
        setAttente(null)
        setFini(r)
        window.scrollTo(0, 0)
      } else setAttente({ r, s })
    })
  }
  if (attente) {
    const { r, s } = attente
    return (
      <div className="bilan">
        <h2>{r.etat === 'bloque' ? 'Des matchs déjà joués dépendent de ce score' : 'Ce score change la suite'}</h2>
        <ul className="regles">{r.effets.map((e) => <li key={e}>{e}</li>)}</ul>
        <Probleme>{erreur}</Probleme>
        <div className="pile">
          {r.etat === 'a-confirmer' ? <button type="button" className="bouton" disabled={occupe} onClick={() => envoyer(s, 'confirmer')}>Oui, enregistrer</button> : (
            <>
              <button type="button" className="bouton" disabled={occupe} onClick={() => envoyer(s, 'garder')}>Garder ces matchs<small>leurs scores restent tels quels</small></button>
              <button type="button" className="bouton second" disabled={occupe} onClick={() => envoyer(s, 'rejouer')}>Les rejouer<small>leurs scores sont effacés, ils n'ont plus de date</small></button>
            </>
          )}
          <button type="button" className="bouton second" onClick={() => { setErreur(''); setAttente(null) }}>Revenir au score</button>
        </div>
      </div>
    )
  }

  const compter = (c: Cote, cle: string, n: number) => changer({ ...d, buts: { ...d.buts, [c]: { ...d.buts[c], [cle]: Math.max(0, (d.buts[c][cle] ?? 0) + n) } } })
  function toucher(c: Cote, cle: string) {
    setErreur('')
    compter(c, cle, retirer ? -1 : 1)
    if (retirer) setRetirer(false)
  }
  const touche = (c: Cote, cle: string, nom: string) => (
    <button key={cle} type="button" className={d.buts[c][cle] ? 'marque-but' : undefined} onClick={() => toucher(c, cle)} aria-label={`${retirer ? 'Retirer un but' : 'Un but'}\u00a0: ${nom}, ${c === 'a' ? m.nomA : m.nomB}`}>
      <span>{nom}</span>{(d.buts[c][cle] ?? 0) > 0 && <b>{d.buts[c][cle]}</b>}
    </button>
  )
  /** Au basket : on tape le total. Les points par joueur sont facultatifs. */
  function total(c: Cote, n: number) {
    const nommes = somme(d.buts[c]) - (d.buts[c]['?'] ?? 0)
    changer({ ...d, buts: { ...d.buts, [c]: { ...d.buts[c], '?': Math.max(0, n - nommes) } } })
  }
  function points(c: Cote, j: string, n: number) {
    const reste = (d.buts[c]['?'] ?? 0) - (n - (d.buts[c][j] ?? 0))
    changer({ ...d, buts: { ...d.buts, [c]: { ...d.buts[c], [j]: n, '?': Math.max(0, reste) } } })
  }
  const liste = (c: Cote): JoueurPublic[] => (c === 'a' ? f.joueursA : f.joueursB)
  const nombre = (s: string) => Math.min(199, Number(s.replace(/\D/g, '')) || 0)

  return (
    <>
      <div className="tableau">
        <p>{m.nomA}</p><p>{m.nomB}</p>
        {parBut ? <output aria-live="polite">{a} – {b}</output> : (
          <div className="totaux">
            {COTES.map((c) => <input key={c} inputMode="numeric" aria-label={`Score de ${c === 'a' ? m.nomA : m.nomB}`} value={somme(d.buts[c]) || ''} placeholder="0" onChange={(e) => total(c, nombre(e.target.value))} />)}
          </div>
        )}
      </div>
      {parBut ? (
        <div className={retirer ? 'buteurs retire' : 'buteurs'}>
          {COTES.map((c) => (
            <div key={c}>
              {liste(c).map((j) => touche(c, j.id, j.nom))}
              {touche(c, '?', 'But sans nom')}
              {touche(c, 'csc', 'Contre son camp')}
            </div>
          ))}
        </div>
      ) : (
        <details className="plus">
          <summary>Ajouter les points de chaque joueur (facultatif)</summary>
          <div className="points-joueurs">
            {COTES.map((c) => (
              <div key={c}>
                {liste(c).map((j) => <label key={j.id}><span>{j.nom}</span><input inputMode="numeric" value={d.buts[c][j.id] || ''} placeholder="0" onChange={(e) => points(c, j.id, nombre(e.target.value))} /></label>)}
              </div>
            ))}
          </div>
        </details>
      )}
      {avecTab && (
        <div className="tab">
          <p><b>Égalité.</b> Qui gagne aux tirs au but&nbsp;?</p>
          <Nombre nom={m.nomA} valeur={d.tab?.a ?? 0} max={30} changer={(n) => changer({ ...d, tab: { a: n, b: d.tab?.b ?? 0 } })} />
          <Nombre nom={m.nomB} valeur={d.tab?.b ?? 0} max={30} changer={(n) => changer({ ...d, tab: { a: d.tab?.a ?? 0, b: n } })} />
        </div>
      )}
      <Probleme>{erreur}</Probleme>
      <div className="actions actions-score">
        {parBut && <button type="button" className="bouton second" aria-pressed={retirer} onClick={() => setRetirer(!retirer)}>{retirer ? 'Touche un nom' : '− Retirer'}</button>}
        <button type="button" className="bouton" disabled={occupe} onClick={() => envoyer(saisie(d, avecTab), 'verifier')}>Valider {a} – {b}</button>
      </div>
      <details className="plus">
        <summary>Forfait, report, effacer</summary>
        <div className="pile">
          {COTES.map((c) => <Confirmer key={c} nom={`${c === 'a' ? m.nomA : m.nomB} est absent`} question={`${c === 'a' ? m.nomA : m.nomB} perd ${m.regles.forfait} à 0 par forfait.`} oui="Valider le forfait" faire={() => envoyer({ ...saisie(d, false), buteurs: [], forfait: c }, 'verifier')} />)}
          <Confirmer nom="Les deux équipes sont absentes" question="Les deux équipes perdent ce match." oui="Valider le double forfait" faire={() => envoyer({ ...saisie(d, false), buteurs: [], forfait: 'double' }, 'verifier')} />
          {m.score ? <Confirmer nom="Effacer ce score" question="Le match redevient «&nbsp;à jouer&nbsp;»." oui="Effacer le score" faire={() => envoyer(null, 'verifier')} /> : <Link className="bouton second" to={`/bde/match/${m.id}`}>Déplacer ou reporter ce match</Link>}
        </div>
      </details>
    </>
  )
}

export function Score() {
  const { id = '' } = useParams()
  const lecture = useLecture(`match:${id}`, () => stockage.bde.tournois.lireMatch(id))
  return (
    <div className="ecran-score">
      <Lu de={lecture} refus={<Introuvable />}>
        {(f) => (
          <>
            <p className="retour"><Link to="/bde">Aujourd'hui</Link></p>
            <Titre onglet={`Score, ${f.match.nomA} – ${f.match.nomB}`}><span className="titre-petit">{f.match.titre}{f.match.jour && `, ${jourLong(f.match.jour)}, ${heureLisible(f.match.debut)}`}</span></Titre>
            {f.match.idA && f.match.idB ? <Ecran key={`${id}`} f={f} /> : <p className="alerte">Les deux équipes ne sont pas encore connues.</p>}
          </>
        )}
      </Lu>
    </div>
  )
}
