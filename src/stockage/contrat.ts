import type { Changement, PlacePossible, Solution } from '../domaine/tournoi/calendrier.ts'
import type { Ligne } from '../domaine/tournoi/classement.ts'
import type { SaisieScore } from '../domaine/tournoi/statistiques.ts'
import type { Resume, Remboursement } from '../domaine/boutique/commandes.ts'
import type { Comparaison } from '../domaine/boutique/comparer.ts'
import type { PourSaisie, Commande, CommandeSaisie, Dossier, Inscription, Jour, LigneListe, Mail, Match, Membre, NomMail, Paiement, Partie, Produit, Reglages, ReglesSport, TexteMail, TextesSite, Tournoi, Vente } from '../domaine/types.ts'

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
  /** Ce qui attend le BDE dans les ventes. */
  ventes: { venteId: string; nom: string; texte: string; onglet: string }[]
}

/** Ce que voit un élève avec son lien personnel. Sa commande, et rien d'autre. */
export interface MaCommande {
  vente: Vente
  commande: Pick<Commande, 'pour' | 'paiement' | 'etiquette' | 'numero' | 'prenom' | 'mail' | 'taille' | 'couleur' | 'quantite' | 'etat' | 'raison' | 'veutAnnuler' | 'secret'>
  produit: Produit
  montant: number
  reste: number
  modifiable: boolean
  /** Le BDE a refusé le petit mot, et on peut encore le réécrire. */
  motCorrigeable: boolean
  /** « Camille D., TX » : ce qui s'imprime si l'envoi est signé. */
  signature: string
  /** Le dernier mail « Pull arrivé » : où et quand venir. */
  retrait: string
}

export type ReglagesVente = Pick<Vente, 'nom' | 'texte' | 'debut' | 'finVente' | 'limitePaiement' | 'explication'> &
  Pick<Produit, 'prix' | 'couleurs' | 'tailles' | 'quantiteMax' | 'guide' | 'photos' | 'modele3d'>

export interface VenteBde {
  vente: Vente
  commandes: Commande[]
  paiements: Paiement[]
  resume: Resume
  liste: { le: Jour; arreteeAu: Jour; lignes: LigneListe[] } | null
  /** Vide tant qu'aucune liste n'a été importée. */
  comparaison: Comparaison | null
  remboursements: Remboursement[]
  textes: Record<NomMail, TexteMail>
  /** Ce qui reste quand les données personnelles sont effacées. */
  bilan: { le: Jour; commandes: number; articles: number; paye: number } | null
}

/** Ce que voit un élève : la vente, et ce qu'il reste de chaque produit (`null` : pas de limite). */
export type VentePublique = Vente & { restant: Record<string, number | null> }

export type ReglagesEvenement = Pick<Vente, 'nom' | 'lettres' | 'texte' | 'couleur' | 'motif' | 'image' | 'debut' | 'finVente' | 'limitePaiement' | 'livraison' | 'explication' | 'explicationEcole' | 'produits'>

/** Ce qui n'existe que pour les événements. Le reste passe par `GestionVentes`. */
export interface GestionEvenements {
  creer(r: ReglagesEvenement): Promise<Reponse<string>>
  /** Copie les textes, les produits et les réglages. Jamais les commandes. La copie est toujours coupée. */
  dupliquer(id: string, o: { nom: string; lettres: string; livraison: Jour }): Promise<Reponse<string>>
  regler(id: string, r: ReglagesEvenement): Promise<Reponse<null>>
  /** Seulement s'il n'y a aucune commande. */
  supprimer(id: string): Promise<Reponse<null>>
  /** Au stand : ces commandes viennent d'être payées. */
  encaisser(commandes: string[], moyen: 'especes' | 'carte'): Promise<Reponse<number>>
  /** Annule un paiement noté par erreur, tout de suite après. */
  defaire(commandes: string[]): Promise<Reponse<null>>
  /** `motLu` : le texte que le BDE avait sous les yeux, pour ne jamais accepter un mot changé entre-temps. `refus` vide : le mot est accepté. Sinon l'acheteur reçoit la raison. */
  relireMot(commande: string, motLu: string, refus: string): Promise<Reponse<null>>
  /** Qui envoie ? La demande s'écrit dans l'historique. */
  voirAcheteur(commande: string): Promise<Reponse<string>>
  /** Numérote les étiquettes prêtes. Renvoie les nouvelles. */
  preparerEtiquettes(id: string): Promise<Reponse<string[]>>
  livrer(commandes: string[]): Promise<Reponse<number>>
}

export interface Envoi { envoyes: number; sansAdresse: number }

export interface GestionVentes {
  lire(id: string): Promise<Reponse<VenteBde>>
  regler(id: string, r: ReglagesVente): Promise<Reponse<null>>
  ecrireMail(id: string, modele: NomMail, t: TexteMail | null): Promise<Reponse<null>>
  /** Photo ou modèle 3D. Renvoie son numéro. */
  ajouterFichier(f: Blob): Promise<Reponse<string>>

  /** `pour` : la personne de la liste qui a payé sans réserver. */
  ajouterCommande(id: string, s: CommandeSaisie, pour?: string): Promise<Reponse<string>>
  noter(commande: string, note: string): Promise<Reponse<null>>
  payerALaMain(commande: string, note: string): Promise<Reponse<null>>
  reculer(commande: string): Promise<Reponse<null>>
  annuler(commande: string, raison: string): Promise<Reponse<null>>
  retablir(commande: string): Promise<Reponse<null>>
  garder(commande: string): Promise<Reponse<null>>

  importer(id: string, lignes: LigneListe[], o: { arreteeAu: Jour; complete: boolean }): Promise<Reponse<null>>
  /** Passe en « payée » les cas sûrs choisis. Renvoie le nombre de commandes. */
  validerSurs(id: string, cles: string[]): Promise<Reponse<number>>
  /** `reponse` : une des réponses proposées par la comparaison. */
  trancher(id: string, cle: string, reponse: string): Promise<Reponse<null>>
  /** Relie une ligne de la liste à un élève choisi à la main. */
  relier(id: string, cle: string, commande: string): Promise<Reponse<null>>

  envoyer(id: string, modele: 'relance' | 'paiement', commandes: string[]): Promise<Reponse<Envoi>>
  annulerImpayees(id: string, confirme: boolean): Promise<Reponse<number>>
  commanderAuFournisseur(id: string): Promise<Reponse<number>>
  arriver(id: string, o: { lieu: string; quand: string }): Promise<Reponse<Envoi>>
  remettre(commande: string): Promise<Reponse<null>>
  rembourser(id: string): Promise<Reponse<null>>
  effacerDonnees(id: string): Promise<Reponse<null>>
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
    regler(textes: TextesSite): Promise<Reponse<null>>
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
    lire(slug: string): Promise<Reponse<VentePublique>>
    /** `piege` : un champ invisible, pour les robots. Renvoie la commande et son lien secret. */
    reserver(slug: string, s: CommandeSaisie, piege: string): Promise<Reponse<{ secret: string; numero: string }>>
    ouvrirCommande(secret: string): Promise<Reponse<MaCommande>>
    modifierCommande(secret: string, taille: string, couleur: string): Promise<Reponse<null>>
    /** Change la personne qui reçoit, le petit mot, anonyme ou signé. */
    modifierPour(secret: string, pour: PourSaisie): Promise<Reponse<null>>
    /** Si la famille a déjà payé, rien n'est annulé : le BDE reçoit la demande. */
    annulerCommande(secret: string, dejaPaye: boolean): Promise<Reponse<null>>
    /** L'adresse d'une photo ou d'un modèle 3D. */
    adresseFichier(id: string): Promise<string | null>
  }
  bde: {
    resume(): Promise<Reponse<ResumeBde>>
    tournois: GestionTournois
    ventes: GestionVentes
    evenements: GestionEvenements
    listerVentes(): Promise<Reponse<Vente[]>>
    activerVente(id: string, active: boolean): Promise<Reponse<null>>
    /** Qui peut ouvrir l'espace BDE. Dans la démo, la liste ne bloque personne. */
    membres: {
      lister(): Promise<Reponse<Membre[]>>
      ajouter(m: Omit<Membre, 'id'>): Promise<Reponse<null>>
      retirer(id: string): Promise<Reponse<null>>
    }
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
  /** Une commande inventée, pour essayer sans vrais noms. */
  exempleCommande(): Pick<CommandeSaisie, 'prenom' | 'nom' | 'classe' | 'mail'>
  /** Une fausse liste de la comptable (CSV). Elle contient aussi les réservations faites pendant la démo. */
  fausseListe(vente?: string): string
  /** Une personne inventée et un petit mot. */
  exemplePour(): PourSaisie
  /** Les mails qui seraient partis, du plus récent au plus ancien. */
  boiteDEnvoi(): Promise<Reponse<Mail[]>>
  /** Faux si le navigateur refuse d'enregistrer : tout disparaîtra à la fermeture. */
  enregistrementPossible(): boolean
}
