import { cleEleve, clePersonne } from '../../domaine/boutique/noms.ts'
import { dejaPaye, erreurSaisie, modifiable, montantDe, numeroSuivant, rangerSaisie, remboursements, resteAPayer, reservationsOuvertes, resumer } from '../../domaine/boutique/commandes.ts'
import { comparer, type Cas, type Comparaison, type ReponseCas } from '../../domaine/boutique/comparer.ts'
import { compter, enPour, erreurPour, motCorrigeable, optionsDe, pretALivrer, rangerPour, restant, signature } from '../../domaine/boutique/evenements.ts'
import { motsDe, motsInconnus, remplir, textesOrigine } from '../../domaine/boutique/mails.ts'
import { ajouterJours, jourLong } from '../../domaine/dates.ts'
import { prixLisible, venteVisible } from '../../domaine/etats.ts'
import { signesAuHasard } from '../../domaine/tournoi/inscription.ts'
import type { Commande, CommandeSaisie, NomMail, Paiement, Produit, Vente } from '../../domaine/types.ts'
import type { Envoi, GestionVentes, Reponse, ResumeBde, Stockage } from '../contrat.ts'
import type { BaseDemo } from './base.ts'
import { adresseDuFichier, rangerFichier } from './fichiers.ts'

export type Lire = () => BaseDemo
export type Modifier = <T>(action: (base: BaseDemo) => Reponse<T>) => Reponse<T>

const oui = <T>(valeur: T): Reponse<T> => ({ ok: true, valeur })
const fait = oui(null)
const refus = (message: string): Reponse<never> => ({ ok: false, motif: 'refuse', message })
const introuvable = (message: string): Reponse<never> => ({ ok: false, motif: 'introuvable', message })
const LIEN_MORT = "Ce lien n'ouvre aucune commande."

const heure = () => new Date().toTimeString().slice(0, 5)
export const tracer = (base: BaseDemo, c: Commande, qui: 'eleve' | 'bde', texte: string) => void c.historique.push({ le: base.aujourdhui, heure: heure(), qui, texte })
const deLaVente = (base: BaseDemo, id: string) => ({ commandes: base.commandes.filter((c) => c.venteId === id), paiements: base.paiements.filter((p) => p.venteId === id) })
const textesDe = (base: BaseDemo, v: Vente) => ({ ...textesOrigine(v.genre), ...base.textes[v.id] })
const produitDe = (v: Vente, id: string | undefined) => (id === undefined ? v.produits[0] : v.produits.find((p) => p.id === id))
/** Vide s'il y a assez de stock. */
const manqueStock = (base: BaseDemo, p: Produit, quantite: number) => {
  const reste = restant(p, base.commandes)
  return reste === null || reste >= quantite ? '' : reste === 0 ? `« ${p.nom} » : c'est complet.` : `Il ne reste que ${compter(p.nom, reste)}.`
}

export function outilsBoutique(adresseSite: string) {
  /** Écrit un mail dans la boîte d'envoi. Renvoie les mots sans valeur, si le mail ne peut pas partir. */
  function poster(base: BaseDemo, v: Vente, c: Commande, modele: NomMail, infos: { lieu?: string; quand?: string; raison?: string } = {}): string[] {
    if (!c.mail) return []
    const { paiements } = deLaVente(base, v.id)
    const m = remplir(textesDe(base, v)[modele], motsDe(c, v, paiements, { ...infos, lien: `${adresseSite}commande/#${c.secret}`, aujourdhui: base.aujourdhui }))
    if (m.manque.length === 0)
      base.mails.unshift({ id: crypto.randomUUID(), venteId: v.id, commande: c.id, numero: c.numero, modele, a: c.mail, objet: m.objet, texte: m.texte, le: base.aujourdhui, heure: heure() })
    return m.manque
  }

  function creer(base: BaseDemo, v: Vente, s: CommandeSaisie, qui: 'eleve' | 'bde'): Commande {
    const p = produitDe(v, s.produitId)!
    const { produitId: _, pour, ...eleve } = s
    const c: Commande = {
      ...eleve, pour: pour ? enPour(pour) : null, etiquette: '', id: crypto.randomUUID(), venteId: v.id, produitId: p.id, numero: numeroSuivant(v.lettres, deLaVente(base, v.id).commandes), secret: signesAuHasard(24), le: base.aujourdhui,
      prix: p.prix!, paiement: p.paiement, etat: 'reservee', raison: '', note: '', veutAnnuler: false, acceptee: false, lot: null, relanceLe: null, confirmeLe: null, rembourseLe: null, historique: [],
    }
    tracer(base, c, qui, qui === 'eleve' ? 'Réservation' : 'Commande ajoutée par le BDE')
    base.commandes.push(c)
    poster(base, v, c, c.paiement === 'sur-place' ? 'place-reservation' : 'reservation')
    return c
  }

  function annuler(base: BaseDemo, v: Vente, c: Commande, qui: 'eleve' | 'bde', raison: string) {
    c.etat = 'annulee'
    c.raison = raison
    c.veutAnnuler = false
    tracer(base, c, qui, `Annulation : ${raison}`)
    poster(base, v, c, 'annulee')
  }
  return { poster, creer, annuler }
}

/** Range l'argent d'un paiement, et passe en « payée » les commandes complètes. */
export function encaisser(base: BaseDemo, p: Omit<Paiement, 'id' | 'le' | 'rembourseLe' | 'garde'>, origine: string, accepter = false) {
  base.paiements.push({ ...p, id: crypto.randomUUID(), le: base.aujourdhui, rembourseLe: null, garde: false })
  for (const part of p.parts) {
    const c = base.commandes.find((x) => x.id === part.commande)!
    if (accepter) c.acceptee = true
    const reste = resteAPayer(c, base.paiements)
    if (reste === 0 && c.etat === 'reservee') { c.etat = 'payee'; c.veutAnnuler = false }
    if (p.origine === 'stand') c.confirmeLe = base.aujourdhui
    tracer(base, c, 'bde', `${reste === 0 ? 'Payé' : 'Paiement partiel'}, ${prixLisible(part.montant)} (${origine})${accepter ? ', accepté comme ça' : ''}`)
  }
}

/** Retire une commande des paiements qui la règlent : cet argent redevient « à traiter ». */
export function detacher(base: BaseDemo, c: Commande) {
  for (const p of base.paiements) {
    for (const x of p.parts.filter((y) => y.commande === c.id)) p.montant -= x.montant
    p.parts = p.parts.filter((x) => x.commande !== c.id)
  }
  base.paiements = base.paiements.filter((p) => p.parts.length > 0 || p.reste !== null || p.montant > 0)
}

function comparaisonDe(base: BaseDemo, v: Vente): Comparaison | null {
  const liste = base.listes[v.id]
  if (!liste) return null
  const { commandes, paiements } = deLaVente(base, v.id)
  return comparer(commandes.filter((c) => c.paiement === 'ecole-directe'), paiements.filter((p) => p.origine !== 'stand'), liste, v.limitePaiement)
}

const ORIGINE = 'liste de la comptable'
const versPaiement = (v: Vente, cas: Cas, r: ReponseCas): Parameters<typeof encaisser>[1] => ({
  venteId: v.id, cle: cas.cle, nom: cas.nom, classe: cas.classe, origine: 'liste', montant: r.montant ?? cas.montant, date: cas.lignes.at(-1)?.date ?? null, parts: r.parts ?? [], reste: r.reste ?? null, illisible: cas.genre === 'illisible',
})

/** Le BDE vient de dire qui c'est. Si le compte tombe juste, inutile de redemander. */
function apresLien(base: BaseDemo, v: Vente, cle: string) {
  const sur = comparaisonDe(base, v)?.surs.find((c) => c.cle === cle)
  if (sur) encaisser(base, versPaiement(v, sur, sur.reponses[0]!), ORIGINE)
}

const PERIME: Reponse<never> = { ok: false, motif: 'perime', message: 'Cette ligne a changé entre-temps. Relis la liste.' }

export function ventesPubliques(lire: Lire, modifier: Modifier, o: ReturnType<typeof outilsBoutique>): Stockage['ventes'] {
  const visible = (base: BaseDemo, slug: string) => base.ventes.find((v) => v.slug === slug && venteVisible(v, base.reglages, base.aujourdhui))
  const ouvrir = (base: BaseDemo, secret: string) => {
    const c = secret.length > 20 ? base.commandes.find((x) => x.secret === secret) : undefined
    const v = c && base.ventes.find((x) => x.id === c.venteId)
    return c && v ? { c, v } : null
  }
  return {
    listerVisibles: async () => {
      const base = lire()
      return oui(base.ventes.filter((v) => venteVisible(v, base.reglages, base.aujourdhui)))
    },
    lire: async (slug) => {
      const base = lire()
      const v = visible(base, slug)
      return v ? oui({ ...v, restant: Object.fromEntries(v.produits.map((p) => [p.id, restant(p, base.commandes)])) }) : introuvable("Cette vente n'est pas ouverte.")
    },
    reserver: async (slug, saisie, piege) => {
      if (piege) return refus("L'envoi n'a pas marché. Réessaie.")
      return modifier((base) => {
        const v = visible(base, slug)
        const p = v && produitDe(v, saisie.produitId)
        if (!v || !p || !reservationsOuvertes(v, p, base.aujourdhui)) return refus('Les réservations sont fermées.')
        const s = rangerSaisie(saisie, p)
        const erreur = erreurSaisie(s, p, base.reglages.classes) || manqueStock(base, p, s.quantite)
        if (erreur) return refus(erreur)
        const c = o.creer(base, v, s, 'eleve')
        base.enDirect.push(c.id)
        return oui({ secret: c.secret, numero: c.numero })
      })
    },
    ouvrirCommande: async (secret) => {
      const base = lire()
      const x = ouvrir(base, secret)
      if (!x) return introuvable(LIEN_MORT)
      const { c, v } = x
      const arrivee = c.etat === 'arrivee' ? base.mails.find((m) => m.commande === c.id && m.modele === 'arrivee') : undefined
      return oui({
        vente: v, produit: v.produits.find((p) => p.id === c.produitId)!, montant: montantDe(c), reste: resteAPayer(c, base.paiements), modifiable: modifiable(c, v, base.aujourdhui), motCorrigeable: motCorrigeable(c, v, base.aujourdhui), signature: signature(c),
        retrait: arrivee?.texte.split('\n').find((l) => l.startsWith('Viens')) ?? '',
        commande: { pour: c.pour, paiement: c.paiement, etiquette: c.etiquette, numero: c.numero, prenom: c.prenom, mail: c.mail, taille: c.taille, couleur: c.couleur, quantite: c.quantite, etat: c.etat, raison: c.raison, veutAnnuler: c.veutAnnuler, secret: c.secret },
      })
    },
    modifierCommande: async (secret, taille, couleur) => modifier((base) => {
      const x = ouvrir(base, secret)
      if (!x) return introuvable(LIEN_MORT)
      const { c, v } = x
      if (!modifiable(c, v, base.aujourdhui)) return refus('On ne peut plus changer cette commande. Passe voir le BDE.')
      const p = v.produits.find((y) => y.id === c.produitId)!
      if ((p.tailles.length > 0 && !p.tailles.includes(taille)) || (p.couleurs.length > 0 && !p.couleurs.some((y) => y.nom === couleur))) return refus("Ce choix n'existe plus.")
      if (taille === c.taille && couleur === c.couleur) return fait
      tracer(base, c, 'eleve', `Changement : ${optionsDe(c)} devient ${optionsDe({ couleur, taille })}`)
      c.taille = taille
      c.couleur = couleur
      o.poster(base, v, c, 'modifiee')
      return fait
    }),
    modifierPour: async (secret, saisie) => modifier((base) => {
      const x = ouvrir(base, secret)
      if (!x) return introuvable(LIEN_MORT)
      const { c, v } = x
      const avant = c.pour
      if (!avant) return refus("Cette commande n'a pas de destinataire.")
      const tout = modifiable(c, v, base.aujourdhui)
      if (!tout && !motCorrigeable(c, v, base.aujourdhui)) return refus('On ne peut plus changer cette commande. Passe voir le BDE.')
      // Après la limite de paiement, seul un mot refusé se réécrit encore.
      const pour = rangerPour(tout ? saisie : { ...avant, mot: saisie.mot }, v.produits.find((y) => y.id === c.produitId)!)
      const erreur = erreurPour(pour, base.reglages.classes)
      if (erreur) return refus(erreur)
      if (avant.etatMot === 'a-corriger' && pour.mot === avant.mot && pour.mot) return refus('Change ton petit mot, ou efface-le.')
      const autrePersonne = pour.prenom !== avant.prenom || pour.initiale !== avant.initiale || pour.classe !== avant.classe
      if (!autrePersonne && pour.mot === avant.mot) c.pour = { ...avant, signe: pour.signe !== false }
      else c.pour = enPour(pour)
      tracer(base, c, 'eleve', [autrePersonne && 'nouveau destinataire', pour.mot !== avant.mot && (pour.mot ? 'petit mot réécrit' : 'petit mot enlevé'), pour.signe !== avant.signe && (pour.signe ? 'envoi signé' : 'envoi anonyme')].filter(Boolean).join(', ') || 'Rien de changé')
      return fait
    }),
    annulerCommande: async (secret, familleAPaye) => modifier((base) => {
      const x = ouvrir(base, secret)
      if (!x) return introuvable(LIEN_MORT)
      const { c, v } = x
      if (c.etat !== 'reservee' || !modifiable(c, v, base.aujourdhui)) return refus('Pour annuler maintenant, passe voir le BDE.')
      if (familleAPaye || dejaPaye(c, base.paiements) > 0) {
        c.veutAnnuler = true
        tracer(base, c, 'eleve', 'Veut annuler, dit que sa famille a payé')
      } else o.annuler(base, v, c, 'eleve', "tu l'as demandé")
      return fait
    }),
    adresseFichier: adresseDuFichier,
  }
}

export function gestionVentes(lire: Lire, modifier: Modifier, o: ReturnType<typeof outilsBoutique>): GestionVentes {
  const surVente = <T>(id: string, action: (base: BaseDemo, v: Vente) => Reponse<T>) => modifier((base) => {
    const v = base.ventes.find((x) => x.id === id)
    return v ? action(base, v) : introuvable("Cette vente n'existe plus.")
  })
  const surCommande = <T>(id: string, action: (base: BaseDemo, c: Commande, v: Vente) => Reponse<T>) => modifier((base) => {
    const c = base.commandes.find((x) => x.id === id)
    const v = c && base.ventes.find((x) => x.id === c.venteId)
    return c && v ? action(base, c, v) : introuvable("Cette commande n'existe plus.")
  })

  return {
    lire: async (id) => {
      const base = lire()
      const vente = base.ventes.find((v) => v.id === id)
      if (!vente) return introuvable("Cette vente n'existe plus.")
      const { commandes, paiements } = deLaVente(base, id)
      const liste = base.listes[id]
      return oui({
        vente, commandes: commandes.toReversed(), paiements, resume: resumer(commandes, paiements), liste: liste ? { le: liste.le, arreteeAu: liste.arreteeAu, lignes: liste.lignes } : null,
        comparaison: comparaisonDe(base, vente), remboursements: remboursements(commandes, paiements), textes: textesDe(base, vente), bilan: base.bilans[id] ?? null,
      })
    },
    regler: async (id, r) => surVente(id, (base, v) => {
      const texte = (s: string) => s.replace(/\s+/g, ' ').trim()
      if (!texte(r.nom)) return refus('Il manque le nom de la vente.')
      if (r.debut > r.finVente || r.finVente > r.limitePaiement) return refus("La date de début doit être avant la date limite.")
      if (!texte(r.explication)) return refus('Écris comment payer : sans ça, le mail de réservation ne peut pas partir.')
      if (r.prix !== null && (!Number.isInteger(r.prix) || r.prix <= 0)) return refus("Le prix n'est pas valable. Laisse la case vide si tu ne le connais pas encore.")
      const couleurs = r.couleurs.map((c) => ({ ...c, nom: texte(c.nom) }))
      const double = (l: string[]) => new Set(l.map((x) => x.toLowerCase())).size < l.length
      if (couleurs.length === 0 || couleurs.some((c) => !c.nom) || double(couleurs.map((c) => c.nom))) return refus('Il faut au moins une couleur, et chaque couleur a son propre nom.')
      if (r.tailles.length === 0 || r.tailles.some((t) => !t) || double(r.tailles)) return refus('Il faut au moins une taille, et chacune une seule fois.')
      Object.assign(v, { nom: texte(r.nom), texte: r.texte.trim(), debut: r.debut, finVente: r.finVente, limitePaiement: r.limitePaiement, explication: texte(r.explication) })
      Object.assign(v.produits[0]!, { prix: r.prix, couleurs, tailles: r.tailles, quantiteMax: r.quantiteMax, guide: r.guide, photos: r.photos, modele3d: r.modele3d })
      void base
      return fait
    }),
    ecrireMail: async (id, modele, t) => surVente(id, (base, v) => {
      const textes = (base.textes[id] ??= {})
      if (!t) {
        delete textes[modele]
        return fait
      }
      if (!t.objet.trim() || !t.texte.trim()) return refus("Il manque l'objet ou le texte.")
      const inconnus = motsInconnus(t, modele, v.genre)
      if (inconnus.length > 0) return refus(`Le site ne connaît pas ${inconnus.map((m) => `{${m}}`).join(', ')}. Choisis dans la liste des mots.`)
      textes[modele] = { objet: t.objet.trim(), texte: t.texte.trim() }
      return fait
    }),
    ajouterFichier: async (f) => {
      try {
        return oui(await rangerFichier(f))
      } catch {
        return refus("Ton navigateur n'a pas pu garder ce fichier.")
      }
    },

    ajouterCommande: async (id, saisie, pour) => surVente(id, (base, v) => {
      const p = produitDe(v, saisie.produitId)
      if (!p || p.prix === null) return refus("Règle d'abord le prix.")
      const s = rangerSaisie(saisie, p)
      const erreur = erreurSaisie(s, p, base.reglages.classes, true) || manqueStock(base, p, s.quantite)
      if (erreur) return refus(erreur)
      const c = o.creer(base, v, s, 'bde')
      const liste = base.listes[id]
      if (pour && liste) {
        liste.liens[pour] = cleEleve(c)
        apresLien(base, v, pour)
      }
      return oui(c.numero)
    }),
    noter: async (id, note) => surCommande(id, (_, c) => {
      c.note = note.trim().slice(0, 300)
      return fait
    }),
    payerALaMain: async (id, note) => surCommande(id, (base, c, v) => {
      if (c.etat !== 'reservee') return refus("Cette commande n'attend pas de paiement.")
      if (!note.trim()) return refus('Écris comment tu le sais : « vu avec la comptable », par exemple.')
      const reste = resteAPayer(c, base.paiements)
      c.note = [c.note, note.trim()].filter(Boolean).join('. ').slice(0, 300)
      encaisser(base, { venteId: v.id, cle: clePersonne(`${c.nom} ${c.prenom}`, c.classe), nom: `${c.prenom} ${c.nom}`, classe: c.classe, origine: 'main', montant: reste, date: null, parts: [{ commande: c.id, montant: reste }], reste: null, illisible: false }, `noté à la main : ${note.trim()}`)
      return fait
    }),
    reculer: async (id) => surCommande(id, (base, c, v) => {
      const avant = { payee: 'reservee', commandee: 'payee', arrivee: 'commandee', remise: v.genre === 'evenement' ? 'payee' : 'arrivee' } as const
      if (c.etat === 'reservee' || c.etat === 'annulee') return refus('Cette commande ne peut pas revenir en arrière.')
      if (c.etat === 'payee') {
        detacher(base, c)
        c.acceptee = false
        c.confirmeLe = null
      }
      if (c.etat === 'commandee') c.lot = null
      c.etat = avant[c.etat]
      tracer(base, c, 'bde', `Retour à « ${{ reservee: 'réservé', payee: 'payé', commandee: 'commandé', arrivee: 'arrivé' }[c.etat]} »`)
      return fait
    }),
    annuler: async (id, raison) => surCommande(id, (base, c, v) => {
      if (c.etat === 'annulee' || c.etat === 'remise') return refus('Cette commande ne peut pas être annulée.')
      if (!raison.trim()) return refus("Écris la raison : l'élève la lira dans le mail.")
      o.annuler(base, v, c, 'bde', raison.trim().slice(0, 140))
      return fait
    }),
    retablir: async (id) => surCommande(id, (base, c, v) => {
      if (c.etat !== 'annulee') return refus("Cette commande n'est pas annulée.")
      if (c.rembourseLe) return refus('Cette commande a été remboursée. Fais-en une nouvelle.')
      const manque = manqueStock(base, v.produits.find((p) => p.id === c.produitId)!, c.quantite)
      if (manque) return refus(manque)
      c.raison = ''
      c.etat = c.lot ? 'commandee' : resteAPayer(c, base.paiements) === 0 ? 'payee' : 'reservee'
      tracer(base, c, 'bde', 'Commande rétablie')
      return fait
    }),
    garder: async (id) => surCommande(id, (base, c) => {
      c.veutAnnuler = false
      tracer(base, c, 'bde', "Demande d'annulation classée")
      return fait
    }),

    importer: async (id, lignes, { arreteeAu, complete }) => surVente(id, (base) => {
      if (lignes.length === 0) return refus('Aucun paiement lu dans cette liste.')
      const avant = base.listes[id]
      base.listes[id] = { le: base.aujourdhui, arreteeAu: avant && avant.arreteeAu > arreteeAu ? avant.arreteeAu : arreteeAu, liens: avant?.liens ?? {}, lignes: complete || !avant ? lignes : [...avant.lignes, ...lignes] }
      return fait
    }),
    validerSurs: async (id, cles) => surVente(id, (base, v) => {
      const surs = comparaisonDe(base, v)?.surs.filter((c) => cles.includes(c.cle)) ?? []
      if (surs.length < cles.length) return PERIME
      for (const c of surs) encaisser(base, versPaiement(v, c, c.reponses[0]!), ORIGINE)
      return oui(surs.reduce((n, c) => n + c.commandes.length, 0))
    }),
    trancher: async (id, cle, reponse) => surVente(id, (base, v) => {
      const r = comparaisonDe(base, v)
      const cas = [...(r?.douteux ?? []), ...(r?.sansReservation ?? [])].find((c) => c.cle === cle)
      const x = cas?.reponses.find((y) => y.id === reponse)
      if (!cas || !x) return PERIME
      if (x.lien !== undefined) {
        base.listes[id]!.liens[cle] = x.lien
        if (x.lien) apresLien(base, v, cle)
        return fait
      }
      if (x.disparu) {
        const siens = base.paiements.filter((p) => p.venteId === id && p.cle === cle && p.origine === 'liste')
        if (x.disparu === 'garder') siens.forEach((p) => (p.garde = true))
        else {
          const touchees = base.commandes.filter((c) => siens.some((p) => p.parts.some((y) => y.commande === c.id)))
          if (touchees.some((c) => c.etat !== 'payee' && c.etat !== 'reservee')) return refus('Le pull est déjà parti chez le fournisseur. Garde le paiement et vois avec la comptable.')
          base.paiements = base.paiements.filter((p) => !siens.includes(p))
          for (const c of touchees) {
            c.etat = 'reservee'
            c.acceptee = false
            tracer(base, c, 'bde', 'Paiement retiré : il a disparu de la liste')
          }
        }
        return fait
      }
      for (const part of x.retablir ? (x.parts ?? []) : []) {
        const c = base.commandes.find((y) => y.id === part.commande)!
        c.etat = 'reservee'
        c.raison = ''
        tracer(base, c, 'bde', 'Commande rétablie')
      }
      encaisser(base, versPaiement(v, cas, x), ORIGINE, x.accepter)
      return fait
    }),
    relier: async (id, cle, commande) => surVente(id, (base, v) => {
      const liste = base.listes[id]
      const c = base.commandes.find((x) => x.id === commande)
      if (!liste || !c) return PERIME
      liste.liens[cle] = cleEleve(c)
      apresLien(base, v, cle)
      return fait
    }),

    envoyer: async (id, modele, ids) => surVente<Envoi>(id, (base, v) => {
      const choisies = base.commandes.filter((c) => c.venteId === id && ids.includes(c.id) && (modele === 'relance' ? c.etat === 'reservee' && (!c.relanceLe || ajouterJours(c.relanceLe, 3) <= base.aujourdhui) : c.etat === 'payee' && !c.confirmeLe))
      const envoi: Envoi = { envoyes: 0, sansAdresse: 0 }
      for (const c of choisies) {
        const manque = o.poster(base, v, c, c.paiement === 'sur-place' ? `place-${modele}` : modele)
        if (manque.length > 0) return refus(`Le mail ne peut pas partir : il manque {${manque[0]}}.`)
        if (c.mail) envoi.envoyes += 1
        else envoi.sansAdresse += 1
        if (modele === 'relance') c.relanceLe = base.aujourdhui
        else c.confirmeLe = base.aujourdhui
        tracer(base, c, 'bde', modele === 'relance' ? 'Relance envoyée' : 'Mail « Paiement reçu » envoyé')
      }
      return oui(envoi)
    }),
    annulerImpayees: async (id, confirme) => surVente(id, (base, v) => {
      if (base.aujourdhui <= v.limitePaiement) return refus(`Attends la date limite : ${jourLong(v.limitePaiement)}.`)
      const liste = base.listes[id]
      // Au stand, le BDE note lui-même les paiements : il n'y a pas de liste à attendre.
      const ecole = base.commandes.some((c) => c.venteId === id && c.etat === 'reservee' && c.paiement === 'ecole-directe')
      if (!confirme && ecole && (!liste || liste.arreteeAu < v.limitePaiement)) return refus('Il faut une liste de la comptable arrêtée après la date limite.')
      const { paiements, commandes } = deLaVente(base, id)
      const libres = new Set([...(comparaisonDe(base, v)?.pasPayees ?? commandes.filter((c) => c.etat === 'reservee').map((c) => c.id)), ...commandes.filter((c) => c.etat === 'reservee' && c.paiement === 'sur-place').map((c) => c.id)])
      const aAnnuler = commandes.filter((c) => libres.has(c.id) && !c.veutAnnuler && dejaPaye(c, paiements) === 0)
      for (const c of aAnnuler) o.annuler(base, v, c, 'bde', 'paiement non reçu à la date limite')
      return oui(aAnnuler.length)
    }),
    commanderAuFournisseur: async (id) => surVente(id, (base) => {
      const payees = base.commandes.filter((c) => c.venteId === id && c.etat === 'payee')
      if (payees.length === 0) return refus("Aucune commande payée n'attend d'être commandée.")
      for (const c of payees) {
        c.etat = 'commandee'
        c.lot = base.aujourdhui
        tracer(base, c, 'bde', 'Commandé au fournisseur')
      }
      return oui(payees.reduce((n, c) => n + c.quantite, 0))
    }),
    arriver: async (id, { lieu, quand }) => surVente<Envoi>(id, (base, v) => {
      if (!lieu.trim() || !quand.trim()) return refus('Écris le lieu, puis le jour et l’heure : ils sont dans le mail.')
      const envoi: Envoi = { envoyes: 0, sansAdresse: 0 }
      for (const c of base.commandes.filter((x) => x.venteId === id && x.etat === 'commandee')) {
        c.etat = 'arrivee'
        tracer(base, c, 'bde', 'Pull arrivé')
        const manque = o.poster(base, v, c, 'arrivee', { lieu: lieu.trim(), quand: quand.trim() })
        if (manque.length > 0) return refus(`Le mail ne peut pas partir : il manque {${manque[0]}}.`)
        if (c.mail) envoi.envoyes += 1
        else envoi.sansAdresse += 1
      }
      return envoi.envoyes + envoi.sansAdresse > 0 ? oui(envoi) : refus("Aucun pull n'est en commande.")
    }),
    remettre: async (id) => surCommande(id, (base, c) => {
      if (c.etat !== 'arrivee') return refus("Ce pull n'est pas noté comme arrivé.")
      c.etat = 'remise'
      tracer(base, c, 'bde', "Remis à l'élève")
      return fait
    }),
    rembourser: async (id) => modifier((base) => {
      const x = base.paiements.find((p) => p.id === id) ?? base.commandes.find((c) => c.id === id)
      if (!x) return introuvable("Ce remboursement n'existe plus.")
      x.rembourseLe = x.rembourseLe ? null : base.aujourdhui
      return fait
    }),
    effacerDonnees: async (id) => surVente(id, (base, v) => {
      const { commandes, paiements } = deLaVente(base, id)
      // Un envoi jamais payé n'est pas livré : après la livraison, il ne bloque plus rien.
      const abandonnee = (c: Commande) => v.genre === 'evenement' && c.etat === 'reservee' && !paiements.some((p) => p.parts.some((x) => x.commande === c.id))
      const ouvertes = commandes.filter((c) => c.etat !== 'remise' && c.etat !== 'annulee' && !abandonnee(c)).length
      if (base.aujourdhui <= (v.livraison ?? v.limitePaiement)) return refus(v.livraison ? 'Attends le lendemain de la livraison.' : 'Attends la fin des réservations.')
      if (ouvertes > 0) return refus(`Il reste ${ouvertes} commande${ouvertes > 1 ? 's' : ''} en cours. ${v.genre === 'evenement' ? 'Livre-les' : 'Remets les pulls'} ou annule-les d’abord.`)
      const r = resumer(commandes, paiements)
      if (r.aRembourser > 0) return refus('Il reste un remboursement à faire.')
      base.bilans[id] = { le: base.aujourdhui, commandes: r.commandes, articles: r.articles, paye: r.paye }
      base.commandes = base.commandes.filter((c) => c.venteId !== id)
      base.paiements = base.paiements.filter((p) => p.venteId !== id)
      base.mails = base.mails.filter((m) => m.venteId !== id)
      base.enDirect = base.enDirect.filter((x) => base.commandes.some((c) => c.id === x))
      delete base.listes[id]
      return fait
    }),
  }
}

/** Un événement coupé avant d'avoir commencé ne demande rien : c'est un brouillon. */
function resumeEvenement(base: BaseDemo, v: Vente): ResumeBde['ventes'] {
  const { commandes } = deLaVente(base, v.id)
  const direct = commandes.some((c) => base.enDirect.includes(c.id))
  if (!v.active && !direct) return []
  const ligne = (n: number, un: string, des: string, onglet: string) => (n > 0 ? [{ venteId: v.id, nom: v.nom, texte: `${n} ${n > 1 ? des : un}`, onglet }] : [])
  const jour = base.aujourdhui
  const r = comparaisonDe(base, v)
  return [
    ...ligne(commandes.filter((c) => c.pour?.etatMot === 'a-relire' && (c.etat === 'reservee' || c.etat === 'payee')).length, 'petit mot à relire', 'petits mots à relire', 'mots'),
    ...ligne((r?.surs.length ?? 0) + (r?.douteux.length ?? 0), 'paiement à traiter', 'paiements à traiter', 'paiements'),
    ...(jour >= v.finVente && jour <= v.limitePaiement ? ligne(commandes.filter((c) => c.etat === 'reservee').length, 'réservation pas encore payée', 'réservations pas encore payées', commandes.some((c) => c.etat === 'reservee' && c.paiement === 'sur-place') ? 'stand' : 'paiements') : []),
    ...(jour > v.limitePaiement ? ligne(commandes.filter((c) => pretALivrer(c, v, jour)).length, v.livraison && jour < v.livraison ? 'paquet à préparer' : 'paquet à livrer', v.livraison && jour < v.livraison ? 'paquets à préparer' : 'paquets à livrer', 'livraison') : []),
  ]
}

/** Ce qui attend le BDE sur l'écran « Aujourd'hui ». */
export function resumeVentes(base: BaseDemo): ResumeBde['ventes'] {
  return base.ventes.flatMap((v) => {
    if (v.genre === 'evenement') return resumeEvenement(base, v)
    if (!base.reglages.parties.pulls) return []
    const { commandes } = deLaVente(base, v.id)
    const r = comparaisonDe(base, v)
    const ligne = (n: number, un: string, des: string, onglet: string) => (n > 0 ? [{ venteId: v.id, nom: v.nom, texte: `${n} ${n > 1 ? des : un}`, onglet }] : [])
    const attend = commandes.some((c) => c.etat === 'reservee')
    const bientot = attend && ajouterJours(v.limitePaiement, -7) <= base.aujourdhui && (base.listes[v.id]?.arreteeAu ?? '') < (base.aujourdhui > v.limitePaiement ? v.limitePaiement : ajouterJours(base.aujourdhui, -3))
    return [
      ...ligne(r?.surs.length ?? 0, 'paiement à valider', 'paiements à valider', 'paiements'),
      ...ligne(r?.douteux.length ?? 0, 'paiement douteux', 'paiements douteux', 'paiements'),
      ...ligne(commandes.filter((c) => c.veutAnnuler).length, "demande d'annulation", "demandes d'annulation", 'commandes'),
      ...(bientot ? [{ venteId: v.id, nom: v.nom, texte: base.aujourdhui > v.limitePaiement ? 'La date limite est passée : demande la dernière liste à la comptable' : `Date limite le ${jourLong(v.limitePaiement)} : demande une liste à la comptable`, onglet: 'paiements' }] : []),
    ]
  })
}
