import type { Commande, Equipe, Inscription, Joueur, Jour, ListeRecue, Mail, Match, Membre, NomMail, Paiement, Reglages, TexteMail, Tournoi, Vente } from '../../domaine/types.ts'

/** De quoi annuler le dernier changement de calendrier. */
export interface AncienCalendrier {
  reglages: Pick<Tournoi, 'jours' | 'pauses' | 'durees'>
  matchs: Pick<Match, 'id' | 'jour' | 'pause' | 'rang' | 'debut' | 'terrain' | 'verrouille' | 'reporte' | 'changeLe'>[]
}

export interface BaseDemo {
  version: number
  aujourdhui: Jour
  reglages: Reglages
  membres: Membre[]
  tournois: Tournoi[]
  equipes: Equipe[]
  joueurs: Joueur[]
  inscriptions: Inscription[]
  matchs: Match[]
  anciens: Record<string, AncienCalendrier>
  ventes: Vente[]
  commandes: Commande[]
  paiements: Paiement[]
  /** Par vente. */
  listes: Record<string, ListeRecue>
  /** Seulement les mails que le BDE a réécrits. */
  textes: Record<string, Partial<Record<NomMail, TexteMail>>>
  mails: Mail[]
  bilans: Record<string, { le: Jour; commandes: number; articles: number; paye: number }>
  /** Les réservations faites pendant la démo : la fausse liste fait comme si leur famille avait payé. */
  enDirect: string[]
}

/** À augmenter dès que les exemples ou la forme des données changent : les exemples sont alors rechargés. */
export const VERSION = 8
