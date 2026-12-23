/** Un jour écrit « 2027-02-04 ». Jamais une date avec fuseau : un match à 11 h 50 reste à 11 h 50. */
export type Jour = string
/** Une heure écrite « 11:55 ». */
export type Heure = string
/** Un montant en centimes : 35 € = 3500. */
export type Centimes = number

export type Partie = 'tournois' | 'pulls'

export interface Reglages {
  nomBde: string
  mandat: string
  parties: Record<Partie, boolean>
  accueil: string
  ouNousTrouver: string
  classes: string[]
}

/** Ce que le BDE change dans Réglages, sans toucher au code. */
export type TextesSite = Pick<Reglages, 'nomBde' | 'mandat' | 'accueil' | 'ouNousTrouver' | 'classes'>

/** Une personne qui peut ouvrir l'espace BDE. Jamais visible par les élèves. */
export interface Membre { id: string; nom: string; mail: string }

export type Sport = 'foot' | 'basket' | 'autre'
export type FormatTournoi = 'poules' | 'elimination'
export type NumeroPause = 1 | 2

/** Ce qui change d'un sport à l'autre. Un nouveau sport se règle ici, sans toucher au code. */
export interface ReglesSport {
  nom: string
  unite: 'but' | 'point'
  /** Un match de poule peut-il finir à égalité ? */
  nul: boolean
  /** Score donné à l'équipe présente en cas de forfait. */
  forfait: number
}

export interface Horaire { debut: Heure; fin: Heure }

export interface Pauses {
  premiere: Horaire
  deuxieme: Horaire
  /** « secours » : seulement pour deux équipes qui n'ont aucune première pause en commun. */
  etatDeuxieme: 'jamais' | 'secours' | 'activee'
}

/** Tout est en minutes. */
export interface Durees {
  nbMiTemps: number
  miTemps: number
  repos: number
  entreMatchs: number
  /** Temps pour arriver au terrain. Réduit tout seul s'il manque de la place. */
  arrivee: number
  /** Tirs au but ou prolongation. */
  departage: number
  matchsParPause: number
}

export type Critere = 'difference' | 'marques' | 'direct'

/** Un ordre tiré au sort une fois pour toutes. `cle` : une poule, « premiers » ou « deuxiemes ». */
export interface Tirage { cle: string; ordre: string[]; le: Jour }

export interface Tournoi {
  id: string
  slug: string
  nom: string
  sport: Sport
  regles: ReglesSport
  format: FormatTournoi
  publie: boolean
  termine: boolean
  placesMax: number
  joueursParEquipe: number
  remplacantsMax: number
  cloture: Jour
  jours: Jour[]
  terrains: string[]
  pauses: Pauses
  durees: Durees
  points: { victoire: number; nul: number; defaite: number }
  /** Le tirage au sort vient toujours en dernier. */
  criteres: Critere[]
  petiteFinale: boolean
  calendrier: 'aucun' | 'brouillon' | 'publie'
  tirages: Tirage[]
  nomsEffaces: boolean
  /** Augmente à chaque changement : un aperçu trop vieux est refusé. */
  version: number
}

export interface Equipe {
  id: string
  tournoiId: string
  nom: string
  poule: string | null
  /** « poule » : ses matchs de poule ne comptent plus. « apres » : ses adversaires passent sans jouer. */
  abandon: 'poule' | 'apres' | null
}

export interface Joueur {
  id: string
  equipeId: string
  prenom: string
  initiale: string
  classe: string
  /** Il a refusé que son nom s'affiche : il devient « Joueur 4 ». */
  cache: boolean
  /** Remplacé en cours de tournoi : il garde ses buts. */
  retire: boolean
}

/** 0 : aucune pause, 1 : la première, 2 : la deuxième, 3 : les deux. */
export type Libre = 0 | 1 | 2 | 3
export type JourDeSemaine = 'lundi' | 'mardi' | 'jeudi' | 'vendredi'
export type Libres = Record<JourDeSemaine, Libre>

export interface JoueurSaisi { prenom: string; initiale: string; classe: string; cache: boolean }

/** Ce qu'un capitaine envoie. Le premier joueur est le capitaine. */
export interface Dossier { nom: string; joueurs: JoueurSaisi[]; libres: Libres }

/** Dossier privé. Rien n'est public avant la validation du BDE. */
export interface Inscription {
  id: string
  tournoiId: string
  dossier: Dossier
  etat: 'attente' | 'validee' | 'refusee'
  motif: string
  /** Une équipe déjà validée a changé son nom ou ses joueurs. */
  aRevalider: boolean
  equipeId: string | null
  code: string
}

export type Tour = 'poule' | 'huitieme' | 'quart' | 'demie' | 'petite-finale' | 'finale'

/** D'où vient une équipe pas encore connue. */
export type Source =
  | { de: 'poule'; poule: string; rang: number }
  /** Avec 3 poules : les têtes 1, 2 et 3 sont les premiers, la 4 est le meilleur deuxième. */
  | { de: 'tete'; tete: 1 | 2 | 3 | 4 }
  | { de: 'match'; match: string; issue: 'vainqueur' | 'perdant' }

export type Cote = 'a' | 'b'

/** `joueur` vide : but contre son camp. On n'enregistre pas le nom. */
export interface Buteur { cote: Cote; joueur: string | null; n: number }

export interface Match {
  id: string
  tournoiId: string
  numero: number
  tour: Tour
  /** Place dans le tour. Les matchs 0 et 1 mènent au match 0 du tour suivant. */
  position: number
  poule: string | null
  /** Vide : le match attend une date. */
  jour: Jour | null
  pause: NumeroPause
  rang: number
  debut: Heure
  terrain: string
  /** Connue d'avance, ou fixée pour toujours quand le score est enregistré. */
  equipeA: string | null
  equipeB: string | null
  sourceA: Source | null
  sourceB: Source | null
  score: { a: number; b: number } | null
  tirsAuBut: { a: number; b: number } | null
  forfait: Cote | 'double' | null
  buteurs: Buteur[]
  /** Placé à la main : le site ne le déplace plus tout seul. */
  verrouille: boolean
  reporte: boolean
  annule: boolean
  /** Le BDE a gardé cette équipe malgré une correction. */
  decisionBde: boolean
  changeLe: Jour | null
}

export interface Couleur { nom: string; teinte: string }
export interface LigneGuide { taille: string; largeur: number | null; longueur: number | null }

export interface Produit {
  id: string
  nom: string
  prix: Centimes | null
  paiement: 'ecole-directe' | 'sur-place'
  stockMax: number | null
  quantiteMax: number
  /** Listes vides : l'option n'existe pas pour ce produit. */
  couleurs: Couleur[]
  tailles: string[]
  guide: LigneGuide[]
  /** Numéros de fichiers. Vide : des emplacements « Photo 1 » les remplacent. */
  photos: string[]
  /** Un fichier .glb. Vide : la vue 3D reste cachée et rien n'est téléchargé. */
  modele3d: string | null
  /** Options des événements. */
  destinataire: boolean
  mot: boolean
  anonymeOk: boolean
}

export interface Vente {
  id: string
  slug: string
  genre: 'pulls' | 'evenement'
  nom: string
  /** Le début des numéros de commande : « P » donne P-001. */
  lettres: string
  texte: string
  couleur: CouleurEvenement
  motif: 'coeurs' | 'boules' | 'oeufs' | null
  active: boolean
  debut: Jour
  finVente: Jour
  limitePaiement: Jour
  livraison: Jour | null
  /** Comment payer : le chemin sur École Directe, ou le lieu et l'heure au lycée. */
  explication: string
  /** Seulement pour un événement qui a un produit à payer sur École Directe. */
  explicationEcole: string
  /** Numéro de fichier. */
  image: string | null
  produits: Produit[]
}

export type CouleurEvenement = 'rose' | 'rouge' | 'dore' | 'vert' | 'bleu' | 'peche' | 'menthe' | 'lilas'

/* ---------- Commandes : tout ce qui suit est privé ---------- */

export type EtatCommande = 'reservee' | 'payee' | 'commandee' | 'arrivee' | 'remise' | 'annulee'

/** Un mot refusé puis jamais réécrit part sans mot. */
export type EtatMot = 'aucun' | 'a-relire' | 'accepte' | 'a-corriger'

/** `signe: null` : l'élève n'a pas encore choisi. Rien n'est coché d'avance. */
export interface PourSaisie { prenom: string; initiale: string; classe: string; mot: string; signe: boolean | null }
export interface Pour extends PourSaisie { signe: boolean; etatMot: EtatMot; raisonMot: string }

export interface Trace { le: Jour; heure: Heure; qui: 'eleve' | 'bde'; texte: string }

/** Un produit, une taille, une couleur. Deux tailles : deux commandes. */
export interface Commande {
  id: string
  venteId: string
  produitId: string
  numero: string
  /** La fin du lien personnel. Le numéro, lui, n'ouvre rien. */
  secret: string
  le: Jour
  prenom: string
  nom: string
  classe: string
  mail: string
  taille: string
  couleur: string
  quantite: number
  /** Figés à la réservation : un changement de prix ne touche que les suivantes. */
  prix: Centimes
  paiement: Produit['paiement']
  etat: EtatCommande
  raison: string
  note: string
  /** L'élève veut annuler, mais dit que sa famille a déjà payé. */
  veutAnnuler: boolean
  /** Le BDE accepte cette commande même s'il manque de l'argent. */
  acceptee: boolean
  /** Date de la commande au fournisseur. */
  lot: Jour | null
  relanceLe: Jour | null
  confirmeLe: Jour | null
  rembourseLe: Jour | null
  historique: Trace[]
  pour: Pour | null
  /** Numéro imprimé sur l'étiquette. Vide tant qu'elle n'est pas imprimée. */
  etiquette: string
}

export interface CommandeSaisie { prenom: string; nom: string; classe: string; mail: string; taille: string; couleur: string; quantite: number; /** Absent : le premier produit. */ produitId?: string; pour?: PourSaisie | null }

export interface Part { commande: string; montant: Centimes }

/** De l'argent reçu et déjà rangé par le BDE. */
export interface Paiement {
  id: string
  venteId: string
  /** Qui, d'après la liste : nom simplifié et classe. */
  cle: string
  nom: string
  classe: string
  origine: 'liste' | 'main' | 'stand'
  moyen?: 'especes' | 'carte'
  montant: Centimes
  date: Jour | null
  le: Jour
  parts: Part[]
  /** Ce que devient l'argent qui ne règle aucune commande. */
  reste: 'rembourser' | 'double' | 'hors-sujet' | null
  rembourseLe: Jour | null
  /** Il n'est plus dans la dernière liste, mais le BDE le garde. */
  garde: boolean
  illisible: boolean
}

export interface LigneListe { nom: string; classe: string; montant: Centimes | null; brut: string; date: Jour | null }

/** Tout ce que la comptable a envoyé jusqu'ici, additionné. */
export interface ListeRecue {
  le: Jour
  arreteeAu: Jour
  lignes: LigneListe[]
  /** Nom de la liste → élève choisi par le BDE. `null` : aucun élève. */
  liens: Record<string, string | null>
}

export type NomMail = 'reservation' | 'modifiee' | 'relance' | 'paiement' | 'arrivee' | 'annulee' | 'place-reservation' | 'place-relance' | 'place-paiement' | 'mot'
export interface TexteMail { objet: string; texte: string }
export interface Mail extends TexteMail { id: string; venteId: string; commande: string; numero: string; modele: NomMail; a: string; le: Jour; heure: Heure }
