import type { Centimes, Commande, Jour, LigneListe, ListeRecue, Paiement, Part } from '../types.ts'
import { prixLisible } from '../etats.ts'
import { resteAPayer } from './commandes.ts'
import { cleClasse, cleEleve, clePersonne, lireNom, memeNom, nomProche } from './noms.ts'

/*
 * Rapprocher la liste de la comptable et les réservations.
 *
 * On additionne les paiements par personne et les commandes par élève. La liste gardée est toujours complète :
 * seul l'argent pas encore rangé par le BDE compte. Relire deux fois la même liste ne change donc rien.
 * Ce fichier propose. Il ne marque jamais une commande « payée ».
 */

export type GenreCas =
  | 'sur' | 'sans-reservation' | 'homonymes' | 'proche' | 'classe' | 'choisir' | 'partiel' | 'trop' | 'double'
  | 'annulee' | 'deja-payee' | 'retard' | 'illisible' | 'disparu'

/** Une réponse que le BDE peut donner. `lien` dit qui c'est, `parts` range l'argent. */
export interface ReponseCas {
  id: string
  texte: string
  conseillee: boolean
  lien?: string | null
  parts?: Part[]
  montant?: Centimes
  reste?: Paiement['reste']
  accepter?: boolean
  retablir?: boolean
  disparu?: 'defaire' | 'garder'
}

export interface Cas {
  cle: string
  genre: GenreCas
  nom: string
  classe: string
  lignes: LigneListe[]
  /** L'argent pas encore rangé. */
  montant: Centimes
  question: string
  /** Les commandes en jeu : ni relancées ni annulées tant que ce n'est pas réglé. */
  commandes: string[]
  reponses: ReponseCas[]
}

export interface Comparaison {
  surs: Cas[]
  pasPayees: string[]
  sansReservation: Cas[]
  douteux: Cas[]
  dejaComptes: { nom: string; classe: string; montant: Centimes }[]
}

export interface Eleve { cle: string; prenom: string; nom: string; classe: string; mail: string; commandes: Commande[] }

export function lesEleves(commandes: Commande[]): Eleve[] {
  const eleves = new Map<string, Eleve>()
  for (const c of commandes) {
    const cle = cleEleve(c)
    const e = eleves.get(cle)
    if (e) e.commandes.push(c)
    else eleves.set(cle, { cle, prenom: c.prenom, nom: c.nom, classe: c.classe, mail: c.mail, commandes: [c] })
  }
  return [...eleves.values()]
}

const enAttente = (e: Eleve) => e.commandes.filter((c) => c.etat === 'reservee')
const somme = (n: Centimes[]) => n.reduce((a, b) => a + b, 0)
const detail = (c: Commande) => [c.numero, c.quantite > 1 ? `${c.quantite} articles` : '', c.couleur.toLowerCase(), c.taille].filter(Boolean).join(', ')
const leNom = (e: Eleve) => `${e.prenom} ${e.nom}, ${e.classe}`

interface Personne { cles: string[]; nom: string; classe: string; lignes: LigneListe[] }

export function comparer(commandes: Commande[], paiements: Paiement[], liste: ListeRecue, limite: Jour): Comparaison {
  const eleves = lesEleves(commandes)
  const manque = (c: Commande) => resteAPayer(c, paiements)
  const attendu = (e: Eleve) => somme(enAttente(e).map(manque))
  const parCle = new Map(eleves.map((e) => [e.cle, e]))

  // 1. Les lignes d'une même personne ensemble.
  const personnes = new Map<string, Personne>()
  for (const l of liste.lignes) {
    const cle = clePersonne(l.nom, l.classe)
    const p = personnes.get(cle)
    if (p) p.lignes.push(l)
    else personnes.set(cle, { cles: [cle], nom: l.nom, classe: l.classe, lignes: [l] })
  }
  const clesListe = new Set(personnes.keys())

  // 2. Qui est-ce ? Un seul élève au même nom, et une classe qui ne dit pas le contraire. Ou le choix déjà fait par le BDE.
  const memeClasse = (p: Personne, e: Eleve) => p.classe !== '' && cleClasse(p.classe) === cleClasse(e.classe)
  const surs = (p: Personne) => eleves.filter((e) => memeNom(lireNom(p.nom), e))
  const reconnu = (p: Personne): Eleve | null | undefined => {
    const lien = liste.liens[p.cles[0]!]
    if (lien === null) return null
    if (lien !== undefined && parCle.has(lien)) return parCle.get(lien)
    const [e, ...autres] = surs(p)
    return e && autres.length === 0 && (p.classe === '' || memeClasse(p, e)) ? e : undefined
  }
  const parEleve = new Map<string, Personne>()
  const groupes: { p: Personne; e: Eleve | null | undefined }[] = []
  for (const p of personnes.values()) {
    const e = reconnu(p)
    const deja = e && parEleve.get(e.cle)
    if (deja) {
      // Deux écritures du même élève : on additionne.
      deja.cles.push(...p.cles)
      deja.lignes.push(...p.lignes)
      continue
    }
    if (e) parEleve.set(e.cle, p)
    groupes.push({ p, e })
  }

  const r: Comparaison = { surs: [], pasPayees: [], sansReservation: [], douteux: [], dejaComptes: [] }
  const comptes = new Set<string>()

  for (const { p, e } of groupes) {
    // 3. L'argent déjà rangé pour cette personne, y compris un paiement noté à la main sur sa commande.
    const siennes = new Set(e?.commandes.map((c) => c.id))
    const connus = paiements.filter((x) => p.cles.includes(x.cle) || (!clesListe.has(x.cle) && x.parts.some((y) => siennes.has(y.commande))))
    connus.forEach((x) => comptes.add(x.id))
    const total = somme(p.lignes.map((l) => l.montant ?? 0))
    // Une ligne illisible déjà réglée par le BDE compte pour rien des deux côtés, sauf si la comptable l'a corrigée depuis.
    const vides = p.lignes.filter((l) => l.montant === null).length
    const regles = connus.filter((x) => x.illisible).slice(0, vides)
    const illisible = vides > regles.length
    const range = somme(connus.filter((x) => !regles.includes(x)).map((x) => x.montant))
    const montant = total - range
    const cas = (genre: GenreCas, question: string, cites: Commande[], reponses: Omit<ReponseCas, 'id'>[]): Cas => ({
      cle: p.cles[0]!, genre, nom: p.nom, classe: p.classe, lignes: p.lignes, montant, question, commandes: cites.map((c) => c.id), reponses: reponses.map((x, i) => ({ ...x, id: `${genre}-${i}` })),
    })
    const douteux = (...x: Parameters<typeof cas>) => void r.douteux.push(cas(...x))

    if (montant === 0 && !illisible) {
      r.dejaComptes.push({ nom: p.nom, classe: p.classe, montant: total })
      continue
    }
    const paye = `${p.nom} a payé ${prixLisible(montant)}`

    if (e === undefined) {
      // Pas reconnu : homonymes, classe différente, nom proche, ou personne.
      const memes = surs(p)
      const libres = eleves.filter((x) => enAttente(x).length > 0 && !parEleve.has(x.cle))
      const proches = memes.length > 0 ? [] : libres.filter((x) => (p.classe === '' || memeClasse(p, x)) && nomProche(lireNom(p.nom), x, memeClasse(p, x), illisible || attendu(x) === montant))
      const candidats = memes.length > 0 ? memes : proches
      if (candidats.length > 0) {
        const bonneClasse = candidats.filter((x) => memeClasse(p, x))
        const conseil = memes.length > 0 ? (bonneClasse.length === 1 ? bonneClasse[0] : undefined) : candidats.length === 1 ? candidats[0] : undefined
        const genre = memes.length > 1 ? 'homonymes' : memes.length === 1 ? 'classe' : 'proche'
        douteux(genre, genre === 'classe' ? `${paye}, mais la liste dit « ${p.classe} ». C'est la même personne ?` : `${paye}. C'est qui ?`, candidats.flatMap(enAttente), [
          ...candidats.map((x) => ({ texte: `${leNom(x)} (${x.commandes.map((c) => c.numero).join(', ')})`, conseillee: x === conseil, lien: x.cle })),
          { texte: candidats.length > 2 ? 'Aucun de ceux-là' : candidats.length === 2 ? 'Aucun des deux' : "Quelqu'un d'autre", conseillee: false, lien: null },
        ])
        continue
      }
    }

    if (illisible) {
      const cites = e ? enAttente(e) : []
      const reponses: Omit<ReponseCas, 'id'>[] = e && attendu(e) > 0 ? [{ texte: `${prixLisible(attendu(e))}, le montant attendu`, conseillee: true, montant: attendu(e), parts: repartir(attendu(e), cites, manque) }] : []
      douteux('illisible', `Le montant de ${p.nom} est illisible : « ${p.lignes.find((l) => l.montant === null)?.brut || 'vide'} ». Combien a payé la famille ?`, cites, [...reponses, { texte: 'Rien du tout', conseillee: false, montant: 0, parts: [] }])
      continue
    }
    if (montant < 0) {
      const dernier = connus.at(-1)
      const cites = commandes.filter((c) => c.etat === 'reservee' && connus.some((x) => x.parts.some((y) => y.commande === c.id)))
      if (dernier && !connus.some((x) => x.garde)) douteux('disparu', `${p.nom} avait payé ${prixLisible(range)}. La nouvelle liste dit ${prixLisible(total)}.`, cites, reponsesDisparu)
      else r.dejaComptes.push({ nom: p.nom, classe: p.classe, montant: total })
      continue
    }
    if (!e) {
      r.sansReservation.push(cas('sans-reservation', `${paye} sans réserver.`, [], [{ texte: 'Pas pour cette vente', conseillee: false, parts: [], reste: 'hors-sujet' }]))
      continue
    }

    // 4. L'élève est connu : le montant tombe-t-il juste ?
    const siens = enAttente(e)
    const du = attendu(e)
    const parts = repartir(Math.min(montant, du), siens, manque)
    const rendre = (n: Centimes) => ({ texte: `${prixLisible(n)} à rembourser`, conseillee: false, reste: 'rembourser' as const })
    const memeLigne = p.lignes.some((l, i) => p.lignes.some((x, j) => j > i && x.montant === l.montant && x.date === l.date && l.montant! <= montant))
    const enRetard = p.lignes.filter((l) => l.date !== null && l.date > limite)

    if (siens.length === 0) {
      const annulees = e.commandes.filter((c) => c.etat === 'annulee' && !c.rembourseLe && manque(c) > 0)
      const une = annulees[0]
      if (une && montant >= manque(une) && e.commandes.every((c) => c.etat === 'annulee'))
        douteux('annulee', `${paye}, mais sa commande ${une.numero} est annulée.`, [], [
          { texte: `Rétablir ${une.numero}`, conseillee: true, retablir: true, parts: [{ commande: une.id, montant: manque(une) }], ...(montant > manque(une) ? { reste: 'rembourser' as const } : {}) },
          { ...rendre(montant), parts: [] },
        ])
      else
        douteux('deja-payee', `${paye} en plus. Ses commandes sont déjà réglées.`, [], [
          { ...rendre(montant), parts: [] },
          { texte: 'Ligne en double, à ignorer', conseillee: memeLigne, parts: [], reste: 'double' },
        ])
    } else if (enRetard.length > 0 && range >= total - somme(enRetard.map((l) => l.montant ?? 0))) {
      douteux('retard', `${paye} après la date limite.`, siens, [
        { texte: 'Accepter quand même', conseillee: false, parts, ...(montant > du ? { reste: 'rembourser' as const } : {}) },
        { texte: `Refuser : ${prixLisible(montant)} à rembourser`, conseillee: false, parts: [], reste: 'rembourser' },
      ])
    } else if (montant === du) r.surs.push(cas('sur', '', siens, [{ texte: 'Valider', conseillee: true, parts }]))
    else if (montant < du && siens.length > 1) {
      const justes = siens.filter((c) => manque(c) === montant)
      douteux('choisir', `${paye} pour ${siens.length} commandes (${prixLisible(du)}). Laquelle est payée ?`, siens, (justes.length > 0 ? justes : siens).map((c) => ({
        texte: detail(c), conseillee: false, parts: repartir(montant, [c, ...siens.filter((x) => x !== c)], manque),
      })))
    } else if (montant < du)
      douteux('partiel', `${paye}. Il manque ${prixLisible(du - montant)}.`, siens, [
        { texte: `Attendre les ${prixLisible(du - montant)} qui manquent`, conseillee: true, parts },
        { texte: 'Accepter comme payée', conseillee: false, parts, accepter: true },
      ])
    else {
      const surplus = montant - du
      // Un frère ou une sœur : même mail ou même nom de famille.
      const fratrie = eleves.filter((x) => x !== e && !parEleve.has(x.cle) && attendu(x) === surplus && (x.mail.toLowerCase() === e.mail.toLowerCase() && x.mail !== '' || lireNom(x.nom).colle === lireNom(e.nom).colle))
      douteux(memeLigne ? 'double' : 'trop', memeLigne ? `Deux lignes identiques pour ${p.nom} : ${prixLisible(montant)} au lieu de ${prixLisible(du)}.` : `${paye} pour ${prixLisible(du)} de commande.`, [...siens, ...fratrie.flatMap(enAttente)], [
        ...fratrie.map((x) => ({ texte: `${prixLisible(du)} pour ${e.prenom}, ${prixLisible(surplus)} pour ${x.prenom}, ${x.classe}`, conseillee: fratrie.length === 1, parts: [...parts, ...repartir(surplus, enAttente(x), manque)] })),
        ...(memeLigne ? [{ texte: 'Une ligne en double, à ignorer', conseillee: false, parts, reste: 'double' as const }] : []),
        { texte: memeLigne ? `Payé deux fois : ${prixLisible(surplus)} à rembourser` : `${prixLisible(surplus)} en trop, à rembourser`, conseillee: false, parts, reste: 'rembourser' as const },
      ])
    }
  }

  // 5. Ceux qui avaient payé et que la nouvelle liste oublie.
  for (const x of paiements.filter((y) => y.origine === 'liste' && !y.garde && y.montant > 0 && !comptes.has(y.id)))
    r.douteux.push({
      cle: x.cle, genre: 'disparu', nom: x.nom, classe: x.classe, lignes: [], montant: -x.montant, question: `${x.nom} avait payé ${prixLisible(x.montant)}. Son nom n'est plus dans la liste.`,
      commandes: commandes.filter((c) => c.etat === 'reservee' && x.parts.some((y) => y.commande === c.id)).map((c) => c.id), reponses: reponsesDisparu.map((y, i) => ({ ...y, id: `disparu-${i}` })),
    })

  const cites = new Set([...r.surs, ...r.douteux].flatMap((c) => c.commandes))
  r.pasPayees = commandes.filter((c) => c.etat === 'reservee' && !cites.has(c.id)).map((c) => c.id)
  return r
}

const reponsesDisparu: Omit<ReponseCas, 'id'>[] = [
  { texte: 'Garder le paiement', conseillee: false, disparu: 'garder' },
  { texte: 'Retirer le paiement', conseillee: false, disparu: 'defaire' },
]

/** Remplit les commandes l'une après l'autre. */
export function repartir(montant: Centimes, commandes: Commande[], manque: (c: Commande) => Centimes): Part[] {
  const parts: Part[] = []
  for (const c of commandes) {
    const n = Math.min(montant, manque(c))
    if (n > 0) parts.push({ commande: c.id, montant: n })
    montant -= n
  }
  return parts
}
