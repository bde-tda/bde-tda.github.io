import { MAIL } from './boutique/commandes.ts'
import type { Membre, TextesSite } from './types.ts'

const propre = (s: string) => s.trim().replace(/\s+/g, ' ')

/** Une classe par ligne, ou séparées par des virgules. Les doublons sont retirés. */
export const lireClasses = (texte: string): string[] => [...new Set(texte.split(/[\n,;]/).map((c) => propre(c).toUpperCase()).filter(Boolean))]

export const rangerTextes = (t: TextesSite): TextesSite => ({
  nomBde: propre(t.nomBde), mandat: propre(t.mandat), accueil: propre(t.accueil), ouNousTrouver: propre(t.ouNousTrouver), classes: lireClasses(t.classes.join('\n')),
})

export function erreurTextes(t: TextesSite): string {
  if (!t.nomBde) return 'Il manque le nom du BDE.'
  if (t.nomBde.length > 24) return 'Le nom du BDE est trop long : 24 lettres au maximum.'
  const annees = /^(\d{4})-(\d{4})$/.exec(t.mandat)
  if (!annees || Number(annees[2]) !== Number(annees[1]) + 1) return 'Écris le mandat comme ceci : 2026-2027.'
  if (!t.accueil) return "Il manque la phrase d'accueil."
  if (!t.ouNousTrouver) return "Dis où trouver le BDE : les élèves en ont besoin."
  if (t.accueil.length > 140 || t.ouNousTrouver.length > 140) return 'Une phrase est trop longue : 140 lettres au maximum.'
  if (t.classes.length === 0) return 'Il faut au moins une classe.'
  const longue = t.classes.find((c) => c.length > 10)
  return longue ? `« ${longue} » est trop long pour une classe. Écris une classe par ligne.` : ''
}

export function erreurMembre(m: Omit<Membre, 'id'>, membres: Membre[]): string {
  if (!m.nom) return 'Il manque le prénom.'
  if (m.mail.length > 100 || !MAIL.test(m.mail)) return "Cette adresse mail n'est pas valable."
  return membres.some((x) => x.mail === m.mail) ? 'Cette adresse est déjà dans la liste.' : ''
}

export const rangerMembre = (m: Omit<Membre, 'id'>): Omit<Membre, 'id'> => ({ nom: propre(m.nom).slice(0, 40), mail: m.mail.trim().toLowerCase() })
