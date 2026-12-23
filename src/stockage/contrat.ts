import type { Equipe, Jour, Match, Partie, Reglages, Tournoi, Vente } from '../domaine/types.ts'

/*
 * Le contrat entre les pages et le stockage.
 *
 * Les pages demandent des actions. Elles ne savent pas où les données sont rangées :
 * dans le navigateur pour la démo, dans Supabase pour le vrai site. Pour passer de l'un
 * à l'autre, on écrit un deuxième stockage qui respecte ce contrat. Les pages ne bougent pas.
 */

export type Reponse<T> = { ok: true; valeur: T } | { ok: false; motif: 'introuvable' | 'reseau' | 'refuse'; message: string }

export interface TournoiResume extends Tournoi {
  /** Équipes validées et équipes en attente : les deux occupent une place. */
  placesPrises: number
  enAttente: number
  matchsJoues: number
  matchsTotal: number
  champion: string | null
}

export interface MatchAffiche extends Match {
  tournoiNom: string
  tournoiSlug: string
  sport: Tournoi['sport']
  nomA: string
  nomB: string
}

export interface TournoiComplet {
  tournoi: TournoiResume
  equipes: Equipe[]
  matchs: MatchAffiche[]
}

export interface ResumeBde {
  scoresASaisir: number
  matchsAujourdhui: number
  equipesAValider: number
}

export interface Stockage {
  aujourdhui(): Promise<Jour>
  reglages: {
    lire(): Promise<Reponse<Reglages>>
    activerPartie(partie: Partie, active: boolean): Promise<Reponse<null>>
  }
  tournois: {
    lister(): Promise<Reponse<TournoiResume[]>>
    lire(slug: string): Promise<Reponse<TournoiComplet>>
    listerMatchs(): Promise<Reponse<MatchAffiche[]>>
  }
  ventes: {
    /** Seulement ce qu'un élève peut voir aujourd'hui. */
    listerVisibles(): Promise<Reponse<Vente[]>>
    lire(slug: string): Promise<Reponse<Vente>>
  }
  bde: {
    resume(): Promise<Reponse<ResumeBde>>
    listerVentes(): Promise<Reponse<Vente[]>>
    activerVente(id: string, active: boolean): Promise<Reponse<null>>
  }
  /** Prévient quand quelque chose a changé. Renvoie de quoi se désabonner. */
  surChangement(rappel: () => void): () => void
}

/** N'existe que dans la démo. */
export interface OutilsDemo {
  avancerAu(jour: Jour): Promise<Reponse<null>>
  remettreAZero(): Promise<Reponse<null>>
  /** Faux si le navigateur refuse d'enregistrer : tout disparaîtra à la fermeture. */
  enregistrementPossible(): boolean
}
