import type { Centimes, Jour, Match, Reglages, Tournoi, Vente } from './types.ts'

export type EtatTournoi = 'inscriptions' | 'complet' | 'bientot' | 'en-cours' | 'termine'

/** L'état se calcule avec la date du jour. Il n'est jamais enregistré. */
export function etatTournoi(t: Tournoi, placesPrises: number, aujourdhui: Jour): EtatTournoi {
  if (t.termine) return 'termine'
  if (aujourdhui <= t.cloture) return placesPrises >= t.placesMax ? 'complet' : 'inscriptions'
  const premier = t.jours[0]
  return premier !== undefined && aujourdhui >= premier ? 'en-cours' : 'bientot'
}

export type EtatVente = 'brouillon' | 'programmee' | 'ouverte' | 'finie'

export function etatVente(v: Vente, aujourdhui: Jour): EtatVente {
  if (!v.active) return 'brouillon'
  if (aujourdhui < v.debut) return 'programmee'
  return aujourdhui <= v.finVente ? 'ouverte' : 'finie'
}

/** Ce qu'un élève peut voir. Un événement fini disparaît. Les pulls restent affichés, réservations fermées. */
export function venteVisible(v: Vente, r: Reglages, aujourdhui: Jour): boolean {
  const etat = etatVente(v, aujourdhui)
  if (v.genre === 'pulls') return r.parties.pulls && (etat === 'ouverte' || etat === 'finie')
  return etat === 'ouverte'
}

export type EtatMatch = 'a-venir' | 'aujourdhui' | 'score-attendu' | 'joue' | 'sans-date' | 'annule'

export function etatMatch(m: Match, aujourdhui: Jour): EtatMatch {
  if (m.annule) return 'annule'
  if (m.score) return 'joue'
  if (!m.jour) return 'sans-date'
  if (m.jour === aujourdhui) return 'aujourdhui'
  return m.jour < aujourdhui ? 'score-attendu' : 'a-venir'
}

/** Qui a gagné : 'a', 'b', ou null pour un nul ou un match pas joué. */
export function vainqueur(m: Match): 'a' | 'b' | null {
  if (!m.score || m.forfait === 'double') return null
  if (m.score.a !== m.score.b) return m.score.a > m.score.b ? 'a' : 'b'
  if (m.tirsAuBut && m.tirsAuBut.a !== m.tirsAuBut.b) return m.tirsAuBut.a > m.tirsAuBut.b ? 'a' : 'b'
  return null
}

/** « 1 commande », « 3 commandes ». */
export const pluriel = (n: number, un: string, des = `${un}s`): string => `${n} ${n > 1 ? des : un}`

/** 3500 → « 35 € », 350 → « 3,50 € ». Prix vide → « Prix bientôt disponible ». */
export function prixLisible(c: Centimes | null): string {
  if (c === null) return 'Prix bientôt disponible'
  const euros = c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2).replace('.', ',')
  return `${euros}\u00a0€` // espace insécable : le prix ne se coupe pas en fin de ligne
}
