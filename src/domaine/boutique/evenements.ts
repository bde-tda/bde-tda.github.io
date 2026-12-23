import { ajouterJours, jourDeCours, jourLong, nomDuJour } from '../dates.ts'
import type { Commande, Jour, Pour, PourSaisie, Produit, Vente } from '../types.ts'
import { enCsv, euros, montantDe } from './commandes.ts'

/* Ce qui n'existe que pour les événements : stock, destinataire, petit mot, étiquettes. */

export const MOT_MAX = 200

/** « rose », « roses », « boîtes de chocolats » : seul le premier mot s'accorde. */
export function nommer(nom: string, n: number): string {
  const [premier = '', ...suite] = nom.split(' ')
  const debut = `${premier.slice(0, 1).toLowerCase()}${premier.slice(1)}`
  return [n > 1 && !/[sxz]$/.test(debut) ? `${debut}s` : debut, ...suite].join(' ')
}
export const compter = (nom: string, n: number) => `${n} ${nommer(nom, n)}`

export const optionsDe = (c: Pick<Commande, 'couleur' | 'taille'>) => [c.couleur.toLowerCase(), c.taille && `taille ${c.taille}`].filter(Boolean).join(', ')

/** Ce qui reste à réserver. `null` : pas de limite. Une commande annulée rend son stock. */
export const restant = (p: Produit, commandes: Commande[]): number | null =>
  p.stockMax === null ? null : Math.max(0, p.stockMax - commandes.filter((c) => c.produitId === p.id && c.etat !== 'annulee').reduce((n, c) => n + c.quantite, 0))

/** Dernier jour pour réécrire un mot refusé : le dernier jour de cours avant la livraison. */
export function limiteMot(v: Vente): Jour | null {
  if (!v.livraison) return null
  let j = ajouterJours(v.livraison, -1)
  for (let i = 0; i < 60 && !jourDeCours(j); i += 1) j = ajouterJours(j, -1)
  return j
}

export const motCorrigeable = (c: Commande, v: Vente, aujourdhui: Jour) =>
  c.pour?.etatMot === 'a-corriger' && !c.etiquette && (c.etat === 'reservee' || c.etat === 'payee') && aujourdhui <= (limiteMot(v) ?? v.limitePaiement)

/** Un mot refusé et jamais réécrit : la rose part sans mot, l'acheteur ne perd pas son argent. */
const motTranche = (c: Commande, v: Vente, aujourdhui: Jour) =>
  !c.pour || c.pour.etatMot === 'aucun' || c.pour.etatMot === 'accepte' || (c.pour.etatMot === 'a-corriger' && aujourdhui > (limiteMot(v) ?? v.limitePaiement))

export const pretALivrer = (c: Commande, v: Vente, aujourdhui: Jour) => c.etat === 'payee' && motTranche(c, v, aujourdhui)

export const signature = (c: Pick<Commande, 'prenom' | 'nom' | 'classe'>) => `${c.prenom} ${c.nom.slice(0, 1).toUpperCase()}., ${c.classe}`

/** À qui on donne le paquet. Sans destinataire, c'est l'acheteur qui vient le chercher. */
export const versQui = (c: Commande) => (c.pour ? { prenom: c.pour.prenom, initiale: c.pour.initiale, classe: c.pour.classe } : { prenom: c.prenom, initiale: c.nom.slice(0, 1).toUpperCase(), classe: c.classe })

/** Le nom que le BDE peut voir sans appuyer sur « Voir l'acheteur ». */
export const acheteurVisible = (c: Commande) => !c.pour || c.pour.signe

export const parClasse = (a: Commande, b: Commande) => {
  const [x, y] = [versQui(a), versQui(b)]
  return x.classe.localeCompare(y.classe) || x.prenom.localeCompare(y.prenom, 'fr') || x.initiale.localeCompare(y.initiale) || a.etiquette.localeCompare(b.etiquette, 'fr', { numeric: true })
}

/**
 * Donne un numéro d'étiquette : « TX-1 ». Jamais le numéro de commande, que l'acheteur montre au stand.
 * L'ordre suit la classe puis le prénom, jamais l'heure de la réservation.
 */
export function numeroter(aNumeroter: Commande[], toutes: Commande[]): void {
  const dernier = new Map<string, number>()
  for (const c of toutes) {
    const [, classe = '', n = '0'] = /^(.+)-(\d+)$/.exec(c.etiquette) ?? []
    if (classe) dernier.set(classe, Math.max(dernier.get(classe) ?? 0, Number(n)))
  }
  for (const c of aNumeroter.filter((x) => !x.etiquette).toSorted(parClasse)) {
    const { classe } = versQui(c)
    dernier.set(classe, (dernier.get(classe) ?? 0) + 1)
    c.etiquette = `${classe}-${dernier.get(classe)}`
  }
}

/** Ce qui s'imprime. Un envoi anonyme n'y laisse ni nom, ni classe, ni numéro de commande. */
export interface Etiquette { id: string; numero: string; prenom: string; initiale: string; classe: string; quoi: string; mot: string; de: string }

export const etiquettesDe = (commandes: Commande[], v: Vente): Etiquette[] =>
  commandes.filter((c) => c.etiquette && (c.etat === 'payee' || c.etat === 'remise')).toSorted(parClasse).map((c) => ({
    id: c.id, numero: c.etiquette, ...versQui(c), quoi: [compter(v.produits.find((p) => p.id === c.produitId)?.nom ?? 'paquet', c.quantite), optionsDe(c)].filter(Boolean).join(', '),
    mot: c.pour?.etatMot === 'accepte' ? c.pour.mot : '', de: !c.pour ? '' : c.pour.signe ? `De la part de ${signature(c)}` : 'Envoi anonyme',
  }))

/* ---------- Ce que tape l'élève ---------- */

const LETTRES = /^\p{L}[\p{L} '’-]*$/u
const espaces = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Plus de quatre lignes ne tiennent pas sur l'étiquette. */
const quatreLignes = (s: string) => { const l = s.split('\n'); return [...l.slice(0, 3), l.slice(3).join(' ')].filter(Boolean).join('\n') }

export const rangerPour = (x: PourSaisie, p: Produit): PourSaisie => ({
  prenom: espaces(x.prenom), initiale: espaces(x.initiale.replaceAll('.', '')).slice(0, 1).toUpperCase() + espaces(x.initiale.replaceAll('.', '')).slice(1).toLowerCase(),
  classe: x.classe, mot: p.mot ? quatreLignes(x.mot.replace(/[^\S\n]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim()) : '', signe: p.anonymeOk ? x.signe : true,
})

export function erreurPour(x: PourSaisie | null | undefined, classes: string[]): string {
  if (!x || !x.prenom) return 'Il manque le prénom de la personne qui reçoit.'
  if (x.prenom.length > 40 || !LETTRES.test(x.prenom)) return 'Le prénom ne contient que des lettres.'
  if (!/^\p{L}{1,3}$/u.test(x.initiale)) return "Écris l'initiale du nom de la personne qui reçoit : 1 à 3 lettres."
  if (!classes.includes(x.classe)) return 'Choisis la classe de la personne qui reçoit.'
  if (x.mot.length > MOT_MAX) return `Ton petit mot est trop long : ${MOT_MAX} signes au maximum.`
  if (x.signe === null) return 'Choisis : anonyme ou signé.'
  return ''
}

export const enPour = (x: PourSaisie): Pour => ({ ...x, signe: x.signe !== false, etatMot: x.mot ? 'a-relire' : 'aucun', raisonMot: '' })

/* ---------- Régler un événement ---------- */

export type DatesEvenement = Pick<Vente, 'debut' | 'finVente' | 'limitePaiement' | 'livraison'>

export function erreurDates(d: DatesEvenement): string {
  if (!d.livraison) return 'Il manque la date de livraison : elle est écrite dans les mails.'
  if (d.debut > d.finVente) return 'Le début doit être avant la fin des réservations.'
  if (d.finVente > d.limitePaiement) return 'La limite de paiement doit être le jour de la fin des réservations, ou après.'
  if (d.limitePaiement > d.livraison) return 'La livraison doit être après la limite de paiement.'
  return ''
}

/** Les dates permises, mais bizarres. */
export function avertirDates(d: DatesEvenement): string {
  if (!d.livraison) return ''
  if (!jourDeCours(d.livraison)) return `Attention : le ${jourLong(d.livraison)}, il n'y a pas cours.`
  if (!jourDeCours(d.limitePaiement) || nomDuJour(d.limitePaiement) === 'mercredi') return `Attention : le ${jourLong(d.limitePaiement)}, il n'y a pas de stand le midi.`
  return ''
}

/** Garde les mêmes écarts entre les dates. */
export function decaler(v: DatesEvenement, livraison: Jour): DatesEvenement {
  const ecart = Math.round((Date.parse(livraison) - Date.parse(v.livraison ?? v.limitePaiement)) / 86_400_000)
  return { debut: ajouterJours(v.debut, ecart), finVente: ajouterJours(v.finVente, ecart), limitePaiement: ajouterJours(v.limitePaiement, ecart), livraison }
}

export function erreurProduits(produits: Produit[]): string {
  if (produits.length === 0) return 'Il faut au moins un produit.'
  const double = (l: string[]) => new Set(l.map((x) => x.toLowerCase())).size < l.length
  if (produits.some((p) => !p.nom)) return 'Chaque produit a besoin de son nom.'
  if (double(produits.map((p) => p.nom))) return 'Deux produits ont le même nom.'
  for (const p of produits) {
    if (p.prix !== null && (!Number.isInteger(p.prix) || p.prix <= 0)) return `Le prix de « ${p.nom} » n'est pas valable. Laisse la case vide si tu ne le connais pas encore.`
    if (p.stockMax !== null && (!Number.isInteger(p.stockMax) || p.stockMax < 0)) return `Le stock de « ${p.nom} » n'est pas valable. Case vide : pas de limite.`
    if (p.couleurs.some((c) => !c.nom) || double(p.couleurs.map((c) => c.nom))) return `Vérifie les couleurs de « ${p.nom} » : un nom chacune, pas deux fois le même.`
    if (p.tailles.some((t) => !t) || double(p.tailles)) return `Vérifie les tailles de « ${p.nom} » : pas deux fois la même.`
  }
  return ''
}

/** L'export des commandes. L'acheteur d'un envoi anonyme n'y est pas. */
export const csvEvenement = (commandes: Commande[], v: Vente, noms: (c: Commande) => string) =>
  enCsv([
    ['Numéro', 'Date', 'Acheteur', 'Classe', 'Produit', 'Quantité', 'Montant', 'État', 'Pour', 'Classe du destinataire', 'Envoi', 'Note'],
    ...commandes.map((c) => {
      const vu = acheteurVisible(c)
      return [c.numero, c.le, vu ? `${c.prenom} ${c.nom}` : 'anonyme', vu ? c.classe : '', [v.produits.find((p) => p.id === c.produitId)?.nom ?? '', optionsDe(c)].filter(Boolean).join(', '), c.quantite, euros(montantDe(c)), noms(c), c.pour ? `${c.pour.prenom} ${c.pour.initiale}.` : '', c.pour?.classe ?? '', c.pour ? (c.pour.signe ? 'signé' : 'anonyme') : '', c.note]
    }),
  ])
