import { useState } from 'react'
import { Case, Champ, Choix, Nombre } from '../../composants/Champs.tsx'
import { ajouterJours, enMinutes, heureLisible, jourCourt, jourSansNom, midiPossible, nomDuJour, prochainsMidis } from '../../domaine/dates.ts'
import { capacite, prevision, REGLES, reglagesImpossibles } from '../../domaine/tournoi/capacite.ts'
import { JOURS_SEMAINE } from '../../domaine/tournoi/inscription.ts'
import type { Critere, Jour, Tournoi } from '../../domaine/types.ts'
import type { ReglagesTournoi } from '../../stockage/contrat.ts'

export function reglagesNeufs(aujourdhui: Jour): ReglagesTournoi {
  const cloture = ajouterJours(aujourdhui, 14)
  return {
    nom: '', sport: 'foot', regles: REGLES.foot, format: 'poules', placesMax: 8, joueursParEquipe: 5, remplacantsMax: 3, cloture,
    jours: prochainsMidis(ajouterJours(cloture, 3), 10, ['mardi', 'jeudi']), terrains: ['Terrain de la cour'],
    pauses: { premiere: { debut: '11:50', fin: '12:45' }, deuxieme: { debut: '12:45', fin: '13:40' }, etatDeuxieme: 'secours' },
    durees: { nbMiTemps: 2, miTemps: 6, repos: 3, entreMatchs: 5, arrivee: 5, departage: 5, matchsParPause: 2 },
    points: { victoire: 3, nul: 1, defaite: 0 }, criteres: ['difference', 'marques', 'direct'], petiteFinale: true,
  }
}

export const lesReglages = (t: Tournoi): ReglagesTournoi => ({
  nom: t.nom, sport: t.sport, regles: t.regles, format: t.format, placesMax: t.placesMax, joueursParEquipe: t.joueursParEquipe, remplacantsMax: t.remplacantsMax, cloture: t.cloture,
  jours: t.jours, terrains: t.terrains, pauses: t.pauses, durees: t.durees, points: t.points, criteres: t.criteres, petiteFinale: t.petiteFinale,
})

const s = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`

/** Toujours visible : ce qui tient dans une pause, et si le nombre de midis suffit. */
export function Verdict({ r, equipes, court = false }: { r: ReglagesTournoi; equipes: number; court?: boolean }) {
  const impossible = reglagesImpossibles(r)
  if (impossible) return <div className="verdict non" role="status"><b>Ça ne tient pas.</b> {impossible}</div>
  const premier = r.format === 'poules' ? 'poule' : 'quart'
  const [c, f] = [capacite(r, premier), capacite(r, 'finale')]
  const p = prevision(r, equipes)
  const etat = p.midis === null || r.jours.length < p.midis ? 'non' : r.jours.length < p.conseilles! ? 'juste' : 'oui'
  const horaires = c.departs.map(heureLisible).join(' et ')
  if (court) return (
    <div className={`verdict ${etat}`} role="status">
      <p><b>{s(c.prevus, 'match')} par pause</b> de {c.duree} min{c.toutJuste && ', tout juste'}. {p.midis === null ? 'Les finales ne tiennent pas.' : etat === 'non' ? `Il manque ${s(p.midis - r.jours.length, 'midi')}.` : etat === 'juste' ? 'Assez de midis, sans réserve.' : 'Assez de midis.'}</p>
    </div>
  )
  return (
    <div className={`verdict ${etat}`}>
      <p><b>{s(c.prevus, 'match')} par pause</b>, de {c.duree} minutes : {horaires}, fini à {heureLisible(c.fin)}.{c.maximum > c.prevus && ` Il pourrait en tenir ${c.maximum}.`}{c.toutJuste && ' Tout juste.'}</p>
      {f.duree !== c.duree && <p>Phases finales&nbsp;: {s(f.prevus, 'match')} de {f.duree} minutes, avec le temps pour départager.</p>}
      <p>
        {s(equipes, 'équipe')} : {s(p.matchs, 'match')}, {p.midis === null ? 'impossible' : `${s(p.midis, 'midi')} au moins`}. Tu en as {r.jours.length} : <b>{etat === 'oui' ? 'ça tient.' : etat === 'juste' ? `ça tient, sans réserve en cas de pluie. Prévois-en ${p.conseilles}.` : `il en manque ${(p.midis ?? 0) - r.jours.length}.`}</b>
      </p>
    </div>
  )
}

interface Props { r: ReglagesTournoi; changer: (r: ReglagesTournoi) => void }

export function ChampsJeu({ r, changer, fige }: Props & { fige: boolean }) {
  const mettre = (x: Partial<ReglagesTournoi>) => changer({ ...r, ...x })
  return (
    <>
      <Champ nom="Nom du tournoi">{(id) => <input id={id} value={r.nom} maxLength={40} placeholder="Foot de printemps" onChange={(e) => mettre({ nom: e.target.value })} />}</Champ>
      {!fige && (
        <>
          <Choix nom="Sport" valeur={r.sport} options={[['foot', 'Foot'], ['basket', 'Basket'], ['autre', 'Autre']]} changer={(sport) => mettre({ sport, regles: { ...REGLES[sport] }, ...(sport === 'foot' ? { points: { victoire: 3, nul: 1, defaite: 0 } } : { points: { victoire: 2, nul: 1, defaite: 0 } }) })} />
          {r.sport === 'autre' && (
            <>
              <Champ nom="Quel sport&nbsp;?">{(id) => <input id={id} value={r.regles.nom} maxLength={20} placeholder="Hand" onChange={(e) => mettre({ regles: { ...r.regles, nom: e.target.value } })} />}</Champ>
              <Choix nom="On marque des" valeur={r.regles.unite} options={[['but', 'buts'], ['point', 'points']]} changer={(unite) => mettre({ regles: { ...r.regles, unite } })} />
              <Case coche={r.regles.nul} changer={(nul) => mettre({ regles: { ...r.regles, nul } })}>Le match nul est possible</Case>
            </>
          )}
          <Choix nom="Format" valeur={r.format} options={[['poules', 'Poules puis finales'], ['elimination', 'Élimination directe']]} changer={(format) => mettre({ format })} />
          <Case coche={r.petiteFinale} changer={(petiteFinale) => mettre({ petiteFinale })}>Jouer une petite finale pour la 3e place</Case>
          <Nombre nom="Équipes au maximum" valeur={r.placesMax} min={3} max={16} changer={(placesMax) => mettre({ placesMax })} />
          <Nombre nom="Joueurs par équipe" valeur={r.joueursParEquipe} min={1} max={15} changer={(joueursParEquipe) => mettre({ joueursParEquipe })} />
          <Nombre nom="Remplaçants au maximum" valeur={r.remplacantsMax} max={10} changer={(remplacantsMax) => mettre({ remplacantsMax })} />
          <Champ nom="Dernier jour pour s'inscrire">{(id) => <input id={id} type="date" value={r.cloture} onChange={(e) => e.target.value && mettre({ cloture: e.target.value })} />}</Champ>
          <Champ nom="Terrains" aide="Plusieurs terrains&nbsp;? Sépare-les par une virgule.">{(id) => <TexteListe id={id} valeur={r.terrains} changer={(terrains) => mettre({ terrains })} />}</Champ>
        </>
      )}
    </>
  )
}

function TexteListe({ id, valeur, changer }: { id: string; valeur: string[]; changer: (v: string[]) => void }) {
  const [texte, setTexte] = useState(valeur.join(', '))
  return <input id={id} value={texte} onChange={(e) => { setTexte(e.target.value); changer([...new Set(e.target.value.split(',').map((x) => x.trim()).filter(Boolean))]) }} />
}

const CRITERES = (unite: string): Record<Critere, string> => ({ difference: `Différence de ${unite}s`, marques: `${unite[0]!.toUpperCase()}${unite.slice(1)}s marqués`, direct: 'Résultat de leur match' })

export function ChampsPoints({ r, changer }: Props) {
  const mettre = (x: Partial<ReglagesTournoi>) => changer({ ...r, ...x })
  const monter = (i: number) => mettre({ criteres: r.criteres.map((c, k) => (k === i - 1 ? r.criteres[i]! : k === i ? r.criteres[i - 1]! : c)) })
  return (
    <>
      <Nombre nom="Victoire" unite={r.points.victoire > 1 ? 'pts' : 'pt'} valeur={r.points.victoire} max={10} changer={(victoire) => mettre({ points: { ...r.points, victoire } })} />
      {r.regles.nul && <Nombre nom="Match nul" unite={r.points.nul > 1 ? 'pts' : 'pt'} valeur={r.points.nul} max={10} changer={(nul) => mettre({ points: { ...r.points, nul } })} />}
      <Nombre nom="Défaite" unite={r.points.defaite > 1 ? 'pts' : 'pt'} valeur={r.points.defaite} max={10} changer={(defaite) => mettre({ points: { ...r.points, defaite } })} />
      <Nombre nom="Score d'un forfait" unite="à 0" valeur={r.regles.forfait} min={1} max={30} changer={(forfait) => mettre({ regles: { ...r.regles, forfait } })} />
      <p className="champ-nom">En cas d'égalité, on regarde dans l'ordre</p>
      <ol className="ordre">
        {r.criteres.map((c, i) => <li key={c}><span>{i + 1}. {CRITERES(r.regles.unite)[c]}</span>{i > 0 && <button type="button" onClick={() => monter(i)}>Monter<span className="hors-ecran"> {CRITERES(r.regles.unite)[c]}</span></button>}</li>)}
      </ol>
      <p className="lieu">Puis un tirage au sort.</p>
    </>
  )
}

export function ChampsDurees({ r, changer }: Props) {
  const d = r.durees
  const mettre = (x: Partial<typeof d>) => changer({ ...r, durees: { ...d, ...x } })
  return (
    <>
      <Nombre nom="Mi-temps" valeur={d.nbMiTemps} min={1} max={4} changer={(nbMiTemps) => mettre({ nbMiTemps })} />
      <Nombre nom="Durée d'une mi-temps" unite="min" valeur={d.miTemps} min={1} max={45} changer={(miTemps) => mettre({ miTemps })} />
      <Nombre nom="Matchs par pause, au maximum" valeur={d.matchsParPause} min={1} max={6} changer={(matchsParPause) => mettre({ matchsParPause })} />
      <details className="plus">
        <summary>Repos, changement d'équipe, prolongation</summary>
        <Nombre nom="Repos entre mi-temps" unite="min" valeur={d.repos} max={15} changer={(repos) => mettre({ repos })} />
        <Nombre nom="Entre deux matchs" unite="min" valeur={d.entreMatchs} max={20} changer={(entreMatchs) => mettre({ entreMatchs })} />
        <Nombre nom="Pour arriver au terrain" unite="min" valeur={d.arrivee} max={20} changer={(arrivee) => mettre({ arrivee })} />
        <Nombre nom="Pour départager (tirs au but)" unite="min" valeur={d.departage} max={20} changer={(departage) => mettre({ departage })} />
      </details>
    </>
  )
}

export function ChampsJours({ r, changer, aujourdhui }: Props & { aujourdhui: Jour }) {
  const semaine = [...new Set(r.jours.map(nomDuJour))]
  const [ajout, setAjout] = useState('')
  const [refus, setRefus] = useState('')
  const mettre = (jours: Jour[]) => changer({ ...r, jours: [...new Set(jours)].toSorted() })
  const passes = r.jours.filter((j) => j < aujourdhui)
  const futurs = r.jours.filter((j) => j >= aujourdhui)
  const depart = futurs[0] ?? (r.cloture >= aujourdhui ? ajouterJours(r.cloture, 1) : ajouterJours(aujourdhui, 1))
  const refaire = (debut: Jour, combien: number, jours: string[]) => mettre([...passes, ...prochainsMidis(debut, combien, jours)])
  function basculer(j: string) {
    const nouveaux = semaine.includes(j) ? semaine.filter((x) => x !== j) : [...semaine, j]
    if (nouveaux.length) refaire(depart, futurs.length, nouveaux)
  }
  function ajouter() {
    if (!ajout) return
    if (ajout < aujourdhui || !midiPossible(ajout)) return setRefus("Ce jour ne va pas\u00a0: passé, mercredi, week-end, vacances ou jour férié.")
    setRefus('')
    setAjout('')
    mettre([...r.jours, ajout])
  }
  return (
    <>
      <div className="champ">
        <span className="champ-nom">Jours de la semaine</span>
        <div className="libres-choix quatre">{JOURS_SEMAINE.map((j) => <button key={j} type="button" aria-pressed={semaine.includes(j)} onClick={() => basculer(j)}>{j}</button>)}</div>
      </div>
      {passes.length === 0 && <Champ nom="Premier midi">{(id) => <input id={id} type="date" value={depart} onChange={(e) => e.target.value && refaire(e.target.value, futurs.length || 1, semaine.length ? semaine : ['mardi', 'jeudi'])} />}</Champ>}
      <Nombre nom={passes.length ? 'Midis restants' : 'Nombre de midis'} valeur={futurs.length} min={1} max={60} changer={(n) => mettre(n < futurs.length ? [...passes, ...futurs.slice(0, n)] : [...r.jours, ...prochainsMidis(ajouterJours(futurs.at(-1) ?? depart, 1), n - futurs.length, semaine)])} />
      <p className="lieu">Du {jourSansNom(r.jours[0] ?? depart)} au {jourSansNom(r.jours.at(-1) ?? depart)}. Les vacances et les jours fériés sont déjà retirés.</p>
      <details className="plus">
        <summary>Voir et changer les dates une par une</summary>
        <ul className="dates-choisies">{futurs.map((j) => <li key={j}><span>{jourCourt(j)}</span><button type="button" aria-label={`Retirer le ${jourCourt(j)}`} onClick={() => futurs.length > 1 && mettre(r.jours.filter((x) => x !== j))}>×</button></li>)}</ul>
        <Champ nom="Ajouter un midi">{(id) => <input id={id} type="date" value={ajout} onChange={(e) => setAjout(e.target.value)} />}</Champ>
        {refus && <p className="alerte" role="alert">{refus}</p>}
        <button type="button" className="bouton second" onClick={ajouter}>Ajouter ce jour</button>
      </details>
    </>
  )
}

export function ChampsPauses({ r, changer }: Props) {
  const { pauses } = r
  const heure = (cle: 'premiere' | 'deuxieme', bout: 'debut' | 'fin', nom: string) => (
    <Champ nom={nom}>{(id) => <input id={id} type="time" value={pauses[cle][bout]} onChange={(e) => e.target.value && changer({ ...r, pauses: { ...pauses, [cle]: { ...pauses[cle], [bout]: e.target.value } } })} />}</Champ>
  )
  const minutes = (cle: 'premiere' | 'deuxieme') => enMinutes(pauses[cle].fin) - enMinutes(pauses[cle].debut)
  return (
    <>
      <div className="deux">{heure('premiere', 'debut', '1re pause, début')}{heure('premiere', 'fin', 'fin')}</div>
      <Choix nom="2e pause" valeur={pauses.etatDeuxieme} options={[['jamais', 'Jamais'], ['secours', 'Si besoin'], ['activee', 'Toujours']]} changer={(etatDeuxieme) => changer({ ...r, pauses: { ...pauses, etatDeuxieme } })} />
      {pauses.etatDeuxieme !== 'jamais' && <div className="deux">{heure('deuxieme', 'debut', '2e pause, début')}{heure('deuxieme', 'fin', 'fin')}</div>}
      <p className="lieu">1re pause&nbsp;: {minutes('premiere')} minutes.{pauses.etatDeuxieme === 'secours' && " La 2e sert seulement quand deux équipes ne peuvent pas jouer à la 1re."}</p>
    </>
  )
}
