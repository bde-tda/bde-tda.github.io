import type { Heure, Jour } from './types.ts'

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

// Tout est calculé en UTC à midi : ni le fuseau du téléphone ni le changement d'heure ne décalent un jour.
const enDate = (j: Jour) => new Date(`${j}T12:00:00Z`)

export function ajouterJours(j: Jour, n: number): Jour {
  const d = enDate(j)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const nomDuJour = (j: Jour) => JOURS[enDate(j).getUTCDay()]!

const numero = (n: number) => (n === 1 ? '1er' : String(n))

/** « jeudi 4 février » */
export function jourLong(j: Jour): string {
  const d = enDate(j)
  return `${nomDuJour(j)} ${numero(d.getUTCDate())} ${MOIS[d.getUTCMonth()]}`
}

/** « jeudi 4 février 2027 » */
export const jourComplet = (j: Jour) => `${jourLong(j)} ${j.slice(0, 4)}`

/** « 4 février » */
export const jourSansNom = (j: Jour) => jourLong(j).split(' ').slice(1).join(' ')

/** « 11 h 55 », « 7 h » */
export function heureLisible(h: Heure): string {
  const [heures, minutes] = h.split(':')
  return minutes === '00' ? `${Number(heures)} h` : `${Number(heures)} h ${minutes}`
}

/** « ce midi », « demain midi », « jeudi 11 février » */
export function quand(j: Jour, aujourdhui: Jour): string {
  if (j === aujourdhui) return 'ce midi'
  if (j === ajouterJours(aujourdhui, 1)) return 'demain midi'
  return jourLong(j)
}
