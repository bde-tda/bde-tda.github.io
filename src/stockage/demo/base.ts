import type { Equipe, Inscription, Joueur, Jour, Match, Reglages, Tournoi, Vente } from '../../domaine/types.ts'

/** De quoi annuler le dernier changement de calendrier. */
export interface AncienCalendrier {
  reglages: Pick<Tournoi, 'jours' | 'pauses' | 'durees'>
  matchs: Pick<Match, 'id' | 'jour' | 'pause' | 'rang' | 'debut' | 'terrain' | 'verrouille' | 'reporte' | 'changeLe'>[]
}

export interface BaseDemo {
  version: number
  aujourdhui: Jour
  reglages: Reglages
  tournois: Tournoi[]
  equipes: Equipe[]
  joueurs: Joueur[]
  inscriptions: Inscription[]
  matchs: Match[]
  anciens: Record<string, AncienCalendrier>
  ventes: Vente[]
}

/** À augmenter dès que les exemples ou la forme des données changent : les exemples sont alors rechargés. */
export const VERSION = 4
