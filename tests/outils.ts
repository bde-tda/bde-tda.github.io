import { equipeDe, lireArbre } from '../src/domaine/tournoi/arbre.ts'
import type { Situation } from '../src/domaine/tournoi/calendrier.ts'
import { dureeMatch, REGLES } from '../src/domaine/tournoi/capacite.ts'
import type { Equipe, Jour, Libres, Match, Tournoi } from '../src/domaine/types.ts'
import type { Casier } from '../src/stockage/demo/stockageDemo.ts'
import { construire, matchVide, ORDRE_TOURS } from '../src/domaine/tournoi/format.ts'
import { enMinutes, nomDuJour, prochainsMidis } from '../src/domaine/dates.ts'

export function fauxCasier(depart: Record<string, string> = {}): Casier & { contenu: Map<string, string> } {
  const contenu = new Map(Object.entries(depart))
  return { contenu, getItem: (c) => contenu.get(c) ?? null, setItem: (c, v) => void contenu.set(c, v) }
}
export const valeur = <T,>(r: { ok: true; valeur: T } | { ok: false; message?: string }): T => {
  if (!r.ok) throw new Error(`refusé : ${r.message}`)
  return r.valeur
}

export const midis = (n: number, depuis: Jour = '2027-03-09') => prochainsMidis(depuis, n, ['mardi', 'jeudi'])

type Changements = { durees?: Partial<Tournoi['durees']>; pauses?: Partial<Tournoi['pauses']> } & Partial<Omit<Tournoi, 'durees' | 'pauses'>>

export function tournoi({ durees, pauses, ...reste }: Changements = {}): Tournoi {
  return {
    id: 't', slug: 't', nom: 'Essai', sport: 'foot', regles: REGLES.foot, format: 'poules', publie: true, termine: false,
    placesMax: 8, joueursParEquipe: 5, remplacantsMax: 3, cloture: '2027-03-01', jours: midis(10), terrains: ['Terrain de la cour'],
    points: { victoire: 3, nul: 1, defaite: 0 }, criteres: ['difference', 'marques', 'direct'], petiteFinale: true,
    calendrier: 'publie', tirages: [], nomsEffaces: false, version: 1,
    ...reste,
    durees: { nbMiTemps: 2, miTemps: 6, repos: 3, entreMatchs: 5, arrivee: 5, departage: 5, matchsParPause: 2, ...durees },
    pauses: { premiere: { debut: '11:50', fin: '12:45' }, deuxieme: { debut: '12:45', fin: '13:40' }, etatDeuxieme: 'secours', ...pauses },
  }
}

export const equipes = (n: number): Equipe[] => Array.from({ length: n }, (_, i) => ({ id: `e${i + 1}`, tournoiId: 't', nom: `Équipe ${i + 1}`, poule: null, abandon: null }))
export const toujours: Libres = { lundi: 3, mardi: 3, jeudi: 3, vendredi: 3 }

/** Une poule écrite « A 3-2 B ». Un score « ? » n'est pas joué. */
export function poule(lignes: string[]): { equipes: Equipe[]; matchs: Match[] } {
  const t = tournoi()
  const matchs = lignes.map((l, i): Match => {
    const [a, score, b] = l.split(' ') as [string, string, string]
    const [x, y] = score.split('-').map(Number)
    return { ...matchVide(t, i + 1, 'poule', 0), poule: 'A', equipeA: a, equipeB: b, jour: '2027-03-09', score: score === '?' ? null : { a: x!, b: y! } }
  })
  const ids = [...new Set(matchs.flatMap((m) => [m.equipeA!, m.equipeB!]))].toSorted()
  return { matchs, equipes: ids.map((id) => ({ id, tournoiId: 't', nom: id, poule: 'A', abandon: null })) }
}

export const AVANT = '2027-03-08'

export function situation(t: Tournoi, n: number, libres: Record<string, Libres> = {}, graine = 1): Situation {
  const eq = equipes(n)
  const tous = Object.fromEntries(eq.map((e) => [e.id, libres[e.id] ?? toujours]))
  const s = construire(t, eq.map((e) => e.id), tous, graine)
  return { t, equipes: eq.map((e) => ({ ...e, poule: s.poules[e.id] ?? null })), matchs: s.matchs, libres: tous, blocs: [], aujourdhui: AVANT, graine }
}

function exige(vrai: boolean, message: string) {
  if (!vrai) throw new Error(`Règle cassée : ${message}`)
}

/** Les règles qu'aucun calendrier ne doit casser. */
export function verifier(s: Situation, message: string) {
  const { t, matchs, libres } = s
  const arbre = lireArbre(t, s.equipes, matchs)
  // Un match du jour ou passé ne bouge plus : il garde l'heure et la durée d'avant.
  const poses = matchs.filter((m) => m.jour && !m.annule && m.jour > s.aujourdhui && !m.score).map((m) => {
    const p = arbre.places.get(m.id)!
    const debut = enMinutes(m.debut)
    return { m, debut, fin: debut + dureeMatch(t, m.tour), ici: [equipeDe(p.a), equipeDe(p.b)].filter((e) => e !== null) }
  })
  for (const { m, debut, fin, ici } of poses) {
    exige(t.jours.includes(m.jour!), `${message} : jour hors du tournoi`)
    const h = m.pause === 1 ? t.pauses.premiere : t.pauses.deuxieme
    exige(debut >= enMinutes(h.debut) && fin <= enMinutes(h.fin), `${message} : ${m.id} déborde de la pause`)
    exige(m.pause === 1 || t.pauses.etatDeuxieme !== 'jamais', `${message} : deuxième pause interdite`)
    if (!m.verrouille) for (const e of ici) exige(((libres[e]![nomDuJour(m.jour!) as 'mardi'] >> (m.pause - 1)) & 1) === 1, `${message} : ${e} pas libre`)
    for (const x of poses) {
      if (x.m.id === m.id) continue
      if (x.m.jour === m.jour) {
        exige(!ici.some((e) => x.ici.includes(e)), `${message} : deux matchs le même jour`)
        exige(x.m.terrain !== m.terrain || x.debut >= fin || x.fin <= debut, `${message} : chevauchement`)
      }
      exige(ORDRE_TOURS[x.m.tour] <= ORDRE_TOURS[m.tour] || x.m.jour! > m.jour!, `${message} : ordre des tours`)
    }
  }
}

/** Joue tout ce qui est prévu jusqu'à un jour donné. */
export function jouer(s: Situation, jusqua: string, h: () => number): Situation {
  let matchs = s.matchs
  for (const id of matchs.toSorted((x, y) => ORDRE_TOURS[x.tour] - ORDRE_TOURS[y.tour]).map((m) => m.id)) {
    const p = lireArbre(s.t, s.equipes, matchs).places.get(id)!
    const [a, b] = [equipeDe(p.a), equipeDe(p.b)]
    matchs = matchs.map((m) => (m.id === id && m.jour && m.jour <= jusqua && a && b ? { ...m, equipeA: a, equipeB: b, score: { a: 1 + Math.floor(h() * 40), b: 0 } } : m))
  }
  return { ...s, matchs, aujourdhui: jusqua }
}
