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
}

export type Sport = 'foot' | 'basket'
export type FormatTournoi = 'poules' | 'elimination'

export interface Tournoi {
  id: string
  slug: string
  nom: string
  sport: Sport
  format: FormatTournoi
  publie: boolean
  termine: boolean
  placesMax: number
  joueursParEquipe: number
  remplacantsMax: number
  cloture: Jour
  jours: Jour[]
}

export interface Equipe {
  id: string
  tournoiId: string
  nom: string
  poule: string | null
}

/** Dossier privé envoyé par un capitaine, avant la validation du BDE. */
export interface Inscription {
  id: string
  tournoiId: string
  nomDemande: string
  etat: 'attente' | 'validee' | 'refusee'
  equipeId: string | null
}

export type Tour = 'poule' | 'quart' | 'demie' | 'petite-finale' | 'finale'

/** Une place dans un match : une équipe connue, ou une place à remplir (« 1er de la poule A »). */
export type Place = { equipeId: string } | { attente: string }

export interface Match {
  id: string
  tournoiId: string
  numero: number
  tour: Tour
  poule: string | null
  jour: Jour
  pause: 1 | 2
  debut: Heure
  terrain: string
  a: Place
  b: Place
  score: { a: number; b: number } | null
  tirsAuBut: { a: number; b: number } | null
  forfait: 'a' | 'b' | null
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
