import { erreurMembre, erreurTextes, rangerMembre, rangerTextes } from '../../domaine/reglages.ts'
import type { OutilsDemo, Reponse, Stockage } from '../contrat.ts'
import { VERSION, type BaseDemo } from './base.ts'
import { gestionVentes, outilsBoutique, resumeVentes, ventesPubliques } from './boutiqueDemo.ts'
import { creerExemples, elevesInventes } from './exemples.ts'
import { gestionEvenements } from './evenementsDemo.ts'
import { exempleCommande, exemplePour, fausseListe } from './exemplesBoutique.ts'
import { viderFichiers } from './fichiers.ts'
import { gestionTournois, inventerScores, resumeBde, tournoisPublics } from './tournoisDemo.ts'

const CLE = 'site-bde:demo'

/** La partie de localStorage dont on a besoin. Les tests en fournissent une fausse. */
export type Casier = Pick<Storage, 'getItem' | 'setItem'>

const oui = <T>(valeur: T): Reponse<T> => ({ ok: true, valeur })
const refus = (message: string): Reponse<never> => ({ ok: false, motif: 'refuse', message })
const introuvable = (message: string): Reponse<never> => ({ ok: false, motif: 'introuvable', message })

/** `adresseSite` : pour écrire les liens personnels dans les mails. */
export function creerStockageDemo(casier: Casier | null, adresseSite = 'https://exemple.fr/'): Stockage & { demo: OutilsDemo; relire(): void } {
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
  function modifier<T>(action: (base: BaseDemo) => Reponse<T>): Reponse<T> {
    const base = lire()
    const reponse = action(base)
    if (reponse.ok) ecrire(base)
    return reponse
  }

  const outils = outilsBoutique(adresseSite)

  return {
    aujourdhui: async () => lire().aujourdhui,
    reglages: {
      lire: async () => oui(lire().reglages),
      activerPartie: async (partie, active) =>
        modifier((base) => {
          base.reglages.parties[partie] = active
          return oui(null)
        }),
      regler: async (textes) =>
        modifier((base) => {
          const propre = rangerTextes(textes)
          const erreur = erreurTextes(propre)
          if (erreur) return refus(erreur)
          Object.assign(base.reglages, propre)
          return oui(null)
        }),
    },
    tournois: tournoisPublics(lire, modifier),
    ventes: ventesPubliques(lire, modifier, outils),
    bde: {
      resume: async () => {
        const base = lire()
        return oui({ ...resumeBde(base), ventes: resumeVentes(base) })
      },
      tournois: gestionTournois(lire, modifier),
      ventes: gestionVentes(lire, modifier, outils),
      evenements: gestionEvenements(modifier, outils),
      listerVentes: async () => oui(lire().ventes),
      activerVente: async (id, active) =>
        modifier((base) => {
          const vente = base.ventes.find((v) => v.id === id)
          if (!vente) return introuvable("Cette vente n'existe plus.")
          vente.active = active
          return oui(null)
        }),
      membres: {
        lister: async () => oui(lire().membres),
        ajouter: async (m) =>
          modifier((base) => {
            const propre = rangerMembre(m)
            const erreur = erreurMembre(propre, base.membres)
            if (erreur) return refus(erreur)
            base.membres.push({ ...propre, id: crypto.randomUUID() })
            return oui(null)
          }),
        retirer: async (id) =>
          modifier((base) => {
            if (base.membres.length <= 2) return refus("Garde au moins deux personnes. Sinon, si l'une part, plus personne ne peut ouvrir l'espace BDE.")
            base.membres = base.membres.filter((m) => m.id !== id)
            return oui(null)
          }),
      },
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
        await viderFichiers()
        ecrire(creerExemples())
        return oui(null)
      },
      exempleDossier: (t) => ({
        nom: 'Les Quinze-Vingts',
        joueurs: elevesInventes(210, t.joueursParEquipe),
        libres: { lundi: 3, mardi: 3, jeudi: 1, vendredi: 3 },
      }),
      inventerScores: async () => modifier((base) => oui(inventerScores(base))),
      exempleCommande: () => exempleCommande(lire()),
      fausseListe: (vente) => fausseListe(lire(), vente),
      exemplePour: () => exemplePour(lire()),
      boiteDEnvoi: async () => oui(lire().mails),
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
