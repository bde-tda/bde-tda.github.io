import { etatVente } from '../etats.ts'
import type { Centimes, Commande, CommandeSaisie, EtatCommande, Jour, Paiement, Produit, Vente } from '../types.ts'
import { erreurPour, rangerPour } from './evenements.ts'
import { cleEleve } from './noms.ts'

export const NOMS_ETATS_COMMANDE: Record<EtatCommande, string> = {
  reservee: 'Réservé', payee: 'Payé', commandee: 'Commandé au fournisseur', arrivee: 'Arrivé', remise: 'Remis', annulee: 'Annulé',
}
/** Une rose est livrée, un pull est remis. */
export const nomEtat = (e: EtatCommande, genre: Vente['genre']) => (e === 'remise' && genre === 'evenement' ? 'Livré' : NOMS_ETATS_COMMANDE[e])
export const ORDRE_ETATS: EtatCommande[] = ['reservee', 'payee', 'commandee', 'arrivee', 'remise', 'annulee']

export const montantDe = (c: Commande): Centimes => c.prix * c.quantite
export const dejaPaye = (c: Commande, paiements: Paiement[]): Centimes => paiements.flatMap((p) => p.parts).reduce((n, x) => (x.commande === c.id ? n + x.montant : n), 0)
export const resteAPayer = (c: Commande, paiements: Paiement[]): Centimes => (c.acceptee ? 0 : Math.max(0, montantDe(c) - dejaPaye(c, paiements)))

/** « P-030 » */
export const numeroSuivant = (lettres: string, commandes: Commande[]) =>
  `${lettres}-${String(Math.max(0, ...commandes.map((c) => Number(c.numero.slice(lettres.length + 1)) || 0)) + 1).padStart(3, '0')}`

export interface Resume { commandes: number; articles: number; attendu: Centimes; paye: Centimes; manque: Centimes; aRembourser: Centimes }

export interface Remboursement { id: string; qui: string; classe: string; montant: Centimes; raison: string; fait: Jour | null }

/** L'argent à rendre : trop payé, ou payé puis annulé. Le site ne rembourse rien, il tient la liste. */
export function remboursements(commandes: Commande[], paiements: Paiement[]): Remboursement[] {
  return [
    ...paiements.filter((p) => p.reste === 'rembourser').map((p) => ({ id: p.id, qui: p.nom, classe: p.classe, montant: p.montant - p.parts.reduce((n, x) => n + x.montant, 0), raison: 'payé en trop', fait: p.rembourseLe })),
    ...commandes.filter((c) => c.etat === 'annulee' && dejaPaye(c, paiements) > 0).map((c) => ({ id: c.id, qui: `${c.prenom} ${c.nom}`, classe: c.classe, montant: dejaPaye(c, paiements), raison: `${c.numero} annulée`, fait: c.rembourseLe })),
  ]
}

export function resumer(commandes: Commande[], paiements: Paiement[]): Resume {
  const actives = commandes.filter((c) => c.etat !== 'annulee')
  const attendu = actives.reduce((n, c) => n + montantDe(c), 0)
  const paye = actives.reduce((n, c) => n + Math.min(montantDe(c), dejaPaye(c, paiements)), 0)
  return {
    commandes: actives.length, articles: actives.reduce((n, c) => n + c.quantite, 0), attendu, paye, manque: attendu - paye,
    aRembourser: remboursements(commandes, paiements).filter((r) => !r.fait).reduce((n, r) => n + r.montant, 0),
  }
}

/** Même élève, même pull : peut-être envoyé deux fois. Dit seulement au BDE. */
export const estUnDouble = (c: Commande, toutes: Commande[]) =>
  !c.pour && c.etat !== 'annulee' && toutes.some((x) => x.id !== c.id && x.etat !== 'annulee' && x.taille === c.taille && x.couleur === c.couleur && x.produitId === c.produitId && cleEleve(x) === cleEleve(c))

/** Le nombre de pulls par couleur et par taille. */
export function tableauTailles(commandes: Commande[], p: Produit): { tailles: string[]; lignes: { couleur: string; nombres: number[]; total: number }[]; total: number } {
  const union = (reglees: string[], vues: string[]) => [...reglees, ...new Set(vues.filter((v) => !reglees.includes(v)))]
  const tailles = union(p.tailles, commandes.map((c) => c.taille))
  const lignes = union(p.couleurs.map((c) => c.nom), commandes.map((c) => c.couleur)).map((couleur) => {
    const nombres = tailles.map((t) => commandes.filter((c) => c.couleur === couleur && c.taille === t).reduce((n, c) => n + c.quantite, 0))
    return { couleur, nombres, total: nombres.reduce((a, b) => a + b, 0) }
  })
  return { tailles, lignes, total: lignes.reduce((n, l) => n + l.total, 0) }
}

/* ---------- Ce que tape l'élève ---------- */

const NOM = /^\p{L}[\p{L} '’-]*$/u
export const MAIL = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[a-z]{2,}$/i
const espaces = (s: string) => s.replace(/\s+/g, ' ').trim()

export const rangerSaisie = (s: CommandeSaisie, p?: Produit): CommandeSaisie => ({ ...s, pour: p?.destinataire && s.pour ? rangerPour(s.pour, p) : null, prenom: espaces(s.prenom), nom: espaces(s.nom), mail: s.mail.trim() })

/** Lettres seulement : sinon on pourrait faire envoyer une pub par le BDE, en l'écrivant dans « Prénom ». */
export function erreurSaisie(s: CommandeSaisie, p: Produit, classes: string[], mailFacultatif = false): string {
  if (p.couleurs.length > 0 && !p.couleurs.some((c) => c.nom === s.couleur)) return 'Choisis une couleur.'
  if (p.tailles.length > 0 && !p.tailles.includes(s.taille)) return 'Choisis une taille.'
  if (!Number.isInteger(s.quantite) || s.quantite < 1 || s.quantite > p.quantiteMax) return `Tu peux en réserver ${p.quantiteMax} au maximum.`
  if (!s.prenom || !s.nom) return "Il manque le prénom ou le nom de l'élève."
  if ([s.prenom, s.nom].some((x) => x.length > 40 || !NOM.test(x))) return 'Le prénom et le nom ne contiennent que des lettres.'
  if (!classes.includes(s.classe)) return 'Choisis ta classe.'
  if (!(mailFacultatif && s.mail === '') && (s.mail.length > 100 || !MAIL.test(s.mail))) return "L'adresse mail n'est pas complète. Exemple : camille@exemple.fr"
  return p.destinataire ? erreurPour(s.pour, classes) : ''
}

export const reservationsOuvertes = (v: Vente, p: Produit | undefined, aujourdhui: Jour) => etatVente(v, aujourdhui) === 'ouverte' && p !== undefined && p.prix !== null

/** Jusqu'à la date limite, tant que le pull n'est pas parti chez le fournisseur et que l'étiquette n'est pas imprimée. */
export const modifiable = (c: Commande, v: Vente, aujourdhui: Jour) => aujourdhui <= v.limitePaiement && (c.etat === 'reservee' || c.etat === 'payee') && !c.etiquette

/* ---------- Exports ---------- */

/** Pour Excel en français : des « ; » et des accents lisibles. Une case ne peut jamais devenir une formule. */
export function enCsv(lignes: (string | number)[][]): string {
  const cellule = (v: string | number) => {
    const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v)
    return /[;"\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
  }
  return `\ufeff${lignes.map((l) => l.map(cellule).join(';')).join('\r\n')}\r\n`
}

export const euros = (c: Centimes) => (c / 100).toFixed(2).replace('.', ',')

export const csvCommandes = (commandes: Commande[], paiements: Paiement[]) =>
  enCsv([
    ['Numéro', 'Date', 'Nom', 'Prénom', 'Classe', 'Mail', 'Couleur', 'Taille', 'Quantité', 'Montant', 'Payé', 'État', 'Note'],
    ...commandes.map((c) => [c.numero, c.le, c.nom, c.prenom, c.classe, c.mail, c.couleur, c.taille, c.quantite, euros(montantDe(c)), euros(dejaPaye(c, paiements)), NOMS_ETATS_COMMANDE[c.etat], c.note]),
  ])

/** Aucun nom : le fournisseur n'en a pas besoin. */
export function csvFournisseur(commandes: Commande[], p: Produit): string {
  const t = tableauTailles(commandes, p)
  return enCsv([['Couleur', ...t.tailles, 'Total'], ...t.lignes.map((l) => [l.couleur, ...l.nombres, l.total]), ['Total', ...t.tailles.map((_, i) => t.lignes.reduce((n, l) => n + l.nombres[i]!, 0)), t.total]])
}
