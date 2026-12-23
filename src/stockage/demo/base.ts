import type { Equipe, Inscription, Jour, Match, Reglages, Tournoi, Vente } from '../../domaine/types.ts'

export interface BaseDemo {
  version: number
  aujourdhui: Jour
  reglages: Reglages
  tournois: Tournoi[]
  equipes: Equipe[]
  inscriptions: Inscription[]
  matchs: Match[]
  ventes: Vente[]
}

/** À augmenter dès que les exemples ou la forme des données changent : les exemples sont alors rechargés. */
export const VERSION = 3
