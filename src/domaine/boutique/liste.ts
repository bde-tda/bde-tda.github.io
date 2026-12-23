import { simplifier } from '../tournoi/inscription.ts'
import type { Centimes, Jour, LigneListe } from '../types.ts'
import { cleClasse, clePersonne, lireDate, lireMontant } from './noms.ts'

/* Du fichier ou du texte collé jusqu'aux lignes de paiement. Tout se passe dans le navigateur : le fichier n'est jamais gardé. */

/** Les vieux fichiers d'Excel ne sont pas en UTF-8 : sans ça, les accents sont cassés. */
export function decoder(octets: Uint8Array): string {
  if (octets[0] === 0xff && octets[1] === 0xfe) return new TextDecoder('utf-16le').decode(octets)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(octets)
  } catch {
    return new TextDecoder('windows-1252').decode(octets)
  }
}

function couper(texte: string, sep: string): string[][] {
  const lignes: string[][] = []
  let ligne: string[] = []
  let cellule = ''
  let guillemets = false
  const finir = () => { ligne.push(cellule.trim()); cellule = '' }
  for (let i = 0; i < texte.length; i += 1) {
    const c = texte[i]!
    if (guillemets) {
      if (c !== '"') cellule += c
      else if (texte[i + 1] === '"') { cellule += '"'; i += 1 } else guillemets = false
    } else if (c === '"' && cellule.trim() === '') { guillemets = true; cellule = '' }
    else if (c === sep) finir()
    else if (c === '\n') { finir(); lignes.push(ligne); ligne = [] }
    else cellule += c
  }
  finir()
  lignes.push(ligne)
  return lignes
}

/** Une ligne sans colonnes (PDF, mail) : on repère la date, la classe et le montant. Le reste est le nom. */
function trierLigne(ligne: string, classes: Set<string>): string[] {
  let reste = ` ${ligne} `
  let date = ''
  reste = reste.replace(/\s(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2})(?=\s)/, (_, d: string) => { date = d; return ' ' })
  let classe = ''
  const mots = reste.trim().split(/\s+/)
  recherche: for (const n of [2, 1]) for (let i = mots.length - n; i >= 0; i -= 1) {
    const essai = mots.slice(i, i + n).join(' ')
    if (classes.has(cleClasse(essai))) { classe = essai; mots.splice(i, n); break recherche }
  }
  reste = mots.join(' ')
  const montants = [...reste.matchAll(/(?<=^|\s)[+-]?\d{1,3}(?:\s?\d{3})*(?:[.,]\d{1,2})?\s?(?:€|eur(?:os?)?)?(?=\s|$)/gi)]
  const montant = montants.at(-1)
  if (montant) reste = reste.slice(0, montant.index) + reste.slice(montant.index + montant[0].length)
  return [reste.replace(/[;|,]/g, ' ').replace(/\s+/g, ' ').trim(), classe, date, montant?.[0].trim() ?? '']
}

export function lireTexte(texte: string, classes: string[]): string[][] {
  const propre = texte.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n')
  const lignes = propre.split('\n').filter((l) => l.trim() !== '')
  const part = (sep: string, min: number) => lignes.filter((l) => l.split(sep).length > min).length / Math.max(1, lignes.length)
  const sep = part('\t', 1) >= 0.5 ? '\t' : part(';', 1) >= 0.5 ? ';' : part(',', 2) >= 0.5 ? ',' : null
  const tableau = sep ? couper(propre, sep) : lignes.map((l) => trierLigne(l, new Set(classes.map(cleClasse))))
  return tableau.filter((l) => l.some((c) => c !== ''))
}

export type Role = 'complet' | 'nom' | 'prenom' | 'classe' | 'montant' | 'date' | 'rien'
export const NOMS_ROLES: Record<Role, string> = { complet: 'Nom et prénom', nom: 'Nom', prenom: 'Prénom', classe: 'Classe', montant: 'Montant payé', date: 'Date', rien: 'Ne pas utiliser' }

function roleDuTitre(titre: string): Role {
  const t = simplifier(titre)
  if (/prenom/.test(t)) return /\bnom\b/.test(t) ? 'complet' : 'prenom'
  if (/^(nom|noms)\b/.test(t)) return 'nom'
  if (/eleve|enfant|beneficiaire|famille/.test(t)) return 'complet'
  if (/classe|division/.test(t)) return 'classe'
  if (/reste|solde|debit|du$/.test(t)) return 'rien'
  if (/montant|credit|paye|regle|verse|somme|euros/.test(t)) return 'montant'
  if (/date|jour/.test(t)) return 'date'
  return 'rien'
}

export interface Colonnes { /** Numéro de la ligne de titres, ou -1. */ titres: number; roles: Role[] }

/** Une proposition. Le BDE la vérifie toujours. */
export function devinerColonnes(tableau: string[][], classes: string[]): Colonnes {
  const largeur = Math.max(0, ...tableau.map((l) => l.length))
  const titres = tableau.slice(0, 12).findIndex((l) => l.map(roleDuTitre).filter((r) => r !== 'rien').length >= 2 && l.every((c) => lireMontant(c) === null))
  const roles: Role[] = Array.from({ length: largeur }, (_, i) => (titres >= 0 ? roleDuTitre(tableau[titres]![i] ?? '') : 'rien'))
  if (titres < 0) {
    const cles = new Set(classes.map(cleClasse))
    const contenu = tableau.filter((l) => l.filter(Boolean).length > 1)
    const part = (i: number, test: (c: string) => boolean) => contenu.filter((l) => l[i] && test(l[i])).length / Math.max(1, contenu.filter((l) => l[i]).length)
    const prendre = (role: Role, test: (c: string) => boolean) => {
      const libres = roles.map((r, i) => (r === 'rien' ? { i, p: part(i, test) } : { i, p: 0 })).toSorted((a, b) => b.p - a.p)[0]
      if (libres && libres.p > 0.5) roles[libres.i] = role
    }
    prendre('date', (c) => /[/.-]/.test(c) && lireDate(c) !== null)
    prendre('classe', (c) => cles.has(cleClasse(c)))
    prendre('montant', (c) => lireMontant(c) !== null)
    prendre('nom', (c) => /^\D{2,}$/.test(c))
    prendre('prenom', (c) => /^\D{2,}$/.test(c))
  }
  // Un seul exemplaire de chaque rôle, et « Nom » sans « Prénom » contient les deux.
  roles.forEach((r, i) => { if (r !== 'rien' && roles.indexOf(r) < i) roles[i] = 'rien' })
  const nom = roles.indexOf('nom')
  if (nom >= 0 && !roles.includes('prenom')) roles[nom] = 'complet'
  return { titres, roles }
}

export interface Lecture {
  lignes: LigneListe[]
  ignorees: { texte: string; raison: string }[]
  /** Somme des montants lus. */
  total: Centimes
  /** Ce qu'annonce la ligne TOTAL, s'il y en a une. */
  annonce: Centimes | null
}

export function interpreter(tableau: string[][], { titres, roles }: Colonnes): Lecture {
  const r: Lecture = { lignes: [], ignorees: [], total: 0, annonce: null }
  const lire = (l: string[], role: Role) => { const i = roles.indexOf(role); return i < 0 ? '' : (l[i] ?? '').trim() }
  for (const l of tableau.slice(titres + 1)) {
    const brut = lire(l, 'montant')
    const montant = lireMontant(brut)
    const nom = lire(l, 'complet') || `${lire(l, 'nom')} ${lire(l, 'prenom')}`.trim()
    const texte = l.filter(Boolean).join(' ')
    if (l.some((c) => /^(sous )?total\b/.test(simplifier(c)))) {
      r.annonce = montant
      r.ignorees.push({ texte, raison: 'ligne de total' })
    } else if (!/\p{L}/u.test(nom)) r.ignorees.push({ texte, raison: 'pas de nom' })
    else if (montant === 0) r.ignorees.push({ texte, raison: 'montant à 0 €' })
    else {
      r.lignes.push({ nom, classe: lire(l, 'classe'), montant, brut, date: lireDate(lire(l, 'date')) })
      r.total += montant ?? 0
    }
  }
  return r
}

/** La nouvelle liste reprend-elle tout depuis le début ? `null` : le site ne sait pas, il faut demander. */
export function semblesComplete(avant: LigneListe[], apres: LigneListe[]): boolean | null {
  if (avant.length === 0) return true
  const nouvelles = new Set(apres.map((l) => clePersonne(l.nom, l.classe)))
  const connues = [...new Set(avant.map((l) => clePersonne(l.nom, l.classe)))]
  const part = connues.filter((c) => nouvelles.has(c)).length / connues.length
  return part >= 0.9 ? true : part <= 0.1 ? false : null
}

export const dernierJour = (lignes: LigneListe[]): Jour | null => lignes.map((l) => l.date).filter((d) => d !== null).toSorted().at(-1) ?? null
