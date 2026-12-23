import { enCsv, euros, montantDe } from '../../domaine/boutique/commandes.ts'
import { clePersonne } from '../../domaine/boutique/noms.ts'
import { signesAuHasard, simplifier } from '../../domaine/tournoi/inscription.ts'
import type { Commande, EtatMot, Jour, Paiement, PourSaisie, Produit } from '../../domaine/types.ts'
import type { BaseDemo } from './base.ts'

/* Commandes et fausse liste de la comptable. TOUT est inventé : noms, classes, adresses et prix. */

export const SIMPLE = { quantiteMax: 10, couleurs: [], tailles: [], guide: [], photos: [], modele3d: null, destinataire: false, mot: false, anonymeOk: false } satisfies Partial<Produit>

export const PULL: Produit = {
  id: 'pull', nom: 'Pull du lycée', prix: 3500, paiement: 'ecole-directe', stockMax: null, quantiteMax: 5,
  couleurs: [{ nom: 'Violet', teinte: '#5a3f8a' }, { nom: 'Crème', teinte: '#f4e6d4' }],
  tailles: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  guide: [['XS', 48, 64], ['S', 51, 67], ['M', 54, 70], ['L', 57, 73], ['XL', 60, 76], ['XXL', 63, 79]].map(([taille, largeur, longueur]) => ({ taille: String(taille), largeur: Number(largeur), longueur: Number(longueur) })),
  photos: [], modele3d: null, destinataire: false, mot: false, anonymeOk: false,
}
export const A_LIVRER = { ...SIMPLE, destinataire: true, mot: true, anonymeOk: true } satisfies Partial<Produit>

// Prénom, nom, classe, couleur, taille, quantité. Le numéro suit l'ordre : P-001, P-002…
const COMMANDES = `
Éloïse|Crépin|2Y|Crème|S
Jean-Baptiste|de la Motte|TW|Violet|L
Anatole|Vandenberghe|1X|Violet|XL
Naïm|Oukaci|TY|Violet|M
Naïm|Oukaci|TY|Crème|L
Maëlys|D'Haene|2W|Violet|S|2
Sacha|Warlop|TY|Crème|M
Zoé|Nguyen-Carlier|1Z|Violet|S
Martial|Gaspard|TX|Violet|M
Gaspard|Martial|1Y|Crème|L
Faustine|Wattel|TW|Violet|S
Faustine|Wattel|2Z|Crème|M
Timothée|Lesage|1W|Violet|M
Timothée|Lesage|1W|Crème|S
Apolline|Derycke|1Y|Violet|S
Côme|Hennebelle|TZ|Violet|L
Alix|Hennebelle|2X|Crème|S
Jade|Quentin|1X|Violet|M
Inès|Belkacem|TY|Crème|M
Clothilde|Lefebvre|1Z|Violet|S
Ulysse|Bonnel|2X|Violet|XL
Romane|Flament|TX|Crème|M
Basile|Verhaeghe|2Z|Violet|L
Gabin|Prévost|TW|Violet|M
Salomé|Vasseur|1X|Crème|S
Malo|Thibaut|2Z|Violet|L
Nina|Delcroix|TY|Violet|XS|2
Octave|Lemaire|TZ|Violet|L
Lou-Anne|Petit|1Z|Crème|M`.trim().split('\n')

const PAYES: Record<string, string> = { 'P-028': 'LEMAIRE Octave;TZ;26/01/2027', 'P-029': 'PETIT Lou Anne;1Z;27/01/2027' }
const PREMIERE_LISTE: Jour = '2027-01-28'

/** Nom, classe, date et montant, écrits à la façon d'une comptable. Chaque ligne cache un piège différent. */
const LISTE = `
CREPIN Eloise;2NDE Y;29/01/2027;35,00
DE LA MOTTE Jean Baptiste;Terminale W;29/01/2027;35 €
VAN DEN BERGHE Anatole;1ère X;29/01/2027;35.00
OUKACI Naim;TY;30/01/2027;70,00
DHAENE Maelys;2nde W;29/01/2027;35,00
DHAENE Maelys;2nde W;02/02/2027;35,00
WARLOP Sacha;T°Y;31/01/2027;35
Zoé NGUYEN CARLIER;1Z;31/01/2027;35,00 €
LEMAIRE Octave;TZ;26/01/2027;35,00
PETIT Lou Anne;1Z;27/01/2027;35,00
GASPARD MARTIAL;;01/02/2027;35,00
WATTEL Faustine;2nde Z;01/02/2027;35,00
LESAGE Timothée;1W;01/02/2027;35,00
DERYCKE Apolline;1Y;01/02/2027;35,00
DERYCKE Apolline;1Y;01/02/2027;35,00
HENNEBELLE Côme;TZ;02/02/2027;70,00
M. QUENTIN Philippe;;02/02/2027;35,00
MOREL Inès;TY;02/02/2027;35,00
LEFEVRE Clotilde;1Z;02/02/2027;35,00
BONNEL Ulysse;2nde X;02/02/2027;30,00
FLAMENT Romane;TX;03/02/2027;35,00
VERHAEGHE Basile;2nde Z;03/02/2027;payé
DESCAMPS Victor;1W;03/02/2027;35,00
ROUSSEL Lison;TZ;03/02/2027;70,00`.trim().split('\n').map((l) => l.split(';'))

// Acheteur, classe | pour, initiale, classe | quantité, produit | envoi | état du mot | état | moyen | petit mot. SV-001, SV-002…
const ROSES = `
Timothée|Lesage|1W|Clémence|D|TX|1|rose|anonyme|accepte|payee|especes|Merci de m'avoir expliqué les dérivées.
Salomé|Vasseur|1X|Marius|K|1X|1|rose|signé|accepte|payee|especes|Bonne Saint-Valentin à mon meilleur pote !
Gabin|Prévost|TW|Anouk|R|2Y|1|chocolats|anonyme|aucun|payee|carte|
Nina|Delcroix|TY|Ismaël|B|TZ|2|rose|anonyme|a-relire|payee|especes|On se voit à la récré ?
Malo|Thibaut|2Z|Corentin|V|2X|1|rose|signé|a-corriger|payee|especes|Pour le pire gardien de but du lycée.
Zoé|Nguyen-Carlier|1Z|Lucas|F|1W|1|rose|anonyme|a-relire|reservee||Devine qui c'est.
Naïm|Oukaci|TY|Léa|Ma|TX|1|rose|signé|accepte|payee|carte|Courage pour le bac blanc !
Faustine|Wattel|TW|Léa|Mo|TX|1|rose|anonyme|accepte|payee|especes|Ton sourire en maths, ça aide.
Octave|Lemaire|TZ|Jeanne|P|2W|1|rose|signé|aucun|annulee||`.trim().split('\n')

function exemplesEvenement(): { commandes: Commande[]; paiements: Paiement[] } {
  const paiements: Paiement[] = []
  const commandes = ROSES.map((ligne, i): Commande => {
    const [prenom = '', nom = '', classe = '', pour = '', initiale = '', classePour = '', quantite = '1', produitId = '', envoi = '', etatMot = 'aucun', etat = 'reservee', moyen = '', mot = ''] = ligne.split('|')
    const prix = produitId === 'rose' ? 200 : 300
    const le = i < 4 ? '2027-02-01' : '2027-02-02'
    const montant = prix * Number(quantite)
    const c: Commande = {
      id: `sv-${i + 1}`, venteId: 'saint-valentin', produitId, numero: `SV-${String(i + 1).padStart(3, '0')}`, secret: signesAuHasard(24), le, prenom, nom, classe, taille: '', couleur: '', quantite: Number(quantite), prix, paiement: 'sur-place',
      mail: `${simplifier(`${prenom} ${nom}`).replaceAll(' ', '.')}@exemple.fr`, etat: etat as Commande['etat'], raison: etat === 'annulee' ? "tu l'as demandé" : '', note: '', veutAnnuler: false, acceptee: false, lot: null, relanceLe: null,
      confirmeLe: moyen ? le : null, rembourseLe: null, etiquette: '',
      pour: { prenom: pour, initiale, classe: classePour, mot, signe: envoi === 'signé', etatMot: etatMot as EtatMot, raisonMot: etatMot === 'a-corriger' ? 'il peut blesser la personne qui le reçoit' : '' },
      historique: [{ le, heure: '12:05', qui: 'eleve', texte: 'Réservation' }, ...(moyen ? [{ le, heure: '12:40', qui: 'bde' as const, texte: `Payé au stand (${moyen === 'carte' ? 'carte' : 'espèces'})` }] : [])],
    }
    if (moyen) paiements.push({ id: `sp-${i + 1}`, venteId: c.venteId, cle: clePersonne(`${nom} ${prenom}`, classe), nom: `${prenom} ${nom}`, classe, origine: 'stand', moyen: moyen as 'especes' | 'carte', montant, date: le, le, parts: [{ commande: c.id, montant }], reste: null, rembourseLe: null, garde: false, illisible: false })
    return c
  })
  return { commandes, paiements }
}

export function exemplesBoutique(): Pick<BaseDemo, 'commandes' | 'paiements' | 'listes' | 'textes' | 'mails' | 'bilans' | 'enDirect'> {
  const commandes = COMMANDES.map((ligne, i): Commande => {
    const [prenom = '', nom = '', classe = '', couleur = '', taille = '', quantite = '1'] = ligne.split('|')
    const numero = `P-${String(i + 1).padStart(3, '0')}`
    const le = `2027-01-${String(12 + Math.floor(i / 2)).padStart(2, '0')}`
    const paye = numero in PAYES
    const annulee = numero === 'P-022'
    return {
      id: `c-${i + 1}`, venteId: 'pulls', produitId: 'pull', numero, secret: signesAuHasard(24), le, prenom, nom, classe, couleur, taille, quantite: Number(quantite),
      // Le frère et la sœur ont donné la même adresse : celle d'un parent.
      mail: nom === 'Hennebelle' ? 'famille.hennebelle@exemple.fr' : `${simplifier(`${prenom} ${nom}`).replaceAll(' ', '.')}@exemple.fr`,
      prix: 3500, paiement: 'ecole-directe', etat: paye ? 'payee' : annulee ? 'annulee' : 'reservee', raison: annulee ? "tu l'as demandé" : '', note: '',
      pour: null, etiquette: '', veutAnnuler: false, acceptee: false, lot: null, relanceLe: null, confirmeLe: paye ? PREMIERE_LISTE : null, rembourseLe: null,
      historique: [
        { le, heure: '18:10', qui: 'eleve', texte: 'Réservation' },
        ...(annulee ? [{ le: '2027-01-25', heure: '19:02', qui: 'eleve' as const, texte: 'Annulation' }] : []),
        ...(paye ? [{ le: PREMIERE_LISTE, heure: '12:30', qui: 'bde' as const, texte: 'Payé, 35 € (liste de la comptable)' }] : []),
      ],
    }
  })
  const premieres = Object.entries(PAYES).map(([numero, l]) => {
    const [nom = '', classe = '', date = ''] = l.split(';')
    return { numero, nom, classe, date: date.split('/').reverse().join('-') }
  })
  const paiements = premieres.map((p, i): Paiement => ({
    id: `p-${i + 1}`, venteId: 'pulls', cle: clePersonne(p.nom, p.classe), nom: p.nom, classe: p.classe, origine: 'liste', montant: 3500, date: p.date, le: PREMIERE_LISTE,
    parts: [{ commande: commandes.find((c) => c.numero === p.numero)!.id, montant: 3500 }], reste: null, rembourseLe: null, garde: false, illisible: false,
  }))
  const evenement = exemplesEvenement()
  return {
    commandes: [...commandes, ...evenement.commandes], paiements: [...paiements, ...evenement.paiements],
    listes: { pulls: { le: PREMIERE_LISTE, arreteeAu: PREMIERE_LISTE, liens: {}, lignes: premieres.map((p) => ({ nom: p.nom, classe: p.classe, montant: 3500, brut: '35,00', date: p.date })) } },
    textes: {}, mails: [], bilans: { noel: { le: '2027-01-18', commandes: 34, articles: 41, paye: 12300 } }, enDirect: [],
  }
}

const sansAccent = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '')

/** La liste d'exemple, plus une ligne par réservation faite en direct : on fait comme si la famille venait de payer. */
export function fausseListe(base: BaseDemo, vente = 'pulls'): string {
  const enDirect = base.commandes.filter((c) => c.venteId === vente && c.paiement === 'ecole-directe' && base.enDirect.includes(c.id) && c.etat !== 'annulee')
  const pulls = vente === 'pulls'
  const nom = pulls ? 'Pull du lycée' : (base.ventes.find((v) => v.id === vente)?.nom ?? '')
  const direct = enDirect.map((c) => [
    `${sansAccent(c.nom).toUpperCase()} ${sansAccent(c.prenom)}`,
    c.classe.replace(/^T/, 'Terminale ').replace(/^2/, '2nde ').replace(/^1/, '1ère '),
    c.le.split('-').reverse().join('/'), euros(montantDe(c)),
  ])
  const lignes = [...(pulls ? LISTE : []), ...direct]
  // Le TOTAL compte la ligne illisible : la comptable sait que cette famille a payé 35 €.
  const total = (pulls ? 94000 : 0) + enDirect.reduce((n, c) => n + montantDe(c), 0)
  return enCsv([
    [`Porte-monnaie « ${nom} », paiements reçus (exemple inventé)`], [`Édité le ${base.aujourdhui.split('-').reverse().join('/')}`],
    ['Élève', 'Classe', 'Libellé', 'Date', 'Mode', 'Montant'],
    ...lignes.map(([eleve = '', classe = '', date = '', montant = '']) => [eleve, classe, nom, date, 'Carte bancaire', montant]),
    ['TOTAL', '', '', '', '', euros(total)],
  ])
}

const INVENTES = [
  { prenom: 'Camille', nom: 'Dubrœucq', classe: 'TX' },
  { prenom: 'Élio', nom: "L'Hermitte", classe: '1W' },
  { prenom: 'Marie-Lou', nom: 'Van Acker', classe: '2Y' },
  { prenom: 'Théophile', nom: 'Delannoy-Roux', classe: 'TZ' },
]
export function exempleCommande(base: BaseDemo) {
  const e = INVENTES[base.enDirect.length % INVENTES.length]!
  return { ...e, mail: `${simplifier(e.prenom).replaceAll(' ', '-')}@exemple.fr` }
}

const POUR = [
  { prenom: 'Nour', initiale: 'B', classe: '1X', mot: 'Courage pour le bac blanc, tu vas tout déchirer !' },
  { prenom: 'Augustin', initiale: 'L', classe: 'TY', mot: "Merci pour le coup de main en physique." },
  { prenom: 'Lina', initiale: 'S', classe: '2W', mot: 'Bonne Saint-Valentin à la meilleure capitaine.' },
]
/** Anonyme ou signé : même l'exemple laisse l'élève choisir. */
export const exemplePour = (base: BaseDemo): PourSaisie => ({ ...POUR[base.enDirect.length % POUR.length]!, signe: null })
