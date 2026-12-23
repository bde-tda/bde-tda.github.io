import { vainqueur } from '../etats.ts'
import type { Cote, Equipe, Match, Source, Tour, Tournoi } from '../types.ts'
import { classer, comparerPoules, tirageDe, type Classement, type Ligne } from './classement.ts'
import { ORDRE_TOURS } from './format.ts'

/** Une équipe, personne (double forfait, abandon), ou pas encore connue. */
export type Occupant = { equipe: string } | { personne: true } | { attend: Source }

export interface PlaceDansArbre {
  a: Occupant
  b: Occupant
  vainqueur: Occupant
  perdant: Occupant
  /** L'adversaire n'existe plus : ce match ne se jouera pas. */
  sansJouer: boolean
}

export interface Arbre {
  places: Map<string, PlaceDansArbre>
  classements: Map<string, Classement>
  aTirer: { cle: string; equipes: string[] }[]
  /** Qui devrait être à cette place, d'après les scores actuels. */
  depuis: (s: Source) => Occupant
}

const PERSONNE: Occupant = { personne: true }
export const equipeDe = (o: Occupant): string | null => ('equipe' in o ? o.equipe : null)
export const lettresPoules = (equipes: Equipe[]) => [...new Set(equipes.map((e) => e.poule))].filter((p) => p !== null).toSorted()

/** Tout l'arbre se recalcule à partir des scores. Rien n'est enregistré : corriger un score corrige la suite. */
export function lireArbre(t: Tournoi, equipes: Equipe[], matchs: Match[]): Arbre {
  const lettres = lettresPoules(equipes)
  const classements = new Map(lettres.map((p) => [p, classer(t, p, equipes.filter((e) => e.poule === p), matchs, 2)]))
  const aTirer = lettres.flatMap((p) => classements.get(p)!.aTirer.map((e) => ({ cle: p, equipes: e })))
  const tetes = lettres.length === 3 ? lireTetes(t, lettres, classements, aTirer) : null
  const abandons = new Set(equipes.filter((e) => e.abandon).map((e) => e.id))
  const places = new Map<string, PlaceDansArbre>()

  const depuis = (s: Source): Occupant => {
    if (s.de === 'match') return places.get(s.match)?.[s.issue] ?? { attend: s }
    if (s.de === 'tete') return tetes ? { equipe: tetes[s.tete - 1]! } : { attend: s }
    const c = classements.get(s.poule)
    if (!c?.fini) return { attend: s }
    const ligne = c.lignes.filter((l) => !l.abandon)[s.rang - 1]
    if (!ligne) return PERSONNE
    return ligne.exAequo ? { attend: s } : { equipe: ligne.equipe }
  }
  const occupant = (m: Match, c: Cote): Occupant => {
    const fixe = c === 'a' ? m.equipeA : m.equipeB
    const source = c === 'a' ? m.sourceA : m.sourceB
    const o: Occupant = fixe ? { equipe: fixe } : source ? depuis(source) : PERSONNE
    return m.tour !== 'poule' && !m.score && 'equipe' in o && abandons.has(o.equipe) ? PERSONNE : o
  }

  for (const m of matchs.toSorted((x, y) => ORDRE_TOURS[x.tour] - ORDRE_TOURS[y.tour])) {
    const [a, b] = [occupant(m, 'a'), occupant(m, 'b')]
    const attend = (issue: 'vainqueur' | 'perdant'): Occupant => ({ attend: { de: 'match', match: m.id, issue } })
    let [gagnant, battu] = [attend('vainqueur'), attend('perdant')]
    const sansJouer = !m.score && ('personne' in a || 'personne' in b)
    if (m.forfait === 'double') [gagnant, battu] = [PERSONNE, PERSONNE]
    else if (m.score) {
      const v = vainqueur(m)
      if (v) [gagnant, battu] = v === 'a' ? [a, b] : [b, a]
    } else if ('personne' in a) [gagnant, battu] = [b, PERSONNE]
    else if ('personne' in b) [gagnant, battu] = [a, PERSONNE]
    places.set(m.id, { a, b, vainqueur: gagnant, perdant: battu, sansJouer })
  }
  return { places, classements, aTirer, depuis }
}

/** 3 poules : le meilleur premier joue le meilleur deuxième, sauf s'ils viennent de la même poule. */
function lireTetes(t: Tournoi, lettres: string[], classements: Map<string, Classement>, aTirer: Arbre['aTirer']): string[] | null {
  const rang = (n: number) => lettres.map((p) => ({ poule: p, ligne: classements.get(p)!.lignes.filter((l) => !l.abandon)[n - 1] }))
  if (!lettres.every((p) => classements.get(p)!.fini)) return null
  const [premiers, deuxiemes] = [rang(1), rang(2)]
  if ([...premiers, ...deuxiemes].some((x) => !x.ligne || x.ligne.exAequo)) return null
  const trier = (liste: { poule: string; ligne?: Ligne | undefined }[], cle: string) => {
    const tries = liste.toSorted((x, y) => comparerPoules(x.ligne!, y.ligne!))
    const egaux = tries.filter((x) => comparerPoules(x.ligne!, tries[0]!.ligne!) === 0).map((x) => x.ligne!.equipe)
    if (egaux.length === 1) return tries
    const ordre = tirageDe(t, cle)(egaux)
    if (!ordre) {
      aTirer.push({ cle, equipes: egaux })
      return null
    }
    const tires = tries.slice(0, egaux.length).toSorted((x, y) => ordre.indexOf(x.ligne!.equipe) - ordre.indexOf(y.ligne!.equipe))
    return [...tires, ...tries.slice(egaux.length)]
  }
  const p = trier(premiers, 'premiers')
  const d = trier(deuxiemes, 'deuxiemes')
  if (!p || !d) return null
  const [p1, p2, p3] = p.map((x) => x.ligne!.equipe) as [string, string, string]
  const d1 = d[0]!.ligne!.equipe
  return p[0]!.poule === d[0]!.poule ? [p1, p2, d1, p3] : [p1, p2, p3, d1]
}

export const NOMS_TOURS: Record<Tour, string> = {
  poule: 'Poule', huitieme: 'Huitième de finale', quart: 'Quart de finale', demie: 'Demi-finale', 'petite-finale': 'Petite finale', finale: 'Finale',
}

/** « Demi-finale 1 », « Poule A ». */
export function nomDuMatch(m: Pick<Match, 'tour' | 'poule' | 'position'>): string {
  if (m.tour === 'poule') return `Poule ${m.poule}`
  return m.tour === 'finale' || m.tour === 'petite-finale' ? NOMS_TOURS[m.tour] : `${NOMS_TOURS[m.tour]} ${m.position + 1}`
}

export function nomDeSource(s: Source, matchs: Match[]): string {
  if (s.de === 'poule') return `${s.rang === 1 ? '1er' : '2e'} poule ${s.poule}`
  if (s.de === 'tete') return ['Meilleur 1er de poule', '2e meilleur 1er', '3e meilleur 1er', 'Meilleur 2e de poule'][s.tete - 1]!
  const m = matchs.find((x) => x.id === s.match)
  const court = m ? `${m.tour === 'demie' ? 'demie' : m.tour === 'quart' ? 'quart' : 'huitième'} ${m.position + 1}` : ''
  return `${s.issue === 'vainqueur' ? 'Vainqueur' : 'Perdant'} ${court}`
}

/** Les équipes qui peuvent encore arriver à une place. */
export function equipesPossibles(o: Occupant, arbre: Arbre, equipes: Equipe[]): string[] {
  if ('equipe' in o) return [o.equipe]
  if ('personne' in o) return []
  const s = o.attend
  if (s.de === 'poule') return equipes.filter((e) => e.poule === s.poule && !e.abandon).map((e) => e.id)
  if (s.de === 'tete') return equipes.filter((e) => !e.abandon).map((e) => e.id)
  const p = arbre.places.get(s.match)
  return p ? [...equipesPossibles(p.a, arbre, equipes), ...equipesPossibles(p.b, arbre, equipes)] : []
}

/** « Demi-finale 1 » dans une phrase : « demi-finale 1 ». « Poule A » garde son A. */
export const enPhrase = (titre: string) => titre.charAt(0).toLowerCase() + titre.slice(1)
