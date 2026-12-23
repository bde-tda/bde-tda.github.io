import { REGLES } from '../../domaine/tournoi/capacite.ts'
import { matchVide } from '../../domaine/tournoi/format.ts'
import type { Buteur, Equipe, Inscription, Joueur, JoueurSaisi, Libre, Libres, Match, Source, Tour, Tournoi } from '../../domaine/types.ts'
import { VERSION, type BaseDemo } from './base.ts'
import { exemplesBoutique, PULL, A_LIVRER } from './exemplesBoutique.ts'

/*
 * Exemples de la démo. TOUT est inventé : équipes, élèves, classes, scores, prix.
 * La démo se passe toujours le jeudi 4 février 2027.
 */

export const CLASSES = ['2W', '2X', '2Y', '2Z', '1W', '1X', '1Y', '1Z', 'TW', 'TX', 'TY', 'TZ']

const PRENOMS = [
  'Noé', 'Lina', 'Malo', 'Jade', 'Sami', 'Eva', 'Gabin', 'Aya', 'Axel', 'Zoé', 'Omar', 'Rita', 'Tom', 'Inès', 'Basile', 'Nour', 'Hugo', 'Maya',
  'Ilyes', 'Clara', 'Marius', 'Fanta', 'Oscar', 'Lou', 'Karim', 'Anouk', 'Félix', 'Salomé', 'Yanis', 'Rose', 'Côme', 'Leïla', 'Robin', 'Alma', 'Tiago', 'Élise', 'Adam',
]
const INITIALES = 'BRDTKLSMGVCPFHNAJWE'

/** Des élèves inventés, toujours les mêmes, jamais deux fois le même. */
export function elevesInventes(depart: number, combien: number): JoueurSaisi[] {
  return Array.from({ length: combien }, (_, i) => {
    const n = depart + i
    return { prenom: PRENOMS[n % PRENOMS.length]!, initiale: INITIALES[(n * 5) % INITIALES.length]!, classe: CLASSES[(Math.floor(depart / 7) * 5 + (i % 3 === 2 ? 1 : 0)) % CLASSES.length]!, cache: false }
  })
}

/** « 3331 » : lundi, mardi, jeudi, vendredi. 0 aucune, 1 première pause, 2 deuxième, 3 les deux. */
function libres(code: string): Libres {
  const [lundi, mardi, jeudi, vendredi] = [...code].map((c) => Number(c) as Libre) as [Libre, Libre, Libre, Libre]
  return { lundi, mardi, jeudi, vendredi }
}

const COMMUN = {
  publie: true, joueursParEquipe: 5, remplacantsMax: 3, placesMax: 8, terrains: ['Terrain de la cour'],
  pauses: { premiere: { debut: '11:50', fin: '12:45' }, deuxieme: { debut: '12:45', fin: '13:40' }, etatDeuxieme: 'secours' },
  durees: { nbMiTemps: 2, miTemps: 6, repos: 3, entreMatchs: 5, arrivee: 5, departage: 5, matchsParPause: 2 },
  points: { victoire: 3, nul: 1, defaite: 0 }, criteres: ['difference', 'marques', 'direct'], petiteFinale: true,
  tirages: [], nomsEffaces: false, version: 1,
} satisfies Partial<Tournoi>

export function creerExemples(): BaseDemo {
  const foot: Tournoi = {
    ...COMMUN, id: 'foot-hiver', slug: 'foot-hiver', nom: "Foot d'hiver", sport: 'foot', regles: REGLES.foot, format: 'poules', termine: false, calendrier: 'publie', cloture: '2027-01-12',
    jours: ['2027-01-19', '2027-01-21', '2027-01-26', '2027-01-28', '2027-02-02', '2027-02-04', '2027-02-09', '2027-02-11', '2027-02-16', '2027-02-18'],
  }
  const basket: Tournoi = {
    ...COMMUN, id: 'basket', slug: 'basket-printemps', nom: 'Basket de printemps', sport: 'basket', regles: REGLES.basket, format: 'poules', termine: false, calendrier: 'aucun', cloture: '2027-02-19',
    jours: ['2027-03-09', '2027-03-11', '2027-03-16', '2027-03-18', '2027-03-23', '2027-03-25', '2027-03-30', '2027-04-01', '2027-04-06', '2027-04-08'],
  }
  const rentree: Tournoi = {
    ...COMMUN, id: 'foot-rentree', slug: 'foot-rentree', nom: 'Foot de rentrée', sport: 'foot', regles: REGLES.foot, format: 'elimination', termine: true, calendrier: 'publie', cloture: '2026-10-15',
    jours: ['2026-11-03', '2026-11-05', '2026-11-10', '2026-11-12'],
  }

  const equipes: Equipe[] = []
  const joueurs: Joueur[] = []
  const inscriptions: Inscription[] = []
  /** Une équipe validée, avec son dossier privé et ses joueurs publics. */
  const equipe = (t: Tournoi, id: string, nom: string, pauses: string, poule: string | null = null, combien = 6) => {
    const eleves = elevesInventes(inscriptions.length * 7, combien)
    // Un élève a refusé l'affichage de son nom.
    if (id === 'rosace') eleves[3]!.cache = true
    equipes.push({ id, tournoiId: t.id, nom, poule, abandon: null })
    eleves.forEach((j, i) => joueurs.push({ ...j, id: `${id}.${i + 1}`, equipeId: id, retire: false }))
    const signes = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
    const n = inscriptions.length
    const code = `DEMO-${signes[(n * 7) % 31]}${signes[(n * 11 + 3) % 31]}${signes[(n * 5 + 9) % 31]}${signes[n % 31]}`
    inscriptions.push({ id: `i-${id}`, tournoiId: t.id, dossier: { nom, joueurs: eleves, libres: libres(pauses) }, etat: 'validee', motif: '', aRevalider: false, equipeId: id, code })
  }
  equipe(foot, 'cloitres', 'Les Cloîtrés', '3333', 'A', 7)
  equipe(foot, 'cantine', 'Inter Cantine', '1323', 'A')
  equipe(foot, 'rosace', 'FC Rosace', '3311', 'A', 7)
  equipe(foot, 'gargouilles', 'Les Gargouilles', '1111', 'A', 5)
  equipe(foot, 'vitrail', 'AS Vitrail', '3333', 'B', 7)
  equipe(foot, 'racing', 'Racing Récré', '1011', 'B', 5)
  equipe(foot, 'preau', 'Olympique Préau', '1231', 'B')
  equipe(foot, 'arcs', 'Les Arcs-Boutants', '3111', 'B', 7)
  equipe(basket, 'paniers', 'Les Paniers Percés', '3333')
  equipe(basket, 'chapelle', 'Air Chapelle', '1133')
  equipe(basket, 'suspension', 'Points de Suspension', '3113', null, 7)
  equipe(basket, 'rebond', 'Rebond Général', '1311')
  equipe(basket, 'lancer', 'Lancer Franc-Jeu', '3330', null, 5)
  equipe(rentree, 'beffrois', 'Les Beffrois', '3333', null, 7)
  equipe(rentree, 'gaufre', 'FC Gaufre', '3333')
  equipe(rentree, 'united', 'Rosace United', '1111')
  equipe(rentree, 'real', 'Real Cloître', '3333')
  equipe(rentree, 'perm', 'Atlético Perm', '3131')
  equipe(rentree, 'vitraux', 'Les Vitraux', '3323')
  equipe(rentree, 'frites', 'Inter Frites', '3323')
  inscriptions.push({
    id: 'i-dunk', tournoiId: 'basket', dossier: { nom: 'Dunkerque Dunk', joueurs: elevesInventes(inscriptions.length * 7, 6), libres: libres('3313') },
    etat: 'attente', motif: '', aRevalider: false, equipeId: null, code: 'DEMO-DUNK',
  })

  const matchs: Match[] = []
  type Options = Partial<Pick<Match, 'pause' | 'tirsAuBut' | 'forfait' | 'sourceA' | 'sourceB'>>
  /** `buts` : le numéro du joueur, x pour un but contre son camp, ? pour un buteur inconnu. */
  const match = (t: Tournoi, tour: Tour, position: number, jour: string, debut: string, a: string | null, b: string | null, buts: [string, string] | null, options: Options = {}) => {
    const buteurs: Buteur[] = []
    if (buts && !options.forfait)
      for (const [cote, id, liste] of [['a', a, buts[0]], ['b', b, buts[1]]] as const)
        for (const n of liste.replace(/\?/g, '')) {
          const joueur = n === 'x' ? null : `${id}.${n}`
          const deja = buteurs.find((x) => x.cote === cote && x.joueur === joueur)
          if (deja) deja.n += 1
          else buteurs.push({ cote, joueur, n: 1 })
        }
    matchs.push({
      ...matchVide(t, matchs.filter((m) => m.tournoiId === t.id).length + 1, tour, position), poule: tour === 'poule' ? (equipes.find((e) => e.id === a)?.poule ?? null) : null,
      jour, debut, rang: debut < '12:00' || debut === '12:50' ? 1 : 2, equipeA: a, equipeB: b, score: buts && { a: buts[0].length, b: buts[1].length }, buteurs, ...options,
    })
  }
  const poule = (p: string, rang: number): Source => ({ de: 'poule', poule: p, rang })
  const de = (t: Tournoi, n: number, issue: 'vainqueur' | 'perdant'): Source => ({ de: 'match', match: `${t.id}-${n}`, issue })

  // Foot d'hiver : 9 matchs joués, 1 score à saisir, 6 à venir
  match(foot, 'poule', 0, '2027-01-19', '11:55', 'cloitres', 'cantine', ['13', '2'])
  match(foot, 'poule', 0, '2027-01-19', '12:15', 'rosace', 'gargouilles', ['x', '1'])
  match(foot, 'poule', 0, '2027-01-21', '11:55', 'vitrail', 'racing', ['221', '14'])
  match(foot, 'poule', 0, '2027-01-21', '12:15', 'preau', 'arcs', ['12', '35'])
  match(foot, 'poule', 0, '2027-01-26', '11:55', 'cloitres', 'gargouilles', ['', '12'])
  match(foot, 'poule', 0, '2027-01-26', '12:15', 'cantine', 'rosace', ['2', '15?'])
  match(foot, 'poule', 0, '2027-01-28', '11:55', 'vitrail', 'arcs', ['2', ''])
  match(foot, 'poule', 0, '2027-01-28', '12:15', 'racing', 'preau', ['', '???'], { forfait: 'a' })
  match(foot, 'poule', 0, '2027-02-02', '11:55', 'gargouilles', 'cantine', ['14', ''])
  match(foot, 'poule', 0, '2027-02-02', '12:15', 'cloitres', 'rosace', null)
  match(foot, 'poule', 0, '2027-02-04', '11:55', 'vitrail', 'preau', null)
  match(foot, 'poule', 0, '2027-02-04', '12:15', 'arcs', 'racing', null)
  match(foot, 'demie', 0, '2027-02-09', '11:55', null, null, null, { sourceA: poule('A', 1), sourceB: poule('B', 2) })
  match(foot, 'demie', 1, '2027-02-09', '12:20', null, null, null, { sourceA: poule('B', 1), sourceB: poule('A', 2) })
  match(foot, 'petite-finale', 0, '2027-02-11', '11:55', null, null, null, { sourceA: de(foot, 13, 'perdant'), sourceB: de(foot, 14, 'perdant') })
  match(foot, 'finale', 0, '2027-02-11', '12:20', null, null, null, { sourceA: de(foot, 13, 'vainqueur'), sourceB: de(foot, 14, 'vainqueur') })

  // Foot de rentrée : 7 équipes, Les Beffrois passent directement en demi-finale
  match(rentree, 'quart', 1, '2026-11-03', '11:55', 'gaufre', 'united', ['122', '3'])
  match(rentree, 'quart', 2, '2026-11-03', '12:20', 'real', 'perm', ['', '41'])
  match(rentree, 'quart', 3, '2026-11-05', '12:50', 'vitraux', 'frites', ['25', '1'], { pause: 2 })
  match(rentree, 'demie', 0, '2026-11-10', '11:55', 'beffrois', 'gaufre', ['31', ''], { sourceB: de(rentree, 1, 'vainqueur') })
  match(rentree, 'demie', 1, '2026-11-10', '12:20', 'perm', 'vitraux', ['4', '22'], { sourceA: de(rentree, 2, 'vainqueur'), sourceB: de(rentree, 3, 'vainqueur') })
  match(rentree, 'petite-finale', 0, '2026-11-12', '11:55', 'gaufre', 'perm', ['1', ''], { sourceA: de(rentree, 4, 'perdant'), sourceB: de(rentree, 5, 'perdant') })
  match(rentree, 'finale', 0, '2026-11-12', '12:20', 'beffrois', 'vitraux', ['3', '2'], { tirsAuBut: { a: 3, b: 2 }, sourceA: de(rentree, 4, 'vainqueur'), sourceB: de(rentree, 5, 'vainqueur') })

  return {
    version: VERSION,
    aujourdhui: '2027-02-04',
    reglages: {
      nomBde: 'TDADDICT',
      mandat: '2026-2027',
      parties: { tournois: true, pulls: true },
      accueil: 'Tout ce qui se passe au lycée avec le BDE.',
      ouNousTrouver: 'Au stand du BDE, dans la cour, pendant la première pause du midi.',
      classes: CLASSES,
    },
    membres: [
      { id: 'm1', nom: 'Présidence (exemple)', mail: 'presidence@exemple.fr' },
      { id: 'm2', nom: 'Sport (exemple)', mail: 'sport@exemple.fr' },
      { id: 'm3', nom: 'Trésorerie (exemple)', mail: 'tresorerie@exemple.fr' },
    ],
    tournois: [foot, basket, rentree],
    equipes,
    joueurs,
    inscriptions,
    matchs,
    anciens: {},
    ventes: [
      {
        id: 'pulls', slug: 'pulls', genre: 'pulls', lettres: 'P', nom: 'Les pulls du lycée', couleur: 'lilas', motif: null, active: true,
        texte: 'Tu choisis ta couleur et ta taille ici. Ta famille paie sur École Directe. Tu récupères ton pull au lycée.',
        debut: '2027-01-11', finVente: '2027-02-19', limitePaiement: '2027-02-19', livraison: null,
        explication: 'dans le porte-monnaie ouvert par le lycée (chemin exact à confirmer par la comptable)',
        explicationEcole: '', image: null, produits: [PULL],
      },
      {
        id: 'saint-valentin', slug: 'saint-valentin-2027', genre: 'evenement', lettres: 'SV', nom: 'Saint-Valentin', couleur: 'rose', motif: 'coeurs', active: false,
        texte: 'Fais livrer une rose ou des chocolats, avec ton petit mot. Anonyme ou signé, à toi de voir.',
        debut: '2027-02-01', finVente: '2027-02-09', limitePaiement: '2027-02-11', livraison: '2027-02-15', explication: 'au stand du BDE, de 11 h 50 à 13 h 40', explicationEcole: '', image: null,
        produits: [
          { ...A_LIVRER, id: 'rose', nom: 'Rose', prix: 200, paiement: 'sur-place', stockMax: 150 },
          { ...A_LIVRER, id: 'chocolats', nom: 'Boîte de chocolats', prix: 300, paiement: 'sur-place', stockMax: 60 },
        ],
      },
      {
        id: 'noel', slug: 'noel-2026', genre: 'evenement', lettres: 'NO', nom: 'Noël', couleur: 'vert', motif: 'boules', active: true,
        texte: 'Des chocolats livrés en classe avant les vacances.',
        debut: '2026-11-30', finVente: '2026-12-11', limitePaiement: '2026-12-14', livraison: '2026-12-17', explication: 'au stand du BDE, de 11 h 50 à 13 h 40', explicationEcole: '', image: null,
        produits: [{ ...A_LIVRER, id: 'chocolats-noel', nom: 'Boîte de chocolats', prix: 300, paiement: 'sur-place', stockMax: 60 }],
      },
    ],
    ...exemplesBoutique(),
  }
}
