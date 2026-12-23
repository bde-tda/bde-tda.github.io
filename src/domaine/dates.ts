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

// Le calendrier demande des milliers de fois le nom des mêmes jours : on le garde en mémoire.
const connus = new Map<Jour, string>()
export function nomDuJour(j: Jour): string {
  let nom = connus.get(j)
  if (nom === undefined) connus.set(j, (nom = JOURS[enDate(j).getUTCDay()]!))
  return nom
}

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
  return minutes === '00' ? `${Number(heures)} h` : `${Number(heures)} h ${minutes}`
}

/** « ce midi », « demain midi », « jeudi 11 février » */
export function quand(j: Jour, aujourdhui: Jour): string {
  if (j === aujourdhui) return 'ce midi'
  if (j === ajouterJours(aujourdhui, 1)) return 'demain midi'
  return jourLong(j)
}

export const enMinutes = (h: Heure): number => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5))

export const enHeure = (m: number): Heure => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/** « mar. 9 févr. » pour les petites places. */
export function jourCourt(j: Jour): string {
  const [nom = '', n = '', mois = ''] = jourLong(j).split(' ')
  const court = mois.length <= 4 ? mois : mois === 'juillet' ? 'juil.' : `${mois.slice(0, mois === 'février' ? 4 : 3)}.`
  return `${nom.slice(0, 3)}. ${n} ${court}`
}

/** « 9/2 » */
export const jourChiffres = (j: Jour) => `${Number(j.slice(8))}/${Number(j.slice(5, 7))}`

// Zone B, année 2026-2027. Premier jour sans cours, puis jour de reprise.
const VACANCES: [Jour, Jour][] = [
  ['2026-10-17', '2026-11-02'],
  ['2026-12-19', '2027-01-04'],
  ['2027-02-20', '2027-03-08'],
  ['2027-04-17', '2027-05-03'],
  ['2027-05-06', '2027-05-10'],
  ['2027-07-03', '2027-09-01'],
]
const FERIES: Jour[] = ['2026-11-11', '2027-03-29', '2027-05-17']

/** Peut-on jouer ce midi-là ? Ni mercredi, ni week-end, ni vacances, ni jour férié. */
export function midiPossible(j: Jour): boolean {
  return nomDuJour(j) !== 'mercredi' && jourDeCours(j)
}

/** Du lundi au vendredi, hors vacances et jours fériés. */
export const jourDeCours = (j: Jour): boolean => !['samedi', 'dimanche'].includes(nomDuJour(j)) && !FERIES.includes(j) && !VACANCES.some(([debut, reprise]) => j >= debut && j < reprise)

/** Les prochains midis possibles à partir d'un jour, sur les jours de la semaine choisis. */
export function prochainsMidis(depuis: Jour, combien: number, semaine: string[]): Jour[] {
  const midis: Jour[] = []
  for (let i = 0, j = depuis; i < 400 && midis.length < combien; i += 1, j = ajouterJours(j, 1)) if (midiPossible(j) && semaine.includes(nomDuJour(j))) midis.push(j)
  return midis
}
