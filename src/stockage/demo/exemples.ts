import type { Equipe, Inscription, Match, Place, Tour } from '../../domaine/types.ts'
import { VERSION, type BaseDemo } from './base.ts'

/*
 * Exemples de la démo. TOUT est inventé : équipes, scores, prix.
 * La démo se passe toujours le jeudi 4 février 2027.
 */

const TERRAIN = 'Terrain de la cour'

const equipe = (tournoiId: string, id: string, nom: string, poule: string | null = null): Equipe => ({ id, tournoiId, nom, poule })

const place = (p: string): Place => (p.startsWith('?') ? { attente: p.slice(1) } : { equipeId: p })

type Options = Partial<Pick<Match, 'poule' | 'pause' | 'tirsAuBut' | 'forfait'>>

let compteur = 0
function match(tournoiId: string, tour: Tour, jour: string, debut: string, a: string, b: string, score: [number, number] | null, options: Options = {}): Match {
  compteur += 1
  return {
    id: `m${compteur}`, tournoiId, numero: compteur, tour, poule: null, jour, pause: 1, debut, terrain: TERRAIN,
    a: place(a), b: place(b), score: score && { a: score[0], b: score[1] }, tirsAuBut: null, forfait: null, ...options,
  }
}

export function creerExemples(): BaseDemo {
  compteur = 0

  const equipes: Equipe[] = [
    equipe('foot-hiver', 'cloitres', 'Les Cloîtrés', 'A'),
    equipe('foot-hiver', 'cantine', 'Inter Cantine', 'A'),
    equipe('foot-hiver', 'rosace', 'FC Rosace', 'A'),
    equipe('foot-hiver', 'gargouilles', 'Les Gargouilles', 'A'),
    equipe('foot-hiver', 'vitrail', 'AS Vitrail', 'B'),
    equipe('foot-hiver', 'racing', 'Racing Récré', 'B'),
    equipe('foot-hiver', 'preau', 'Olympique Préau', 'B'),
    equipe('foot-hiver', 'arcs', 'Les Arcs-Boutants', 'B'),
    equipe('basket', 'paniers', 'Les Paniers Percés'),
    equipe('basket', 'chapelle', 'Air Chapelle'),
    equipe('basket', 'suspension', 'Points de Suspension'),
    equipe('basket', 'rebond', 'Rebond Général'),
    equipe('basket', 'lancer', 'Lancer Franc-Jeu'),
    equipe('foot-rentree', 'beffrois', 'Les Beffrois'),
    equipe('foot-rentree', 'gaufre', 'FC Gaufre'),
    equipe('foot-rentree', 'united', 'Rosace United'),
    equipe('foot-rentree', 'real', 'Real Cloître'),
    equipe('foot-rentree', 'perm', 'Atlético Perm'),
    equipe('foot-rentree', 'vitraux', 'Les Vitraux'),
    equipe('foot-rentree', 'frites', 'Inter Frites'),
  ]

  const inscriptions: Inscription[] = [
    ...equipes.map((e): Inscription => ({ id: `i-${e.id}`, tournoiId: e.tournoiId, nomDemande: e.nom, etat: 'validee', equipeId: e.id })),
    { id: 'i-dunk', tournoiId: 'basket', nomDemande: 'Dunkerque Dunk', etat: 'attente', equipeId: null },
  ]

  const A = { poule: 'A' }
  const B = { poule: 'B' }
  const matchs: Match[] = [
    // Foot d'hiver : 9 matchs joués, 1 score à saisir, 6 à venir
    match('foot-hiver', 'poule', '2027-01-19', '11:55', 'cloitres', 'cantine', [2, 1], A),
    match('foot-hiver', 'poule', '2027-01-19', '12:15', 'rosace', 'gargouilles', [1, 1], A),
    match('foot-hiver', 'poule', '2027-01-21', '11:55', 'vitrail', 'racing', [3, 2], B),
    match('foot-hiver', 'poule', '2027-01-21', '12:15', 'preau', 'arcs', [2, 2], B),
    match('foot-hiver', 'poule', '2027-01-26', '11:55', 'cloitres', 'gargouilles', [0, 2], A),
    match('foot-hiver', 'poule', '2027-01-26', '12:15', 'cantine', 'rosace', [1, 3], A),
    match('foot-hiver', 'poule', '2027-01-28', '11:55', 'vitrail', 'arcs', [1, 0], B),
    match('foot-hiver', 'poule', '2027-01-28', '12:15', 'racing', 'preau', [0, 3], { ...B, forfait: 'a' }),
    match('foot-hiver', 'poule', '2027-02-02', '11:55', 'gargouilles', 'cantine', [2, 0], A),
    match('foot-hiver', 'poule', '2027-02-02', '12:15', 'cloitres', 'rosace', null, A),
    match('foot-hiver', 'poule', '2027-02-04', '11:55', 'vitrail', 'preau', null, B),
    match('foot-hiver', 'poule', '2027-02-04', '12:15', 'arcs', 'racing', null, B),
    match('foot-hiver', 'demie', '2027-02-09', '11:55', '?1er poule A', '?2e poule B', null),
    match('foot-hiver', 'demie', '2027-02-09', '12:20', '?1er poule B', '?2e poule A', null),
    match('foot-hiver', 'petite-finale', '2027-02-11', '11:55', '?Perdant demie 1', '?Perdant demie 2', null),
    match('foot-hiver', 'finale', '2027-02-11', '12:20', '?Vainqueur demie 1', '?Vainqueur demie 2', null),
    // Foot de rentrée : 7 équipes, Les Beffrois passent directement en demi-finale
    match('foot-rentree', 'quart', '2026-11-03', '11:55', 'gaufre', 'united', [3, 1]),
    match('foot-rentree', 'quart', '2026-11-03', '12:20', 'real', 'perm', [0, 2]),
    match('foot-rentree', 'quart', '2026-11-05', '12:50', 'vitraux', 'frites', [2, 1], { pause: 2 }),
    match('foot-rentree', 'demie', '2026-11-10', '11:55', 'beffrois', 'gaufre', [2, 0]),
    match('foot-rentree', 'demie', '2026-11-10', '12:20', 'perm', 'vitraux', [1, 2]),
    match('foot-rentree', 'petite-finale', '2026-11-12', '11:55', 'gaufre', 'perm', [1, 0]),
    match('foot-rentree', 'finale', '2026-11-12', '12:20', 'beffrois', 'vitraux', [1, 1], { tirsAuBut: { a: 3, b: 2 } }),
  ]

  return {
    version: VERSION,
    aujourdhui: '2027-02-04',
    reglages: {
      nomBde: 'TDADDICT',
      mandat: '2026-2027',
      parties: { tournois: true, pulls: true },
      accueil: 'Tout ce qui se passe au lycée avec le BDE.',
      ouNousTrouver: 'Au stand du BDE, dans la cour, pendant la première pause du midi.',
    },
    tournois: [
      {
        id: 'foot-hiver', slug: 'foot-hiver', nom: "Foot d'hiver", sport: 'foot', format: 'poules', publie: true, termine: false,
        placesMax: 8, joueursParEquipe: 5, remplacantsMax: 3, cloture: '2027-01-12',
        jours: ['2027-01-19', '2027-01-21', '2027-01-26', '2027-01-28', '2027-02-02', '2027-02-04', '2027-02-09', '2027-02-11', '2027-02-16', '2027-02-18'],
      },
      {
        id: 'basket', slug: 'basket-printemps', nom: 'Basket de printemps', sport: 'basket', format: 'poules', publie: true, termine: false,
        placesMax: 8, joueursParEquipe: 5, remplacantsMax: 3, cloture: '2027-02-19',
        jours: ['2027-03-09', '2027-03-11', '2027-03-16', '2027-03-18', '2027-03-23', '2027-03-25', '2027-03-30', '2027-04-01', '2027-04-06', '2027-04-08'],
      },
      {
        id: 'foot-rentree', slug: 'foot-rentree', nom: 'Foot de rentrée', sport: 'foot', format: 'elimination', publie: true, termine: true,
        placesMax: 8, joueursParEquipe: 5, remplacantsMax: 3, cloture: '2026-10-15',
        jours: ['2026-11-03', '2026-11-05', '2026-11-10', '2026-11-12'],
      },
    ],
    equipes,
    inscriptions,
    matchs,
    ventes: [
      {
        id: 'pulls', slug: 'pulls', genre: 'pulls', nom: 'Les pulls du lycée', couleur: 'lilas', motif: null, active: true,
        texte: 'Tu choisis ta couleur et ta taille ici. Ta famille paie sur École Directe. Tu récupères ton pull au lycée.',
        debut: '2027-01-11', finVente: '2027-02-19', limitePaiement: '2027-02-19', livraison: null,
        produits: [{ id: 'pull', nom: 'Pull du lycée', prix: 3500, paiement: 'ecole-directe', stockMax: null }],
      },
      {
        id: 'saint-valentin', slug: 'saint-valentin-2027', genre: 'evenement', nom: 'Saint-Valentin', couleur: 'rose', motif: 'coeurs', active: false,
        texte: 'Fais livrer une rose ou des chocolats, avec ton petit mot. Anonyme ou signé, à toi de voir.',
        debut: '2027-02-01', finVente: '2027-02-09', limitePaiement: '2027-02-11', livraison: '2027-02-15',
        produits: [
          { id: 'rose', nom: 'Une rose', prix: 200, paiement: 'sur-place', stockMax: 150 },
          { id: 'chocolats', nom: 'Une boîte de chocolats', prix: 300, paiement: 'sur-place', stockMax: 60 },
        ],
      },
      {
        id: 'noel', slug: 'noel-2026', genre: 'evenement', nom: 'Noël', couleur: 'vert', motif: 'boules', active: true,
        texte: 'Des chocolats livrés en classe avant les vacances.',
        debut: '2026-11-30', finVente: '2026-12-11', limitePaiement: '2026-12-14', livraison: '2026-12-17',
        produits: [{ id: 'chocolats-noel', nom: 'Une boîte de chocolats', prix: 300, paiement: 'sur-place', stockMax: 60 }],
      },
    ],
  }
}
