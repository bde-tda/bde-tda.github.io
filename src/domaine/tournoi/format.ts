import { nomDuJour } from '../dates.ts'
import type { Cote, JourDeSemaine, Libre, Libres, Match, Source, Tour, Tournoi } from '../types.ts'
import { hasard, melanger } from './hasard.ts'

export const LETTRES = ['A', 'B', 'C', 'D']
export const ORDRE_TOURS: Record<Tour, number> = { poule: 0, huitieme: 1, quart: 2, demie: 3, 'petite-finale': 4, finale: 4 }

/** 8 équipes : [4, 4]. 10 équipes : [4, 3, 3]. */
export function taillesPoules(equipes: number): number[] {
  const nb = equipes <= 5 ? 1 : equipes <= 8 ? 2 : equipes <= 11 ? 3 : 4
  return Array.from({ length: nb }, (_, i) => Math.floor(equipes / nb) + (i < equipes % nb ? 1 : 0))
}

/** 5 à 8 équipes jouent dans un tableau de 8. */
export const tailleTableau = (equipes: number) => 2 ** Math.ceil(Math.log2(Math.max(2, equipes)))

const TOUT_LIBRE: Libres = { lundi: 3, mardi: 3, jeudi: 3, vendredi: 3 }

/** Les pauses où deux équipes sont libres ensemble, un jour donné. */
export function libresEnsemble(libres: Record<string, Libres>, a: string, b: string, jour: string): Libre {
  const j = nomDuJour(jour) as JourDeSemaine
  return (((libres[a] ?? TOUT_LIBRE)[j] ?? 0) & ((libres[b] ?? TOUT_LIBRE)[j] ?? 0)) as Libre
}

/** 0 : elles peuvent jouer à la première pause. 1 : seulement à la deuxième. 100 : jamais. */
export function difficulte(t: Pick<Tournoi, 'jours' | 'pauses'>, libres: Record<string, Libres>, a: string, b: string): number {
  let ensemble = 0
  for (const j of t.jours) ensemble |= libresEnsemble(libres, a, b, j)
  if (ensemble & 1) return 0
  return ensemble & 2 && t.pauses.etatDeuxieme !== 'jamais' ? 1 : 100
}

/** Répartition classique d'un tableau : les têtes 1 et 2 ne se croisent qu'en finale. */
function ordreTableau(taille: number): number[] {
  let ordre = [1]
  while (ordre.length < taille) ordre = ordre.flatMap((n) => [n, ordre.length * 2 + 1 - n])
  return ordre
}

const parPaires = <T,>(liste: T[]): [T, T][] => liste.flatMap((x, i) => liste.slice(i + 1).map((y): [T, T] => [x, y]))

/** Un tirage au hasard, choisi parmi ceux qui créent le moins de matchs impossibles. */
function meilleurTirage<R>(graine: number, tirer: (h: () => number) => R, cout: (tirage: R) => number): R {
  const h = hasard(graine)
  let meilleur = tirer(h)
  let prix = cout(meilleur)
  for (let i = 0; i < 300 && prix > 0; i += 1) {
    const essai = tirer(h)
    const c = cout(essai)
    if (c < prix) [meilleur, prix] = [essai, c]
  }
  return meilleur
}

export const matchVide = (t: Tournoi, numero: number, tour: Tour, position: number): Match => ({
  id: `${t.id}-${numero}`, tournoiId: t.id, numero, tour, position, poule: null,
  jour: null, pause: 1, rang: 1, debut: '', terrain: t.terrains[0] ?? '',
  equipeA: null, equipeB: null, sourceA: null, sourceB: null,
  score: null, tirsAuBut: null, forfait: null, buteurs: [],
  verrouille: false, reporte: false, annule: false, decisionBde: false, changeLe: null,
})

type Entree = string | Source

export interface Structure {
  poules: Record<string, string>
  matchs: Match[]
}

/** Tire au sort, puis crée tous les matchs du tournoi, sans date. */
export function construire(t: Tournoi, equipes: string[], libres: Record<string, Libres>, graine: number): Structure {
  const matchs: Match[] = []
  const poules: Record<string, string> = {}
  const cout = (a: string, b: string) => difficulte(t, libres, a, b)
  const ajouter = (tour: Tour, position: number, a: Entree, b: Entree): Match => {
    const m = matchVide(t, matchs.length + 1, tour, position)
    if (typeof a === 'string') m.equipeA = a
    else m.sourceA = a
    if (typeof b === 'string') m.equipeB = b
    else m.sourceB = b
    matchs.push(m)
    return m
  }

  let entrees: (Entree | null)[]
  if (t.format === 'poules') {
    const tailles = taillesPoules(equipes.length)
    const groupes = meilleurTirage(
      graine,
      (h) => {
        const ordre = melanger(equipes, h)
        return tailles.map((n) => ordre.splice(0, n))
      },
      (g) => g.reduce((s, poule) => s + parPaires(poule).reduce((x, [a, b]) => x + cout(a, b), 0), 0),
    )
    groupes.forEach((groupe, i) => {
      for (const e of groupe) poules[e] = LETTRES[i]!
      for (const [a, b] of parPaires(groupe)) ajouter('poule', 0, a, b).poule = LETTRES[i]!
    })
    const de = (poule: string, rang: number): Source => ({ de: 'poule', poule, rang })
    const tete = (n: 1 | 2 | 3 | 4): Source => ({ de: 'tete', tete: n })
    entrees =
      tailles.length === 1 ? [de('A', 1), de('A', 2)]
      : tailles.length === 2 ? [de('A', 1), de('B', 2), de('B', 1), de('A', 2)]
      : tailles.length === 3 ? [tete(1), tete(4), tete(2), tete(3)]
      : [de('A', 1), de('B', 2), de('C', 1), de('D', 2), de('B', 1), de('A', 2), de('D', 1), de('C', 2)]
  } else {
    const taille = tailleTableau(equipes.length)
    const ordre = ordreTableau(taille)
    entrees = meilleurTirage(
      graine,
      (h) => {
        const tires = melanger(equipes, h)
        return ordre.map((n) => tires[n - 1] ?? null)
      },
      (places) => places.reduce((s, a, i) => (i % 2 === 0 && a && places[i + 1] ? s + cout(a, places[i + 1]!) : s), 0),
    )
  }

  while (entrees.length > 1) {
    const n = entrees.length
    const tour: Tour = n === 16 ? 'huitieme' : n === 8 ? 'quart' : n === 4 ? 'demie' : 'finale'
    const demies = matchs.filter((m) => m.tour === 'demie')
    if (tour === 'finale' && t.petiteFinale && demies.length === 2)
      ajouter('petite-finale', 0, { de: 'match', match: demies[0]!.id, issue: 'perdant' }, { de: 'match', match: demies[1]!.id, issue: 'perdant' })
    const suite: (Entree | null)[] = []
    for (let i = 0; i < n; i += 2) {
      const [a, b] = [entrees[i] ?? null, entrees[i + 1] ?? null]
      // Une équipe exemptée est écrite directement au tour suivant : aucun faux match.
      suite.push(a && b ? { de: 'match', match: ajouter(tour, i / 2, a, b).id, issue: 'vainqueur' } : (a ?? b))
    }
    entrees = suite
  }
  return { poules, matchs }
}

export const autreCote = (c: Cote): Cote => (c === 'a' ? 'b' : 'a')
