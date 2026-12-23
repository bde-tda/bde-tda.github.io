import { simplifier } from '../tournoi/inscription.ts'
import type { Centimes, Jour } from '../types.ts'

/* Lire ce qu'écrit la comptable : noms, classes, montants et dates, sans se laisser piéger par la façon d'écrire. */

const CIVILITES = ['m', 'mr', 'mme', 'mlle', 'monsieur', 'madame', 'famille']

export interface NomLu { mots: string[]; colle: string; civilite: boolean }

export function lireNom(s: string): NomLu {
  const tous = simplifier(s).split(' ').filter(Boolean)
  const mots = tous.filter((m) => !CIVILITES.includes(m))
  return { mots, colle: mots.join(''), civilite: mots.length < tous.length }
}

const colle = (s: string) => simplifier(s).replace(/ /g, '')
const tries = (mots: string[]) => mots.toSorted().join(' ')

interface Eleve { prenom: string; nom: string; classe: string }

export const cleEleve = (e: Eleve) => `${colle(e.nom)}/${colle(e.prenom)}/${cleClasse(e.classe)}`
export const clePersonne = (nom: string, classe: string) => `${tries(lireNom(nom).mots)}|${cleClasse(classe)}`

/** Les mêmes mots dans n'importe quel ordre, ou le même nom une fois collé : « VAN DEN BERGHE » et « Vandenberghe ». */
export function memeNom(l: NomLu, e: Eleve): boolean {
  if (l.colle === '') return false
  const [nom, prenom] = [colle(e.nom), colle(e.prenom)]
  return tries(l.mots) === tries(simplifier(`${e.nom} ${e.prenom}`).split(' ')) || l.colle === nom + prenom || l.colle === prenom + nom
}

function distance(a: string, b: string): number {
  let avant = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i += 1) {
    const ligne = [i]
    for (let j = 1; j <= b.length; j += 1) ligne[j] = Math.min(ligne[j - 1]! + 1, avant[j]! + 1, avant[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    avant = ligne
  }
  return avant[b.length]!
}

/** Peut-être la même personne. À n'utiliser que si la classe ne dit pas le contraire : le BDE décide. */
export function nomProche(l: NomLu, e: Eleve, memeClasse: boolean, memeMontant: boolean): boolean {
  const mots = simplifier(`${e.nom} ${e.prenom}`).split(' ')
  const communs = mots.filter((m) => l.mots.includes(m)).length
  // Un deuxième prénom, ou un nom double écrit à moitié.
  if (communs >= 2 && (communs === mots.length || communs === l.mots.length)) return true
  // Une ou deux lettres de différence.
  const [a, b] = [l.mots.toSorted().join(''), mots.toSorted().join('')]
  const permis = Math.min(2, Math.floor(Math.min(a.length, b.length) / 5))
  if (Math.abs(a.length - b.length) <= permis && distance(a, b) <= permis) return true
  // Le nom du parent : même nom de famille, et la ligne ne dit pas de quel enfant il s'agit.
  const famille = simplifier(e.nom).split(' ')
  if ((l.civilite || !memeClasse) && famille.every((m) => l.mots.includes(m))) return true
  // Un nom d'usage : même prénom, même classe, même montant.
  return memeClasse && memeMontant && simplifier(e.prenom).split(' ').every((m) => l.mots.includes(m))
}

/** « TG3 », « Terminale 3 », « T°3 » : même clé. Vide si la liste ne donne pas de classe. */
export function cleClasse(s: string): string {
  const t = colle(s)
  const m = /^(terminale|term|tle|t|premiere|1ere|1re|1er|1|seconde|2nde|2de|2nd|2)(.+)$/.exec(t)
  if (!m) return t
  const niveau = m[1]!.startsWith('t') ? 't' : /^[1p]/.test(m[1]!) ? '1' : '2'
  return niveau + m[2]!.replace(/^(generale|gt|g)(?=.)/, '')
}

/** « 35 », « 35,00 € », « 1 035.00 EUR » → des centimes. `null` si on n'est pas sûr. */
export function lireMontant(s: string): Centimes | null {
  let t = s.replace(/[\s\u00a0\u202f]/g, '').replace(/(€|eur(os?)?)$/i, '').replace('−', '-')
  // « 1.035,00 » : le dernier signe est la virgule, les autres rangent les milliers.
  if (t.includes(',') && t.includes('.')) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replaceAll('.', '') : t.replaceAll(',', '')
  const m = /^([+-]?)(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(t)
  if (!m) return null
  const centimes = Number(m[2]) * 100 + Number((m[3] ?? '').padEnd(2, '0'))
  return m[1] === '-' ? -centimes : centimes
}

const MOIS = ['jan', 'fev', 'mar', 'avr', 'mai', 'juin', 'juil', 'aou', 'sep', 'oct', 'nov', 'dec']

/** « 28/01/2027 », « 28 janv. 2027 », « 2027-01-28 » ou le numéro de jour d'Excel. */
export function lireDate(s: string): Jour | null {
  const t = s.trim()
  const deux = (n: number) => String(n).padStart(2, '0')
  const jour = (a: number, m: number, j: number): Jour | null => {
    const annee = a < 100 ? a + 2000 : a
    const d = new Date(Date.UTC(annee, m - 1, j, 12))
    return annee > 2000 && annee < 2100 && d.getUTCMonth() === m - 1 && d.getUTCDate() === j ? `${annee}-${deux(m)}-${deux(j)}` : null
  }
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t)
  if (m) return jour(Number(m[1]), Number(m[2]), Number(m[3]))
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/.exec(t)
  if (m) return jour(Number(m[3]), Number(m[2]), Number(m[1]))
  m = /^(\d{1,2})(?: er)? ([a-z]+) (\d{4})/.exec(simplifier(t))
  if (m) return jour(Number(m[3]), MOIS.findIndex((x) => m![2]!.startsWith(x)) + 1, Number(m[1]))
  if (/^\d{5}(\.\d+)?$/.test(t)) return new Date(Date.UTC(1899, 11, 30 + Math.floor(Number(t)), 12)).toISOString().slice(0, 10)
  return null
}
