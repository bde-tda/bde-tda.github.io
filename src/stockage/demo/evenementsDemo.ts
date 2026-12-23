import { clePersonne } from '../../domaine/boutique/noms.ts'
import { resteAPayer } from '../../domaine/boutique/commandes.ts'
import { decaler, erreurDates, erreurProduits, numeroter, pretALivrer } from '../../domaine/boutique/evenements.ts'
import { simplifier } from '../../domaine/tournoi/inscription.ts'
import type { Commande, Vente } from '../../domaine/types.ts'
import type { GestionEvenements, ReglagesEvenement, Reponse } from '../contrat.ts'
import type { BaseDemo } from './base.ts'
import { detacher, encaisser, tracer, type Modifier, type outilsBoutique } from './boutiqueDemo.ts'

const oui = <T>(valeur: T): Reponse<T> => ({ ok: true, valeur })
const fait = oui(null)
const refus = (message: string): Reponse<never> => ({ ok: false, motif: 'refuse', message })
const introuvable = (message: string): Reponse<never> => ({ ok: false, motif: 'introuvable', message })
const espaces = (s: string) => s.replace(/\s+/g, ' ').trim()

const adresseLibre = (base: BaseDemo, r: { nom: string; livraison: string | null }) => {
  const debut = `${simplifier(r.nom).replaceAll(' ', '-') || 'evenement'}-${(r.livraison ?? base.aujourdhui).slice(0, 4)}`
  let slug = debut
  for (let i = 2; base.ventes.some((v) => v.slug === slug); i += 1) slug = `${debut}-${i}`
  return slug
}

/** Range les réglages. Renvoie le message d'erreur, ou les réglages propres. */
function ranger(base: BaseDemo, r: ReglagesEvenement, id: string | null): string | ReglagesEvenement {
  const propre: ReglagesEvenement = {
    ...r, nom: espaces(r.nom), texte: r.texte.trim(), lettres: r.lettres.trim().toUpperCase(), explication: espaces(r.explication), explicationEcole: espaces(r.explicationEcole),
    produits: r.produits.map((p) => ({
      ...p, id: p.id || crypto.randomUUID(), nom: espaces(p.nom), couleurs: p.couleurs.map((c) => ({ ...c, nom: espaces(c.nom) })), tailles: p.tailles.map((t) => espaces(t).toUpperCase()),
      // Un petit mot ou un envoi anonyme n'a de sens que pour quelqu'un d'autre.
      mot: p.destinataire && p.mot, anonymeOk: p.destinataire && p.anonymeOk,
    })),
  }
  if (!propre.nom) return "Il manque le nom de l'événement."
  if (!/^[A-Z]{1,4}$/.test(propre.lettres)) return 'Les lettres des numéros : 1 à 4 lettres sans accent, « SV » par exemple.'
  if (base.ventes.some((v) => v.id !== id && v.lettres === propre.lettres)) return `« ${propre.lettres} » sert déjà à une autre vente. Choisis d'autres lettres.`
  const erreur = erreurDates(propre) || erreurProduits(propre.produits)
  if (erreur) return erreur
  if (!propre.explication && propre.produits.some((p) => p.paiement === 'sur-place')) return 'Écris où et quand payer au BDE : sans ça, le mail ne peut pas partir.'
  if (!propre.explicationEcole && propre.produits.some((p) => p.paiement === 'ecole-directe')) return 'Écris comment payer sur École Directe : sans ça, le mail ne peut pas partir.'
  return propre
}

export function gestionEvenements(modifier: Modifier, o: ReturnType<typeof outilsBoutique>): GestionEvenements {
  const surEvenement = <T>(id: string, action: (base: BaseDemo, v: Vente) => Reponse<T>) => modifier((base) => {
    const v = base.ventes.find((x) => x.id === id && x.genre === 'evenement')
    return v ? action(base, v) : introuvable("Cet événement n'existe plus.")
  })
  const surCommandes = <T>(ids: string[], action: (base: BaseDemo, l: { c: Commande; v: Vente }[]) => Reponse<T>) => modifier((base) => {
    const l = ids.flatMap((id) => {
      const c = base.commandes.find((x) => x.id === id)
      const v = c && base.ventes.find((x) => x.id === c.venteId)
      return c && v ? [{ c, v }] : []
    })
    return l.length === ids.length && l.length > 0 ? action(base, l) : introuvable("Cette commande n'existe plus.")
  })

  return {
    creer: async (r) => modifier((base) => {
      const propre = ranger(base, r, null)
      if (typeof propre === 'string') return refus(propre)
      const v: Vente = { ...propre, id: crypto.randomUUID(), slug: adresseLibre(base, propre), genre: 'evenement', active: false }
      base.ventes.push(v)
      return oui(v.id)
    }),
    dupliquer: async (id, { nom, lettres, livraison }) => surEvenement(id, (base, v) => {
      const propre = ranger(base, { ...structuredClone(v), nom, lettres, ...decaler(v, livraison), produits: v.produits.map((p) => ({ ...structuredClone(p), id: '' })) }, null)
      if (typeof propre === 'string') return refus(propre)
      const copie: Vente = { ...propre, id: crypto.randomUUID(), slug: adresseLibre(base, propre), genre: 'evenement', active: false }
      base.ventes.push(copie)
      if (base.textes[id]) base.textes[copie.id] = structuredClone(base.textes[id])
      return oui(copie.id)
    }),
    regler: async (id, r) => surEvenement(id, (base, v) => {
      const propre = ranger(base, r, id)
      if (typeof propre === 'string') return refus(propre)
      const perdu = v.produits.find((p) => !propre.produits.some((x) => x.id === p.id) && base.commandes.some((c) => c.produitId === p.id && c.venteId === id))
      if (perdu) return refus(`« ${perdu.nom} » a déjà des commandes. Mets son stock à 0 pour ne plus le proposer.`)
      if (propre.lettres !== v.lettres && base.commandes.some((c) => c.venteId === id)) return refus('Des commandes portent déjà les anciennes lettres. Garde-les.')
      Object.assign(v, propre)
      return fait
    }),
    supprimer: async (id) => surEvenement(id, (base, v) => {
      if (base.commandes.some((c) => c.venteId === id)) return refus("Cet événement a des commandes. Supprime d'abord leurs données, une fois la livraison passée.")
      base.ventes = base.ventes.filter((x) => x !== v)
      delete base.textes[id]
      delete base.bilans[id]
      return fait
    }),

    encaisser: async (ids, moyen) => surCommandes(ids, (base, l) => {
      if (l.some(({ c }) => c.etat !== 'reservee' || c.paiement !== 'sur-place')) return refus('Une de ces commandes est déjà payée ou annulée. Relis la fiche.')
      const texte = moyen === 'carte' ? 'au stand, carte' : 'au stand, espèces'
      let total = 0
      for (const { c, v } of l) {
        const montant = resteAPayer(c, base.paiements)
        total += montant
        encaisser(base, { venteId: v.id, cle: clePersonne(`${c.nom} ${c.prenom}`, c.classe), nom: `${c.prenom} ${c.nom}`, classe: c.classe, origine: 'stand', moyen, montant, date: base.aujourdhui, parts: [{ commande: c.id, montant }], reste: null, illisible: false }, texte)
        o.poster(base, v, c, 'place-paiement')
      }
      return oui(total)
    }),
    defaire: async (ids) => surCommandes(ids, (base, l) => {
      if (l.some(({ c }) => c.etat !== 'payee')) return refus('Trop tard : ouvre la commande pour la corriger.')
      for (const { c } of l) {
        detacher(base, c)
        c.etat = 'reservee'
        c.confirmeLe = null
        tracer(base, c, 'bde', 'Paiement annulé : noté par erreur')
        // Sur le vrai site, ce mail attendra une minute avant de partir : le temps de se corriger.
        const i = base.mails.findIndex((m) => m.commande === c.id && m.modele === 'place-paiement')
        if (i >= 0) base.mails.splice(i, 1)
      }
      return fait
    }),
    relireMot: async (id, motLu, raison) => surCommandes([id], (base, [x]) => {
      const { c, v } = x!
      if (!c.pour || !c.pour.mot || c.pour.mot !== motLu || c.etat === 'annulee') return refus('Ce mot a changé entre-temps. Relis la liste.')
      if (c.etiquette) return refus("L'étiquette est déjà imprimée.")
      const texte = espaces(raison).replace(/[.\s]+$/, '').slice(0, 140)
      if (!texte) {
        c.pour.etatMot = 'accepte'
        c.pour.raisonMot = ''
        tracer(base, c, 'bde', 'Petit mot accepté')
        return fait
      }
      c.pour.etatMot = 'a-corriger'
      c.pour.raisonMot = texte
      tracer(base, c, 'bde', `Petit mot à corriger : ${texte}`)
      o.poster(base, v, c, 'mot', { raison: texte })
      return fait
    }),
    voirAcheteur: async (id) => surCommandes([id], (base, [x]) => {
      const { c } = x!
      if (c.pour && !c.pour.signe) tracer(base, c, 'bde', "A regardé qui envoie (envoi anonyme)")
      return oui(`${c.prenom} ${c.nom}, ${c.classe}`)
    }),
    preparerEtiquettes: async (id) => surEvenement(id, (base, v) => {
      const siennes = base.commandes.filter((c) => c.venteId === id)
      const nouvelles = siennes.filter((c) => !c.etiquette && pretALivrer(c, v, base.aujourdhui))
      if (nouvelles.length === 0) return refus('Aucune nouvelle étiquette à imprimer.')
      numeroter(nouvelles, siennes)
      nouvelles.forEach((c) => tracer(base, c, 'bde', `Étiquette ${c.etiquette} imprimée`))
      return oui(nouvelles.map((c) => c.id))
    }),
    livrer: async (ids) => surCommandes(ids, (base, l) => {
      if (l.some(({ c, v }) => !pretALivrer(c, v, base.aujourdhui))) return refus("Une de ces commandes n'est pas prête à livrer. Relis la liste.")
      for (const { c } of l) {
        c.etat = 'remise'
        tracer(base, c, 'bde', 'Livré')
      }
      return oui(l.length)
    }),
  }
}
