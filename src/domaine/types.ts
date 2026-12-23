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

export interface Produit {
  id: string
  nom: string
  prix: Centimes | null
  paiement: 'ecole-directe' | 'sur-place'
  stockMax: number | null
}

export interface Vente {
  id: string
  slug: string
  genre: 'pulls' | 'evenement'
  nom: string
  texte: string
  couleur: CouleurEvenement
  motif: 'coeurs' | 'boules' | 'oeufs' | null
  active: boolean
  debut: Jour
  finVente: Jour
  limitePaiement: Jour
  livraison: Jour | null
  produits: Produit[]
}

export type CouleurEvenement = 'rose' | 'rouge' | 'dore' | 'vert' | 'bleu' | 'peche' | 'menthe' | 'lilas'
