import { enHeure, enMinutes } from '../dates.ts'
import type { NumeroPause, ReglesSport, Sport, Tour, Tournoi } from '../types.ts'
import { tailleTableau, taillesPoules } from './format.ts'

export const REGLES: Record<Sport, ReglesSport> = {
  foot: { nom: 'Foot', unite: 'but', nul: true, forfait: 3 },
  basket: { nom: 'Basket', unite: 'point', nul: false, forfait: 10 },
  autre: { nom: '', unite: 'point', nul: false, forfait: 3 },
}

type Reglages = Pick<Tournoi, 'durees' | 'pauses' | 'regles' | 'format' | 'petiteFinale' | 'terrains'>

/** Faut-il un vainqueur ? Alors on garde du temps pour les tirs au but ou la prolongation. */
export const vainqueurObligatoire = (r: Pick<Tournoi, 'regles'>, tour: Tour) => tour !== 'poule' || !r.regles.nul

export function dureeMatch(r: Pick<Tournoi, 'durees' | 'regles'>, tour: Tour): number {
  const d = r.durees
  return d.nbMiTemps * d.miTemps + (d.nbMiTemps - 1) * d.repos + (vainqueurObligatoire(r, tour) ? d.departage : 0)
}

export const horaireDe = (r: Pick<Tournoi, 'pauses'>, p: NumeroPause) => (p === 1 ? r.pauses.premiere : r.pauses.deuxieme)
export const longueurPause = (r: Pick<Tournoi, 'pauses'>, p: NumeroPause) => enMinutes(horaireDe(r, p).fin) - enMinutes(horaireDe(r, p).debut)

export interface Capacite {
  duree: number
  /** Combien de matchs tiennent, sans tenir compte de la limite choisie. */
  maximum: number
  /** Combien on en programme. */
  prevus: number
  departs: string[]
  fin: string
  /** Moins de temps que prévu pour arriver au terrain. */
  toutJuste: boolean
}

export function capacite(r: Reglages, tour: Tour, p: NumeroPause = 1): Capacite {
  const { entreMatchs, arrivee, matchsParPause } = r.durees
  const duree = dureeMatch(r, tour)
  const longueur = longueurPause(r, p)
  const maximum = Math.max(0, Math.floor((longueur + entreMatchs) / (duree + entreMatchs)))
  const prevus = Math.min(maximum, matchsParPause)
  const reste = longueur - (prevus * duree + Math.max(0, prevus - 1) * entreMatchs)
  const debut = enMinutes(horaireDe(r, p).debut) + Math.min(arrivee, reste)
  const departs = Array.from({ length: prevus }, (_, i) => enHeure(debut + i * (duree + entreMatchs)))
  return { duree, maximum, prevus, departs, fin: enHeure(debut + prevus * duree + Math.max(0, prevus - 1) * entreMatchs), toutJuste: prevus > 0 && reste < arrivee }
}

/** Le nombre de matchs de chaque phase, dans l'ordre. La petite finale compte avec la finale. */
export function phases(r: Pick<Tournoi, 'format' | 'petiteFinale'>, equipes: number): { tour: Tour; matchs: number; joursMinimum: number }[] {
  if (equipes < 3) return []
  const liste: { tour: Tour; matchs: number; joursMinimum: number }[] = []
  let restantes = equipes
  if (r.format === 'poules') {
    const tailles = taillesPoules(equipes)
    // Une équipe joue une fois par jour : une poule de 4 demande 3 jours, une poule de 5 en demande 5.
    liste.push({ tour: 'poule', matchs: tailles.reduce((s, n) => s + (n * (n - 1)) / 2, 0), joursMinimum: Math.max(...tailles.map((n) => (n % 2 ? n : n - 1))) })
    restantes = tailles.length === 1 ? 2 : tailles.length === 4 ? 8 : 4
  }
  for (let taille = tailleTableau(restantes); taille >= 2; taille /= 2) {
    const tour: Tour = taille === 16 ? 'huitieme' : taille === 8 ? 'quart' : taille === 4 ? 'demie' : 'finale'
    const matchs = restantes - taille / 2
    const deuxDemies = liste.at(-1)?.tour === 'demie' && liste.at(-1)?.matchs === 2
    liste.push({ tour, matchs: tour === 'finale' && r.petiteFinale && deuxDemies ? 2 : matchs, joursMinimum: 1 })
    restantes = taille / 2
  }
  return liste
}

export interface Prevision {
  matchs: number
  /** Nul si un match est plus long que la pause. */
  midis: number | null
  conseilles: number | null
}

export function prevision(r: Reglages, equipes: number): Prevision {
  const liste = phases(r, equipes)
  const matchs = liste.reduce((s, p) => s + p.matchs, 0)
  const pauses: NumeroPause[] = r.pauses.etatDeuxieme === 'activee' ? [1, 2] : [1]
  let midis = 0
  for (const p of liste) {
    const parMidi = pauses.reduce((s, n) => s + capacite(r, p.tour, n).prevus, 0) * r.terrains.length
    if (parMidi === 0) return { matchs, midis: null, conseilles: null }
    midis += Math.max(p.joursMinimum, Math.ceil(p.matchs / parMidi))
  }
  return { matchs, midis, conseilles: midis + Math.ceil(midis / 4) }
}

/** La mi-temps la plus longue qui garde ce nombre de matchs par pause. */
export function miTempsMaximum(r: Reglages, tour: Tour, matchs: number): number {
  let meilleur = 0
  for (let m = 1; m <= 60; m += 1) if (capacite({ ...r, durees: { ...r.durees, miTemps: m } }, tour).maximum >= matchs) meilleur = m
  return meilleur
}

/** Pourquoi ces réglages sont impossibles, ou une chaîne vide. */
export function reglagesImpossibles(r: Reglages): string {
  const { premiere, deuxieme, etatDeuxieme } = r.pauses
  const d = r.durees
  if (Object.values(d).some((n) => !Number.isFinite(n) || n < 0) || d.nbMiTemps < 1 || d.miTemps < 1 || d.matchsParPause < 1) return 'Il manque une durée.'
  if (longueurPause(r, 1) <= 0) return 'La première pause doit finir après son début.'
  if (etatDeuxieme !== 'jamais') {
    if (longueurPause(r, 2) <= 0) return 'La deuxième pause doit finir après son début.'
    if (enMinutes(deuxieme.debut) < enMinutes(premiere.fin)) return 'Les deux pauses se chevauchent.'
  }
  const long = Math.max(dureeMatch(r, 'poule'), dureeMatch(r, 'finale'))
  const pause = etatDeuxieme === 'jamais' ? longueurPause(r, 1) : Math.min(longueurPause(r, 1), longueurPause(r, 2))
  if (long > pause) return `${long} minutes ne tiennent pas dans une pause de ${pause}. Mi-temps la plus longue possible : ${miTempsMaximum(r, 'finale', 1)} minutes.`
  return ''
}
