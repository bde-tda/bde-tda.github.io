import type { Dossier, JourDeSemaine, Libres, Tournoi } from '../types.ts'
import { nomDuJour } from '../dates.ts'

export const JOURS_SEMAINE: JourDeSemaine[] = ['lundi', 'mardi', 'jeudi', 'vendredi']
export const NOM_MIN = 2
export const NOM_MAX = 24

/** « L'Étoile  du-Nord » et « letoile du nord » : même nom. */
export const simplifier = (s: string) =>
  s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[œ]/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim()

const CHIFFRES: Record<string, string> = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' }

// Mots longs : refusés même collés à un autre. Mots courts : seulement s'ils sont seuls (« Concorde » passe).
const LONGS = ['connard', 'connass', 'encul', 'salop', 'batard', 'putain', 'merde', 'couille', 'bordel', 'petasse', 'pouffiass', 'tapette', 'gouine', 'negre', 'negro', 'bougnoul', 'youpin', 'hitler', 'fdp', 'branleu', 'bouffon', 'trisomique', 'baltringue', 'cassos', 'penis', 'zizi']
const COURTS = ['con', 'cons', 'conne', 'pute', 'putes', 'bite', 'bites', 'cul', 'pd', 'pede', 'pedes', 'ntm', 'tg', 'bz', 'chier', 'sexe', 'viol', 'grosse', 'moche', 'moches', 'pedale', 'pedales', 'nazi', 'nazis', 'nique', 'niques', 'mongol', 'mongols', 'debile', 'debiles', 'boulet', 'boulets']

/** Un premier filtre. Le BDE relit de toute façon chaque nom avant qu'il s'affiche. */
export function motInterdit(texte: string): boolean {
  const lettres = texte.replace(/[013457@$!]/g, (c) => CHIFFRES[c] ?? c)
  return [simplifier(texte), simplifier(lettres)].some((s) => {
    const mots = s.split(' ')
    // « c o n » et « coooon » : on recolle les lettres seules et on retire les répétitions.
    const seules = mots.filter((m) => m.length === 1).join('')
    const colle = s.replace(/ /g, '').replace(/(.)\1+/g, '$1')
    const sansDoubles = (m: string) => m.replace(/(.)\1+/g, '$1')
    return LONGS.some((m) => colle.includes(sansDoubles(m))) || [...mots, seules].some((m) => COURTS.some((c) => m === c || sansDoubles(m) === c))
  })
}

export const nomJoueur = (j: { prenom: string; initiale: string }) => `${j.prenom} ${j.initiale}.`

const NOM_PROPRE = /^[\p{L}\p{N}][\p{L}\p{N} '’.&!-]*$/u
const PRENOM_PROPRE = /^\p{L}[\p{L} '’-]*$/u

/** Range ce qui a été tapé : espaces en trop, majuscules, lignes vides. */
export function nettoyer(d: Dossier): Dossier {
  const espaces = (s: string) => s.replace(/\s+/g, ' ').trim()
  return {
    nom: espaces(d.nom),
    joueurs: d.joueurs
      .map((j) => {
        const prenom = espaces(j.prenom)
        return { prenom: prenom.charAt(0).toUpperCase() + prenom.slice(1), initiale: espaces(j.initiale).charAt(0).toUpperCase(), classe: j.classe, cache: j.cache }
      })
      .filter((j, i) => i === 0 || j.prenom !== '' || j.initiale !== ''),
    libres: d.libres,
  }
}

type Regles = Pick<Tournoi, 'joueursParEquipe' | 'remplacantsMax' | 'jours' | 'pauses'>

export function erreurNom(nom: string, pris: string[]): string {
  if (nom.length < NOM_MIN) return "Il manque le nom de l'équipe."
  if (nom.length > NOM_MAX) return `Le nom est trop long : ${NOM_MAX} caractères au maximum.`
  if (!NOM_PROPRE.test(nom)) return 'Le nom ne peut contenir que des lettres, des chiffres et des espaces.'
  if (motInterdit(nom)) return 'Ce nom ne passe pas. Choisis-en un autre.'
  if (pris.some((p) => simplifier(p) === simplifier(nom))) return "Une autre équipe a déjà ce nom."
  return ''
}

export function erreurJoueurs(d: Dossier, t: Regles): string {
  if (d.joueurs.some((j) => !j.prenom || !j.initiale || !j.classe)) return 'Pour chaque joueur, il faut le prénom, la première lettre du nom et la classe.'
  if (d.joueurs.some((j) => j.prenom.length > 20 || !PRENOM_PROPRE.test(j.prenom) || !/^\p{L}$/u.test(j.initiale))) return 'Un prénom ne contient que des lettres. Pour le nom, mets seulement la première lettre.'
  if (d.joueurs.some((j) => motInterdit(j.prenom))) return 'Un des prénoms ne passe pas.'
  if (d.joueurs.length < t.joueursParEquipe) return `Il faut au moins ${t.joueursParEquipe} joueurs.`
  if (d.joueurs.length > t.joueursParEquipe + t.remplacantsMax) return `${t.joueursParEquipe + t.remplacantsMax} joueurs au maximum.`
  const cles = d.joueurs.map((j) => simplifier(`${j.prenom} ${j.initiale} ${j.classe}`))
  if (new Set(cles).size < cles.length) return 'Le même joueur est écrit deux fois.'
  return ''
}

export function erreurLibres(libres: Libres, t: Regles): string {
  const masque = t.pauses.etatDeuxieme === 'jamais' ? 1 : 3
  const jours = [...new Set(t.jours.map(nomDuJour))] as JourDeSemaine[]
  if (jours.some((j) => (libres[j] ?? 0) & masque)) return ''
  return `Ton équipe doit être libre au moins une fois le ${jours.join(' ou le ')}. Parles-en au BDE.`
}

export const erreurDossier = (d: Dossier, t: Regles, nomsPris: string[]) => erreurNom(d.nom, nomsPris) || erreurJoueurs(d, t) || erreurLibres(d.libres, t)

const SIGNES = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

/** Des signes tirés au sort, sans ceux qui se confondent (0 et O, 1, I et L). */
export function signesAuHasard(combien: number): string {
  let signes = ''
  while (signes.length < combien) {
    // On jette les valeurs qui favoriseraient certains signes.
    for (const n of crypto.getRandomValues(new Uint8Array(32))) if (n < 248 && signes.length < combien) signes += SIGNES[n % 31]!
  }
  return signes
}

/** « K7PM-3XRT » */
export function nouveauCode(): string {
  const s = signesAuHasard(8)
  return `${s.slice(0, 4)}-${s.slice(4)}`
}

export const lireCode = (s: string) => {
  const propre = s.toUpperCase().replace(/[^0-9A-Z]/g, '')
  return `${propre.slice(0, 4)}-${propre.slice(4)}`
}
