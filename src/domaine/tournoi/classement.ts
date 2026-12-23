import type { Critere, Equipe, Match, Tournoi } from '../types.ts'

export interface Ligne {
  equipe: string
  joues: number
  gagnes: number
  nuls: number
  perdus: number
  pour: number
  contre: number
  difference: number
  points: number
  rang: number
  /** Encore à égalité avec une autre équipe, tous critères compris. */
  exAequo: boolean
  /** Ce qui l'a placée devant l'équipe suivante, à points égaux. */
  grace: Critere | 'tirage' | null
  abandon: boolean
}

export interface Classement {
  lignes: Ligne[]
  fini: boolean
  /** Égalités à départager par un tirage au sort, parce que la place change quelque chose. */
  aTirer: string[][]
}

type Regles = Pick<Tournoi, 'points' | 'criteres' | 'regles' | 'tirages'>

/** Un forfait compte 3-0 (ou 10-0). En double forfait, chaque équipe est traitée comme absente. */
function pourContre(m: Match, equipe: string, r: Regles): { pour: number; contre: number } {
  const cote = m.equipeA === equipe ? 'a' : 'b'
  if (m.forfait === 'double' || m.forfait === cote) return { pour: 0, contre: r.regles.forfait }
  if (m.forfait) return { pour: r.regles.forfait, contre: 0 }
  return cote === 'a' ? { pour: m.score!.a, contre: m.score!.b } : { pour: m.score!.b, contre: m.score!.a }
}

function compter(equipe: string, matchs: Match[], r: Regles): Ligne {
  const l: Ligne = { equipe, joues: 0, gagnes: 0, nuls: 0, perdus: 0, pour: 0, contre: 0, difference: 0, points: 0, rang: 1, exAequo: false, grace: null, abandon: false }
  for (const m of matchs) {
    if (!m.score || (m.equipeA !== equipe && m.equipeB !== equipe)) continue
    const { pour, contre } = pourContre(m, equipe, r)
    l.joues += 1
    l.pour += pour
    l.contre += contre
    if (pour > contre) l.gagnes += 1
    else if (pour < contre) l.perdus += 1
    else l.nuls += 1
  }
  l.difference = l.pour - l.contre
  l.points = l.gagnes * r.points.victoire + l.nuls * r.points.nul + l.perdus * r.points.defaite
  return l
}

/** Coupe une liste en groupes d'égalité, le meilleur d'abord. */
function couper<T>(liste: T[], comparer: (x: T, y: T) => number): T[][] {
  const groupes: T[][] = []
  for (const x of liste.toSorted(comparer)) {
    const dernier = groupes.at(-1)
    if (dernier && comparer(dernier[0]!, x) === 0) dernier.push(x)
    else groupes.push([x])
  }
  return groupes
}

/** On avance critère par critère. Le résultat direct ne regarde que les équipes encore à égalité. */
function departager(groupe: Ligne[], criteres: Critere[], matchs: Match[], r: Regles, tirage: (e: string[]) => string[] | null): Ligne[][] {
  if (groupe.length === 1) return [groupe]
  const [critere, ...suite] = criteres
  if (critere === undefined) {
    const ordre = tirage(groupe.map((l) => l.equipe))
    if (!ordre) return [groupe]
    const tries = groupe.toSorted((x, y) => ordre.indexOf(x.equipe) - ordre.indexOf(y.equipe))
    tries.slice(0, -1).forEach((l) => (l.grace = 'tirage'))
    return tries.map((l) => [l])
  }
  let sousGroupes: Ligne[][]
  if (critere === 'direct') {
    const ids = groupe.map((l) => l.equipe)
    const entreElles = matchs.filter((m) => ids.includes(m.equipeA ?? '') && ids.includes(m.equipeB ?? ''))
    const complet = entreElles.filter((m) => m.score).length === (ids.length * (ids.length - 1)) / 2
    const mini = new Map(ids.map((id) => [id, compter(id, entreElles, r)]))
    sousGroupes = complet
      ? couper(groupe, (x, y) => {
          const [a, b] = [mini.get(x.equipe)!, mini.get(y.equipe)!]
          return b.points - a.points || b.difference - a.difference || b.pour - a.pour
        })
      : [groupe]
  } else {
    sousGroupes = couper(groupe, (x, y) => (critere === 'difference' ? y.difference - x.difference : y.pour - x.pour))
  }
  sousGroupes.slice(0, -1).forEach((g) => (g.at(-1)!.grace = critere))
  return sousGroupes.flatMap((g) => {
    const graceAvant = g.at(-1)!.grace
    g.at(-1)!.grace = null
    const fins = departager(g, suite, matchs, r, tirage)
    fins.at(-1)!.at(-1)!.grace = graceAvant
    return fins
  })
}

/** Le tirage enregistré qui contient toutes ces équipes. S'il en reste 2 sur 3, leur ordre est gardé. */
export const tirageDe = (r: Pick<Tournoi, 'tirages'>, cle: string) => (equipes: string[]) =>
  r.tirages.find((t) => t.cle === cle && equipes.every((e) => t.ordre.includes(e)))?.ordre ?? null

export function classer(r: Regles, poule: string, equipes: Equipe[], tous: Match[], qualifies: number): Classement {
  const parties = new Set(equipes.filter((e) => e.abandon === 'poule').map((e) => e.id))
  const matchs = tous.filter((m) => m.tour === 'poule' && m.poule === poule && !m.annule && !parties.has(m.equipeA ?? '') && !parties.has(m.equipeB ?? ''))
  const fini = matchs.length > 0 && matchs.every((m) => m.score)
  const lignes = equipes.filter((e) => !parties.has(e.id)).map((e) => compter(e.id, matchs, r))
  const groupes = couper(lignes, (x, y) => y.points - x.points).flatMap((g) => departager(g, r.criteres, matchs, r, fini ? tirageDe(r, poule) : () => null))
  const aTirer: string[][] = []
  let rang = 1
  for (const g of groupes) {
    for (const l of g) {
      l.rang = rang
      l.exAequo = g.length > 1
    }
    if (fini && g.length > 1 && rang <= qualifies) aTirer.push(g.map((l) => l.equipe))
    rang += g.length
  }
  const partis = [...parties].map((id) => ({ ...compter(id, [], r), rang, abandon: true }))
  return { lignes: [...groupes.flat(), ...partis], fini, aTirer }
}

/** Entre deux poules, on compare des moyennes par match, sans arrondi. Pas de résultat direct. */
export function comparerPoules(x: Ligne, y: Ligne): number {
  const moyenne = (f: (l: Ligne) => number) => f(y) * x.joues - f(x) * y.joues
  return moyenne((l) => l.points) || moyenne((l) => l.difference) || moyenne((l) => l.pour)
}
