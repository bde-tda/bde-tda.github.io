import type { Changement, PlacePossible, Solution } from '../domaine/tournoi/calendrier.ts'
import type { Ligne } from '../domaine/tournoi/classement.ts'
import type { SaisieScore } from '../domaine/tournoi/statistiques.ts'
import type { Dossier, Inscription, Jour, Match, Partie, Reglages, ReglesSport, Tournoi, Vente } from '../domaine/types.ts'

/*
 * Le contrat entre les pages et le stockage.
 *
 * Les pages demandent des actions. Elles ne savent pas où les données sont rangées :
 * dans le navigateur pour la démo, dans Supabase pour le vrai site. Pour passer de l'un
 * à l'autre, on écrit un deuxième stockage qui respecte ce contrat. Les pages ne bougent pas.
 *
 * Tout ce qui est dans `bde` est réservé aux membres du BDE. Le reste est public :
 * on n'y met jamais un dossier, une pause libre, un code ou le nom d'un joueur qui refuse l'affichage.
 */

export type Motif = 'introuvable' | 'reseau' | 'refuse' | 'complet' | 'perime'
export type Reponse<T> = { ok: true; valeur: T } | { ok: false; motif: Motif; message: string }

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
  regles: ReglesSport
  /** « Poule A », « Demi-finale 1 » */
  titre: string
  /** L'équipe connue, ou null tant qu'on l'attend. */
  idA: string | null
  idB: string | null
  nomA: string
  nomB: string
  /** Une équipe a abandonné : l'autre passe sans jouer. */
  sansJouer: boolean
  /** « Noé B. (2) » */
  buteursA: string[]
  buteursB: string[]
  horaireChange: boolean
}

export interface EquipePublique { id: string; nom: string; poule: string | null; abandon: boolean }
/** `nom` est déjà « Joueur 4 » si l'élève refuse l'affichage. */
export interface JoueurPublic { id: string; equipeId: string; nom: string; classe: string; retire: boolean }
export interface ClassementAffiche { poule: string; fini: boolean; lignes: (Ligne & { nom: string })[] }
export interface LigneStat { nom: string; equipe: string; total: number; matchs: number; rang: number }

export interface TournoiComplet {
  tournoi: TournoiResume
  equipes: EquipePublique[]
  matchs: MatchAffiche[]
  classements: ClassementAffiche[]
  stats: { buteurs: LigneStat[]; attaque: LigneStat[]; defense: LigneStat[]; aAttendre: string[]; attribues: number; total: number }
}

export interface PageEquipe { tournoi: TournoiResume; equipe: EquipePublique; joueurs: JoueurPublic[]; matchs: MatchAffiche[]; rang: number | null }

/** Ce que voit un capitaine avec son code. */
export interface MonEquipe {
  tournoi: TournoiResume
  dossier: Dossier
  code: string
  etat: Inscription['etat']
  motif: string
  aRevalider: boolean
  modifiable: boolean
  equipeId: string | null
  matchs: MatchAffiche[]
}

export type ReglagesTournoi = Pick<
  Tournoi,
  'nom' | 'sport' | 'regles' | 'format' | 'placesMax' | 'joueursParEquipe' | 'remplacantsMax' | 'cloture' | 'jours' | 'terrains' | 'pauses' | 'durees' | 'points' | 'criteres' | 'petiteFinale'
>

export type Alerte = { texte: string; tournoiId: string; tournoiNom: string } & (
  | { genre: 'tirage'; cle: string }
  | { genre: 'a-placer' | 'indisponible'; match: string }
)

export interface TournoiBde extends TournoiComplet {
  inscriptions: Inscription[]
  alertes: Alerte[]
  /** « Annuler le dernier changement » est possible. */
  annulable: boolean
  /** Les terrains déjà utilisés par un tournoi. */
  terrainsConnus: string[]
}

export interface LigneApercu { match: string; titre: string; equipes: string; avant: string; apres: string; genre: 'heure' | 'jour' | 'sans-place' }

export interface Apercu {
  version: number
  resume: string
  lignes: LigneApercu[]
  problemes: { titre: string; raison: string }[]
  solutions: Solution[]
  /** À copier pour prévenir les équipes. */
  message: string
}

export interface FeuilleMatch {
  match: MatchAffiche
  tournoi: Tournoi
  /** Vrais prénoms : l'écran est réservé au BDE. */
  joueursA: JoueurPublic[]
  joueursB: JoueurPublic[]
}

/** Que faire si une correction change la suite du tournoi ? */
export type Suite = 'verifier' | 'confirmer' | 'garder' | 'rejouer'
export type ResultatScore =
  | { etat: 'enregistre'; effets: string[] }
  /** La suite n'est pas jouée : il suffit de confirmer. */
  | { etat: 'a-confirmer'; effets: string[] }
  /** La suite est déjà jouée : le BDE choisit. */
  | { etat: 'bloque'; effets: string[] }

export interface ResumeBde {
  aSaisir: MatchAffiche[]
  duJour: MatchAffiche[]
  aValider: { id: string; tournoiId: string; tournoiNom: string; nom: string }[]
  alertes: Alerte[]
}

export interface GestionTournois {
  /** Tous les tournois, brouillons compris. */
  lister(): Promise<Reponse<TournoiResume[]>>
  lire(id: string): Promise<Reponse<TournoiBde>>
  creer(r: ReglagesTournoi): Promise<Reponse<string>>
  modifier(id: string, r: ReglagesTournoi): Promise<Reponse<null>>
  publier(id: string): Promise<Reponse<null>>
  supprimer(id: string): Promise<Reponse<null>>
  /** Retire tous les noms d'élèves. Les équipes et les scores restent. */
  effacerNoms(id: string): Promise<Reponse<null>>

  deciderEquipe(inscription: string, etat: 'validee' | 'refusee', motif?: string): Promise<Reponse<null>>
  ajouterEquipe(tournoi: string, d: Dossier): Promise<Reponse<string>>
  modifierEquipe(inscription: string, d: Dossier): Promise<Reponse<null>>
  nouveauCode(inscription: string): Promise<Reponse<string>>
  abandonner(equipe: string): Promise<Reponse<null>>

  genererCalendrier(id: string): Promise<Reponse<null>>
  publierCalendrier(id: string): Promise<Reponse<null>>
  apercu(id: string, c: Changement, inclureAujourdhui: boolean): Promise<Reponse<Apercu>>
  confirmer(id: string, c: Changement, inclureAujourdhui: boolean, version: number): Promise<Reponse<null>>
  annulerChangement(id: string): Promise<Reponse<null>>
  placesPour(match: string): Promise<Reponse<(PlacePossible & { avec: string })[]>>
  deplacer(match: string, p: PlacePossible): Promise<Reponse<null>>
  deverrouiller(match: string): Promise<Reponse<null>>
  reporter(match: string): Promise<Reponse<null>>
  annulerMatch(match: string): Promise<Reponse<null>>
  /** Pluie : retire la date de tous les matchs du jour pas encore joués. Renvoie les tournois touchés. */
  reporterMidi(): Promise<Reponse<{ id: string; nom: string; matchs: number }[]>>

  lireMatch(match: string): Promise<Reponse<FeuilleMatch>>
  /** Une saisie vide efface le score. */
  enregistrerScore(match: string, s: SaisieScore | null, suite: Suite): Promise<Reponse<ResultatScore>>
  tirerAuSort(id: string, cle: string): Promise<Reponse<string[]>>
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
    lireEquipe(slug: string, equipe: string): Promise<Reponse<PageEquipe>>
    listerMatchs(): Promise<Reponse<MatchAffiche[]>>
    /** `piege` : un champ invisible. S'il est rempli, c'est un robot. Renvoie le code du capitaine. */
    inscrire(slug: string, d: Dossier, piege: string): Promise<Reponse<string>>
    ouvrirDossier(code: string): Promise<Reponse<MonEquipe>>
    modifierDossier(code: string, d: Dossier): Promise<Reponse<null>>
    retirerDossier(code: string): Promise<Reponse<null>>
  }
  ventes: {
    /** Seulement ce qu'un élève peut voir aujourd'hui. */
    listerVisibles(): Promise<Reponse<Vente[]>>
    lire(slug: string): Promise<Reponse<Vente>>
  }
  bde: {
    resume(): Promise<Reponse<ResumeBde>>
    tournois: GestionTournois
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
  /** Une équipe inventée, pour essayer l'inscription sans vrais noms. */
  exempleDossier(t: Tournoi): Dossier
  /** Joue au hasard les matchs passés ou du jour qui n'ont pas de score. Renvoie leur nombre. */
  inventerScores(): Promise<Reponse<number>>
  /** Faux si le navigateur refuse d'enregistrer : tout disparaîtra à la fermeture. */
  enregistrementPossible(): boolean
}
