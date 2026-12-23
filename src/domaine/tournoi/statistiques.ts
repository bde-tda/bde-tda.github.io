import type { Buteur, Equipe, Joueur, Match, Tournoi } from '../types.ts'

export interface LigneButeur { joueur: string; equipe: string; total: number; matchsEquipe: number; rang: number }
export interface LigneEquipe { equipe: string; total: number; matchs: number; rang: number }

export interface Statistiques {
  buteurs: LigneButeur[]
  attaque: LigneEquipe[]
  defense: LigneEquipe[]
  /** Pas encore 2 matchs vraiment joués. */
  aAttendre: string[]
  attribues: number
  total: number
}

const MINIMUM = 2

function avecRangs<T extends object>(liste: T[], comparer: (x: T, y: T) => number): (T & { rang: number })[] {
  let rang = 0
  return liste.toSorted(comparer).map((l, i, tries) => {
    if (i === 0 || comparer(tries[i - 1]!, l) !== 0) rang = i + 1
    return { ...l, rang }
  })
}

/** Forfaits et tirs au but ne comptent pas. Attaque et défense : en moyenne par match. */
export function statistiques(equipes: Equipe[], joueurs: Joueur[], tous: Match[]): Statistiques {
  const matchs = tous.filter((m) => m.score && !m.forfait && !m.annule)
  const lignes = equipes.map((e) => {
    const joues = matchs.filter((m) => m.equipeA === e.id || m.equipeB === e.id)
    const pour = joues.reduce((s, m) => s + (m.equipeA === e.id ? m.score!.a : m.score!.b), 0)
    const contre = joues.reduce((s, m) => s + (m.equipeA === e.id ? m.score!.b : m.score!.a), 0)
    return { equipe: e.id, matchs: joues.length, pour, contre }
  })
  const assez = lignes.filter((l) => l.matchs >= MINIMUM)
  const parEquipe = (cle: 'pour' | 'contre', sens: 1 | -1) =>
    avecRangs(
      assez.map((l) => ({ equipe: l.equipe, total: l[cle], matchs: l.matchs })),
      (x, y) => sens * (y.total * x.matchs - x.total * y.matchs) || y.matchs - x.matchs,
    )
  const totaux = new Map<string, number>()
  for (const b of matchs.flatMap((m) => m.buteurs)) if (b.joueur) totaux.set(b.joueur, (totaux.get(b.joueur) ?? 0) + b.n)
  const buteurs = joueurs.flatMap((j) => {
    const total = totaux.get(j.id)
    return total ? [{ joueur: j.id, equipe: j.equipeId, total, matchsEquipe: lignes.find((l) => l.equipe === j.equipeId)?.matchs ?? 0 }] : []
  })
  return {
    buteurs: avecRangs(buteurs, (x, y) => y.total - x.total || x.matchsEquipe - y.matchsEquipe),
    attaque: parEquipe('pour', 1),
    defense: parEquipe('contre', -1),
    aAttendre: lignes.filter((l) => l.matchs < MINIMUM).map((l) => l.equipe),
    attribues: matchs.flatMap((m) => m.buteurs).reduce((s, b) => s + b.n, 0),
    total: matchs.reduce((s, m) => s + m.score!.a + m.score!.b, 0),
  }
}

export interface SaisieScore {
  score: { a: number; b: number }
  tirsAuBut: { a: number; b: number } | null
  forfait: Match['forfait']
  buteurs: Buteur[]
}

/** Pourquoi ce score est refusé, ou une chaîne vide. */
export function scoreRefuse(t: Tournoi, m: Pick<Match, 'tour'>, s: SaisieScore): string {
  if (s.forfait) return ''
  const entier = (n: number) => Number.isInteger(n) && n >= 0 && n <= 200
  if (!entier(s.score.a) || !entier(s.score.b)) return 'Il manque un score.'
  for (const c of ['a', 'b'] as const) {
    if (s.buteurs.filter((b) => b.cote === c).reduce((x, b) => x + b.n, 0) > s.score[c]) return `Il y a plus de ${t.regles.unite}s attribués que de ${t.regles.unite}s marqués. Retires-en un.`
  }
  if (s.score.a !== s.score.b) return ''
  if (m.tour === 'poule') return t.regles.nul ? '' : 'Il faut un vainqueur : jouez la prolongation, puis note le score final.'
  if (t.regles.nul) {
    const tirs = s.tirsAuBut
    return tirs && entier(tirs.a) && entier(tirs.b) && tirs.a !== tirs.b ? '' : 'Il faut un vainqueur aux tirs au but.'
  }
  return 'Il faut un vainqueur : jouez la prolongation, puis note le score final.'
}
