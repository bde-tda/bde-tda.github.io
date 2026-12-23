import { jourLong } from '../dates.ts'
import type { Centimes, Commande, Jour, NomMail, Paiement, TexteMail, Vente } from '../types.ts'
import { dejaPaye, montantDe, resteAPayer } from './commandes.ts'

/** Le premier texte est celui du cahier des charges, mot pour mot. */
export const TEXTES: Record<NomMail, TexteMail> = {
  reservation: {
    objet: 'Ton pull du lycée : il reste à payer (commande {numéro})',
    texte: `Salut {prénom},
Ta réservation est bien enregistrée : {quantité} pull, couleur {couleur}, taille {taille}, pour {montant} €.
Pour la valider, il faut payer sur École Directe avant le {date limite} : {explication du porte-monnaie}.
Si c'est un parent qui paie, transfère-lui ce mail.
Vérifie bien ta taille. Tu peux la changer ici jusqu'au {date limite} : {lien personnel}
Sans paiement à cette date, ta réservation sera annulée.
Le BDE TDADDICT`,
  },
  modifiee: {
    objet: "C'est changé (commande {numéro})",
    texte: `Salut {prénom},
Ta commande est à jour : {quantité} pull, couleur {couleur}, taille {taille}. Le prix ne change pas : {montant} €.
Tu peux encore changer jusqu'au {date limite} : {lien personnel}
Tu n'as rien demandé ? Réponds à ce mail.
Le BDE TDADDICT`,
  },
  relance: {
    objet: 'Rappel : il reste à payer ton pull (commande {numéro})',
    texte: `Salut {prénom},
Il reste {reste à payer} € à payer pour ta commande : {quantité} pull, couleur {couleur}, taille {taille}.
C'est sur École Directe, avant le {date limite} : {explication du porte-monnaie}.
Ta famille a déjà payé ? Ne fais rien. La liste du lycée nous arrive avec quelques jours de retard.
Tu n'en veux plus ? Annule ici : {lien personnel}
Le BDE TDADDICT`,
  },
  paiement: {
    objet: "C'est payé, ton pull est validé (commande {numéro})",
    texte: `Salut {prénom},
Le lycée a bien reçu ton paiement de {montant} €. Ta commande est validée : {quantité} pull, couleur {couleur}, taille {taille}.
{info taille}
On t'écrit dès que les pulls arrivent.
Le BDE TDADDICT`,
  },
  arrivee: {
    objet: 'Ton pull est arrivé (commande {numéro})',
    texte: `Salut {prénom},
Ton pull est arrivé : {quantité} pull, couleur {couleur}, taille {taille}.
Viens le chercher : {lieu}, {jour et heure}. Donne ton nom ou ton numéro de commande.
Tu ne peux pas venir ? Réponds à ce mail.
Le BDE TDADDICT`,
  },
  annulee: {
    objet: 'Ta commande {numéro} est annulée',
    texte: `Salut {prénom},
Ta commande {numéro} est annulée. Raison : {raison}.
{info remboursement}
Ta famille a payé à temps, ou c'est une erreur ? Réponds vite à ce mail.
Le BDE TDADDICT`,
  },
}

export const NOMS_MAILS: Record<NomMail, { nom: string; quand: string }> = {
  reservation: { nom: 'Réservation', quand: 'Part tout seul, dès la réservation.' },
  modifiee: { nom: 'Commande modifiée', quand: 'Part tout seul, quand la taille ou la couleur change.' },
  relance: { nom: 'Relance', quand: "Part quand tu appuies sur « Relancer »." },
  paiement: { nom: 'Paiement reçu', quand: 'Part quand tu le décides, après la validation des paiements.' },
  arrivee: { nom: 'Pull arrivé', quand: 'Part quand tu notes que les pulls sont arrivés.' },
  annulee: { nom: 'Commande annulée', quand: 'Part tout seul, à chaque annulation.' },
}

const COMMUNS = ['prénom', 'numéro', 'quantité', 'couleur', 'taille', 'montant', 'reste à payer', 'date limite', 'explication du porte-monnaie', 'lien personnel']
const EN_PLUS: Partial<Record<NomMail, string[]>> = { paiement: ['info taille'], arrivee: ['lieu', 'jour et heure'], annulee: ['raison', 'info remboursement'] }
/** Peuvent rester vides : la ligne disparaît alors du mail. */
const FACULTATIFS = ['info taille', 'info remboursement']

export const motsPermis = (m: NomMail) => [...COMMUNS, ...(EN_PLUS[m] ?? [])]

export const nombre = (c: Centimes) => (c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2).replace('.', ','))

export interface InfosMail { lien: string; aujourdhui: Jour; lieu?: string; quand?: string }

export function motsDe(c: Commande, v: Vente, paiements: Paiement[], i: InfosMail): Record<string, string> {
  const limite = `${jourLong(v.limitePaiement)} à 23\u00a0h\u00a059`
  const recu = dejaPaye(c, paiements)
  return {
    prénom: c.prenom, numéro: c.numero, quantité: String(c.quantite), couleur: c.couleur.toLowerCase(), taille: c.taille, montant: nombre(montantDe(c)), 'reste à payer': nombre(resteAPayer(c, paiements)),
    'date limite': limite, 'explication du porte-monnaie': v.explication.replace(/[.\s]+$/, ''), 'lien personnel': i.lien, lieu: i.lieu ?? '', 'jour et heure': i.quand ?? '', raison: c.raison,
    'info taille': i.aujourdhui <= v.limitePaiement ? `Tu peux encore changer de taille jusqu'au ${limite} : ${i.lien}` : 'Les tailles sont maintenant fixées.',
    'info remboursement': recu > 0 ? `Tu avais payé ${nombre(recu)} € : le BDE te dira comment ta famille sera remboursée.` : '',
  }
}

const MOT = /\{([^{}]*)\}/g

/** Un mot mal recopié : « {prenom} ». Le mail ne doit pas partir comme ça. */
export const motsInconnus = (t: TexteMail, m: NomMail) => [...new Set([...`${t.objet}\n${t.texte}`.matchAll(MOT)].map((x) => x[1]!))].filter((x) => !motsPermis(m).includes(x))

/** Remplit les mots entre accolades. `manque` : ceux qui n'ont pas de valeur. */
export function remplir(t: TexteMail, mots: Record<string, string>): TexteMail & { manque: string[] } {
  const manque = new Set<string>()
  const mettre = (s: string) => s
    // « 2 pull » serait une faute : à partir de 2, le mot qui suit prend un « s ».
    .replace(/\{quantité\} (\p{L}+)/gu, (_, mot: string) => `${mots.quantité} ${mot}${Number(mots.quantité) > 1 && !/[sxz]$/.test(mot) ? 's' : ''}`)
    .replace(MOT, (_, mot: string) => {
      if (!mots[mot] && !FACULTATIFS.includes(mot)) manque.add(mot)
      return mots[mot] ?? ''
    })
    .replace(/(\d) €/g, '$1\u00a0€') // le prix ne se coupe pas en fin de ligne
  const texte = t.texte.split('\n').flatMap((l) => (FACULTATIFS.some((f) => l.trim() === `{${f}}` && !mots[f]) ? [] : [mettre(l)])).join('\n')
  return { objet: mettre(t.objet).replace(/\s+/g, ' '), texte, manque: [...manque] }
}
