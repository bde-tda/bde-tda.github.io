import { etatMatch, vainqueur, venteVisible } from '../../domaine/etats.ts'
import type { Match, Place } from '../../domaine/types.ts'
import type { MatchAffiche, OutilsDemo, Reponse, Stockage, TournoiResume } from '../contrat.ts'
import { VERSION, type BaseDemo } from './base.ts'
import { creerExemples } from './exemples.ts'

const CLE = 'site-bde:demo'

/** La partie de localStorage dont on a besoin. Les tests en fournissent une fausse. */
export type Casier = Pick<Storage, 'getItem' | 'setItem'>

const oui = <T>(valeur: T): Reponse<T> => ({ ok: true, valeur })
const introuvable = (message: string): Reponse<never> => ({ ok: false, motif: 'introuvable', message })

export function creerStockageDemo(casier: Casier | null): Stockage & { demo: OutilsDemo; relire(): void } {
  const abonnes = new Set<() => void>()
  const prevenir = () => abonnes.forEach((rappel) => rappel())
  let enregistre = casier !== null
  let memoire: BaseDemo | null = null

  function lire(): BaseDemo {
    if (casier && enregistre) {
      try {
        const brut = casier.getItem(CLE)
        const base = brut ? (JSON.parse(brut) as BaseDemo) : null
        // Anciens exemples ou données abîmées : on recharge, on n'affiche jamais une page cassée.
        if (base?.version === VERSION && Array.isArray(base.matchs)) return base
      } catch {
        /* données illisibles : on repart des exemples */
      }
    }
    memoire ??= creerExemples()
    return structuredClone(memoire)
  }

  function ecrire(base: BaseDemo) {
    memoire = base
    if (casier) {
      try {
        casier.setItem(CLE, JSON.stringify(base))
        enregistre = true
      } catch {
        enregistre = false
      }
    }
    prevenir()
  }

  /** Relit, modifie, écrit d'un seul coup. */
  function modifier(action: (base: BaseDemo) => Reponse<null>): Reponse<null> {
    const base = lire()
    const reponse = action(base)
    if (reponse.ok) ecrire(base)
    return reponse
  }

  const nom = (base: BaseDemo, p: Place) => ('attente' in p ? p.attente : (base.equipes.find((e) => e.id === p.equipeId)?.nom ?? 'Équipe retirée'))

  function matchsAffiches(base: BaseDemo, tournoiId?: string): MatchAffiche[] {
    return base.matchs
      .filter((m) => tournoiId === undefined || m.tournoiId === tournoiId)
      .flatMap((m: Match) => {
        const t = base.tournois.find((x) => x.id === m.tournoiId)
        return t?.publie ? [{ ...m, tournoiNom: t.nom, tournoiSlug: t.slug, sport: t.sport, nomA: nom(base, m.a), nomB: nom(base, m.b) }] : []
      })
      .toSorted((x, y) => `${x.jour}${x.debut}`.localeCompare(`${y.jour}${y.debut}`))
  }

  function resumes(base: BaseDemo): TournoiResume[] {
    return base.tournois
      .filter((t) => t.publie)
      .map((t) => {
        const matchs = matchsAffiches(base, t.id)
        const dossiers = base.inscriptions.filter((i) => i.tournoiId === t.id)
        const finale = matchs.find((m) => m.tour === 'finale')
        const gagnant = finale && vainqueur(finale)
        return {
          ...t,
          placesPrises: dossiers.filter((i) => i.etat !== 'refusee').length,
          enAttente: dossiers.filter((i) => i.etat === 'attente').length,
          matchsJoues: matchs.filter((m) => m.score).length,
          matchsTotal: matchs.length,
          champion: finale && gagnant ? (gagnant === 'a' ? finale.nomA : finale.nomB) : null,
        }
      })
  }

  return {
    aujourdhui: async () => lire().aujourdhui,
    reglages: {
      lire: async () => oui(lire().reglages),
      activerPartie: async (partie, active) =>
        modifier((base) => {
          base.reglages.parties[partie] = active
          return oui(null)
        }),
    },
    tournois: {
      lister: async () => {
        const base = lire()
        return oui(base.reglages.parties.tournois ? resumes(base) : [])
      },
      lire: async (slug) => {
        const base = lire()
        const tournoi = base.reglages.parties.tournois ? resumes(base).find((t) => t.slug === slug) : undefined
        if (!tournoi) return introuvable("Ce tournoi n'existe pas.")
        return oui({ tournoi, equipes: base.equipes.filter((e) => e.tournoiId === tournoi.id), matchs: matchsAffiches(base, tournoi.id) })
      },
      listerMatchs: async () => {
        const base = lire()
        return oui(base.reglages.parties.tournois ? matchsAffiches(base) : [])
      },
    },
    ventes: {
      listerVisibles: async () => {
        const base = lire()
        return oui(base.ventes.filter((v) => venteVisible(v, base.reglages, base.aujourdhui)))
      },
      lire: async (slug) => {
        const base = lire()
        const vente = base.ventes.find((v) => v.slug === slug && venteVisible(v, base.reglages, base.aujourdhui))
        return vente ? oui(vente) : introuvable("Cette vente n'est pas ouverte.")
      },
    },
    bde: {
      resume: async () => {
        const base = lire()
        const etats = matchsAffiches(base).map((m) => etatMatch(m, base.aujourdhui))
        return oui({
          scoresASaisir: etats.filter((e) => e === 'score-attendu').length,
          matchsAujourdhui: etats.filter((e) => e === 'aujourdhui').length,
          equipesAValider: base.inscriptions.filter((i) => i.etat === 'attente').length,
        })
      },
      listerVentes: async () => oui(lire().ventes),
      activerVente: async (id, active) =>
        modifier((base) => {
          const vente = base.ventes.find((v) => v.id === id)
          if (!vente) return introuvable("Cette vente n'existe plus.")
          vente.active = active
          return oui(null)
        }),
    },
    surChangement(rappel) {
      abonnes.add(rappel)
      return () => abonnes.delete(rappel)
    },
    relire: prevenir,
    demo: {
      avancerAu: async (jour) =>
        modifier((base) => {
          if (jour <= base.aujourdhui) return { ok: false, motif: 'refuse', message: 'On ne peut qu’avancer. Pour revenir, remets la démo à zéro.' }
          base.aujourdhui = jour
          return oui(null)
        }),
      remettreAZero: async () => {
        ecrire(creerExemples())
        return oui(null)
      },
      enregistrementPossible: () => enregistre,
    },
  }
}

/** Certains navigateurs bloquent localStorage : la démo marche alors en mémoire. */
export function casierDuNavigateur(): Casier | null {
  try {
    const essai = `${CLE}:essai`
    localStorage.setItem(essai, '1')
    localStorage.removeItem(essai)
    return localStorage
  } catch {
    return null
  }
}

export const estLaCleDemo = (cle: string | null) => cle === null || cle === CLE
