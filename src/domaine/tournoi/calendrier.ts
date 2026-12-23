import { ajouterJours, enHeure, enMinutes, jourSansNom, midiPossible, nomDuJour } from '../dates.ts'
import type { Durees, Equipe, Heure, Jour, JourDeSemaine, Libres, Match, NumeroPause, Pauses, Tournoi } from '../types.ts'
import { equipeDe, equipesPossibles, lireArbre, type Arbre } from './arbre.ts'
import { dureeMatch, horaireDe, longueurPause, miTempsMaximum } from './capacite.ts'
import { libresEnsemble, ORDRE_TOURS } from './format.ts'
import { hasard, type Hasard } from './hasard.ts'

/*
 * Le moteur du calendrier. Il reçoit les réglages, les équipes, les matchs et la date.
 * Il renvoie une proposition et n'enregistre rien : la démo et le vrai site utilisent le même.
 */

/** Un match d'un autre tournoi, sur le même terrain. */
export interface Bloc { jour: Jour; terrain: string; debut: number; fin: number }

export interface Situation {
  t: Tournoi
  equipes: Equipe[]
  matchs: Match[]
  libres: Record<string, Libres>
  blocs: Bloc[]
  aujourdhui: Jour
  /** Déplacer aussi les matchs du jour pas encore joués. */
  inclureAujourdhui?: boolean
  /** Les durées avant le changement : un match qui ne bouge pas garde sa longueur. */
  avant?: Tournoi
  graine?: number
}

interface Case { jour: Jour; pause: NumeroPause; terrain: string }
interface Pose extends Case { rang: number }

export interface Placement extends Pose { debut: Heure }

export interface Probleme { match: string; raison: string }

export interface Proposition {
  /** Tous les matchs, avec leur nouvelle place. */
  matchs: Match[]
  problemes: Probleme[]
}

const cle = (c: Case) => `${c.jour}|${c.pause}|${c.terrain}`
const PETIT = new Intl.ListFormat('fr')
export const enumerer = (mots: string[]) => PETIT.format(mots)

/** Tout ce qu'on calcule une fois pour toutes, avant de placer les matchs. */
class Plateau {
  readonly s: Situation
  readonly arbre: Arbre
  readonly cases: Case[]
  readonly aJouer: Match[]
  readonly connues = new Map<string, [string | null, string | null]>()
  private readonly possibles = new Map<string, string[]>()
  private readonly pauses = new Map<string, NumeroPause[]>()

  constructor(s: Situation) {
    this.s = s
    this.arbre = lireArbre(s.t, s.equipes, s.matchs)
    const numeros: NumeroPause[] = s.t.pauses.etatDeuxieme === 'jamais' ? [1] : [1, 2]
    this.cases = s.t.jours.toSorted().flatMap((jour) => numeros.flatMap((pause) => s.t.terrains.map((terrain) => ({ jour, pause, terrain }))))
    this.aJouer = s.matchs.filter((m) => !m.annule && !this.arbre.places.get(m.id)!.sansJouer)
    for (const m of this.aJouer) {
      const p = this.arbre.places.get(m.id)!
      this.connues.set(m.id, [equipeDe(p.a), equipeDe(p.b)])
      this.possibles.set(m.id, [...equipesPossibles(p.a, this.arbre, s.equipes), ...equipesPossibles(p.b, this.arbre, s.equipes)])
    }
    for (const m of this.aJouer) this.pauses.set(m.id, this.lirePauses(m))
  }

  /** Joué, passé, ou prévu aujourd'hui : ne bouge jamais tout seul. */
  fige(m: Match): boolean {
    const { aujourdhui, inclureAujourdhui, t } = this.s
    if (m.score) return true
    if (!m.jour) return false
    if (m.jour < aujourdhui) return true
    return m.jour === aujourdhui && !inclureAujourdhui && t.jours.includes(aujourdhui)
  }

  private lirePauses(m: Match): NumeroPause[] {
    const etat = this.s.t.pauses.etatDeuxieme
    if (etat === 'jamais') return [1]
    if (etat === 'activee') return [1, 2]
    const [a, b] = this.connues.get(m.id)!
    if (!a || !b) return [1]
    const jours = this.s.t.jours.filter((j) => j > this.s.aujourdhui)
    return jours.some((j) => libresEnsemble(this.s.libres, a, b, j) & 1) ? [1] : [2]
  }

  equipesLibres(m: Match, c: Case): boolean {
    const [a, b] = this.connues.get(m.id)!
    return ((libresEnsemble(this.s.libres, a ?? '', b ?? '', c.jour) >> (c.pause - 1)) & 1) === 1
  }

  /** Au moins la moitié des équipes encore possibles sont libres. */
  assezLibres(m: Match, c: Case): boolean {
    const ids = this.possibles.get(m.id)!
    return 2 * ids.filter((e) => (libresEnsemble(this.s.libres, e, e, c.jour) >> (c.pause - 1)) & 1).length >= ids.length
  }

  pauseOk(m: Match, c: Case): boolean {
    return this.pauses.get(m.id)!.includes(c.pause)
  }

  duree(m: Match): number {
    return dureeMatch(this.fige(m) ? (this.s.avant ?? this.s.t) : this.s.t, m.tour)
  }

  /**
   * L'heure de chaque match d'une pause. Les matchs figés et ceux des autres tournois sont des blocs.
   * Renvoie null si tout ne tient pas.
   */
  horaires(c: Case, poses: { m: Match; rang: number }[], limite = this.s.t.durees.matchsParPause): Map<string, number> | null {
    const { t, blocs } = this.s
    const h = horaireDe(t, c.pause)
    const [ouvre, ferme] = [enMinutes(h.debut), enMinutes(h.fin)]
    const { entreMatchs, arrivee } = t.durees
    const fixes = blocs.filter((b) => b.jour === c.jour && b.terrain === c.terrain && b.debut < ferme && b.fin > ouvre).map((b) => [b.debut, b.fin] as [number, number])
    const heures = new Map<string, number>()
    const mobiles: { m: Match; rang: number }[] = []
    for (const p of poses) {
      if (!this.fige(p.m)) {
        mobiles.push(p)
        continue
      }
      const debut = enMinutes(p.m.debut)
      heures.set(p.m.id, debut)
      fixes.push([debut, debut + this.duree(p.m)])
    }
    if (mobiles.length === 0) return heures
    if (fixes.length + mobiles.length > limite) return null
    mobiles.sort((x, y) => x.rang - y.rang)

    if (fixes.length === 0) {
      // Une place vide avant un match reste vide : il ne change pas d'heure pour rien.
      const avecTrous = Math.max(...mobiles.map((p) => p.rang))
      for (const rangs of [avecTrous, mobiles.length]) {
        const durees = Array.from({ length: rangs }, (_, i) => {
          const occupant = rangs === mobiles.length ? mobiles[i] : mobiles.find((p) => p.rang === i + 1)
          return this.duree((occupant ?? mobiles[0]!).m)
        })
        const total = durees.reduce((x, y) => x + y, 0) + (rangs - 1) * entreMatchs
        if (total > ferme - ouvre) continue
        let debut = ouvre + Math.min(arrivee, ferme - ouvre - total)
        durees.forEach((d, i) => {
          const occupant = rangs === mobiles.length ? mobiles[i] : mobiles.find((p) => p.rang === i + 1)
          if (occupant) heures.set(occupant.m.id, debut)
          debut += d + entreMatchs
        })
        return heures
      }
      return null
    }

    // Autour des blocs : on essaie avec le temps d'arrivée, puis sans.
    for (const marge of [arrivee, 0]) {
      const pris = [...fixes]
      const essai = new Map<string, number>()
      let debut = ouvre + marge
      for (const { m } of mobiles) {
        const d = this.duree(m)
        for (let gene = pris.find(([x, y]) => debut < y + entreMatchs && debut + d + entreMatchs > x); gene; gene = pris.find(([x, y]) => debut < y + entreMatchs && debut + d + entreMatchs > x)) debut = gene[1] + entreMatchs
        if (debut + d > ferme) break
        essai.set(m.id, debut)
        pris.push([debut, debut + d])
      }
      if (essai.size === mobiles.length) return new Map([...heures, ...essai])
    }
    return null
  }
}

/** Une grille en cours de remplissage. */
class Grille {
  readonly p: Plateau
  readonly poses = new Map<string, Pose>()
  private readonly parCase = new Map<string, { m: Match; rang: number }[]>()
  private readonly parJour = new Map<Jour, Set<string>>()

  constructor(p: Plateau) {
    this.p = p
  }

  dans(c: Case) {
    return this.parCase.get(cle(c)) ?? []
  }

  joueCeJour(m: Match, jour: Jour): boolean {
    const equipes = this.parJour.get(jour)
    return equipes !== undefined && this.p.connues.get(m.id)!.some((e) => e !== null && equipes.has(e))
  }

  /** Un tour se joue après le précédent, un autre jour. */
  bornes(m: Match): [Jour, Jour] {
    let [apres, avant] = ['', '9999']
    const phase = ORDRE_TOURS[m.tour]
    for (const x of this.p.aJouer) {
      const pose = this.poses.get(x.id)
      if (!pose || x.id === m.id) continue
      if (ORDRE_TOURS[x.tour] < phase && pose.jour > apres) apres = pose.jour
      if (ORDRE_TOURS[x.tour] > phase && pose.jour < avant) avant = pose.jour
    }
    return [apres, avant]
  }

  tient(m: Match, c: Case, rang?: number): boolean {
    return this.p.horaires(c, [...this.dans(c), { m, rang: rang ?? this.rangLibre(c) }]) !== null
  }

  rangLibre(c: Case): number {
    const rangs = this.dans(c).map((x) => x.rang)
    let r = 1
    while (rangs.includes(r)) r += 1
    return r
  }

  poser(m: Match, c: Case, rang = this.rangLibre(c)) {
    this.poses.set(m.id, { jour: c.jour, pause: c.pause, terrain: c.terrain, rang })
    this.parCase.set(cle(c), [...this.dans(c), { m, rang }])
    const jour = this.parJour.get(c.jour) ?? new Set()
    for (const e of this.p.connues.get(m.id)!) if (e) jour.add(e)
    this.parJour.set(c.jour, jour)
  }

  retirer(m: Match) {
    const pose = this.poses.get(m.id)
    if (!pose) return
    this.poses.delete(m.id)
    this.parCase.set(cle(pose), this.dans(pose).filter((x) => x.m.id !== m.id))
    for (const e of this.p.connues.get(m.id)!) if (e) this.parJour.get(pose.jour)?.delete(e)
  }

  copie(): Grille {
    const g = new Grille(this.p)
    for (const m of this.p.aJouer) {
      const pose = this.poses.get(m.id)
      if (pose) g.poser(m, pose, pose.rang)
    }
    return g
  }
}

/** Pose les matchs phase par phase, au plus tôt. Ce qui ne trouve rien reste de côté. */
function remplir(g: Grille, aPoser: Match[], h: Hasard) {
  const { p } = g
  const futures = p.cases.filter((c) => c.jour > p.s.aujourdhui)
  for (const phase of new Set(aPoser.map((m) => ORDRE_TOURS[m.tour]).toSorted((x, y) => x - y))) {
    let restants = aPoser.filter((m) => ORDRE_TOURS[m.tour] === phase)
    const [apres, avant] = g.bornes(restants[0]!)
    const cases = futures.filter((c) => c.jour > apres && c.jour < avant)
    const charge = new Map<string, number>()
    for (const m of restants) for (const e of p.connues.get(m.id)!) if (e) charge.set(e, (charge.get(e) ?? 0) + 1)
    // Deuxième passage : un match de phase finale prend une place même si peu d'équipes y sont libres.
    for (const exigeant of [true, false]) {
      const possible = (m: Match, c: Case) => p.pauseOk(m, c) && p.equipesLibres(m, c) && (!exigeant || p.assezLibres(m, c))
      const reste = new Map(restants.map((m) => [m.id, cases.filter((c) => possible(m, c)).length]))
      for (const c of cases) {
        for (let encore = true; encore; ) {
          encore = false
          let choisi: Match | null = null
          let note = -Infinity
          for (const m of restants) {
            if (!possible(m, c) || g.joueCeJour(m, c.jour)) continue
            const [a, b] = p.connues.get(m.id)!
            const n = Math.max(charge.get(a ?? '') ?? 0, charge.get(b ?? '') ?? 0) * 1.5 - reste.get(m.id)! + (phase === 4 && m.tour === 'finale' ? -100 : 0) + h() * 2
            if (n > note) [choisi, note] = [m, n]
          }
          if (choisi && g.tient(choisi, c)) {
            g.poser(choisi, c)
            for (const e of p.connues.get(choisi.id)!) if (e) charge.set(e, charge.get(e)! - 1)
            const id = choisi.id
            restants = restants.filter((m) => m.id !== id)
            encore = true
          }
        }
        for (const m of restants) if (possible(m, c)) reste.set(m.id, reste.get(m.id)! - 1)
      }
      restants = restants.filter((m) => !depanner(g, m, cases, possible))
    }
    // S'il manque une place, c'est la petite finale qui saute : rien ne dépend d'elle.
    const finale = restants.find((m) => m.tour === 'finale')
    const petite = aPoser.find((m) => m.tour === 'petite-finale')
    const place = petite && g.poses.get(petite.id)
    if (finale && petite && place && p.pauseOk(finale, place) && p.equipesLibres(finale, place)) {
      g.retirer(petite)
      g.poser(finale, place, place.rang)
    }
  }
}

/** Fait de la place en décalant un seul match déjà posé du même tour. */
function depanner(g: Grille, m: Match, cases: Case[], possible: (m: Match, c: Case) => boolean): boolean {
  for (const c of cases) {
    if (!possible(m, c)) continue
    for (const { m: gene } of g.dans(c)) {
      if (g.p.fige(gene) || gene.verrouille || gene.tour !== m.tour) continue
      const place = g.poses.get(gene.id)!
      g.retirer(gene)
      if (!g.joueCeJour(m, c.jour) && g.tient(m, c, place.rang)) {
        g.poser(m, c, place.rang)
        const ailleurs = cases.find((x) => possible(gene, x) && !g.joueCeJour(gene, x.jour) && g.tient(gene, x))
        if (ailleurs) {
          g.poser(gene, ailleurs)
          return true
        }
        g.retirer(m)
      }
      g.poser(gene, place, place.rang)
    }
  }
  return false
}

/** Plus c'est bas, mieux c'est : tout placer, bouger peu, finir tôt, laisser souffler les équipes. */
function noter(g: Grille): number {
  const { p } = g
  let note = 0
  const jours = p.s.t.jours.toSorted()
  for (const m of p.aJouer) {
    const pose = g.poses.get(m.id)
    if (!pose) {
      note += m.tour === 'petite-finale' ? 5e8 : 1e9
      continue
    }
    if (m.jour && !p.fige(m) && (m.jour !== pose.jour || m.pause !== pose.pause)) note += p.connues.get(m.id)!.every((e) => e) ? 1e6 : 1e4
    note += jours.indexOf(pose.jour) * (m.tour === 'finale' ? 20 : 0.2)
    const veille = jours[jours.indexOf(pose.jour) - 1]
    if (m.tour === 'poule' && veille && g.joueCeJour(m, veille)) note += 0.5
  }
  return note
}

function versMatchs(g: Grille): Proposition {
  const { p } = g
  const heures = new Map<string, number>()
  for (const c of p.cases) for (const [id, debut] of p.horaires(c, g.dans(c)) ?? []) heures.set(id, debut)
  const problemes: Probleme[] = []
  const matchs = p.s.matchs.map((m): Match => {
    if (!p.connues.has(m.id)) return m.score ? m : { ...m, jour: null, debut: '' }
    if (p.fige(m)) return m
    const pose = g.poses.get(m.id)
    const debut = heures.get(m.id)
    if (!pose || debut === undefined) {
      problemes.push({ match: m.id, raison: raison(p, m) })
      return { ...m, jour: null, debut: '', verrouille: false }
    }
    return { ...m, ...pose, debut: enHeure(debut), reporte: false }
  })
  return { matchs, problemes }
}

function raison(p: Plateau, m: Match): string {
  const { t } = p.s
  const long = dureeMatch(t, m.tour)
  if (long > longueurPause(t, 1)) return `${long} minutes ne tiennent pas dans une pause de ${longueurPause(t, 1)}. Mi-temps maximum : ${miTempsMaximum(t, m.tour, 1)} minutes.`
  const [a, b] = p.connues.get(m.id)!
  if (a && b) {
    let ensemble = 0
    for (const j of t.jours) if (j > p.s.aujourdhui) ensemble |= libresEnsemble(p.s.libres, a, b, j)
    const semaine = [...new Set(t.jours.map(nomDuJour))].map((j) => `le ${j}`).join(' ou ')
    if (ensemble === 0) return `Ces deux équipes ne sont jamais libres en même temps ${semaine}.`
    if (ensemble === 2 && t.pauses.etatDeuxieme === 'jamais') return "Elles ne sont libres ensemble qu'à la deuxième pause, réglée sur « jamais »."
  }
  return m.tour === 'poule' ? "Il n'y a plus de place libre avant la suite du tournoi." : "Il n'y a plus de midi libre."
}

/** Le premier calendrier d'un tournoi. */
export function generer(s: Situation): Proposition {
  const p = new Plateau(s)
  const h = hasard(s.graine ?? 1)
  let meilleur: Grille | null = null
  let note = Infinity
  for (let i = 0; i < 60; i += 1) {
    const g = new Grille(p)
    remplir(g, p.aJouer, h)
    const n = noter(g)
    if (n < note) [meilleur, note] = [g, n]
  }
  return versMatchs(meilleur!)
}

/**
 * Le calendrier après un changement. On garde tout ce qui peut l'être, puis on compare plusieurs
 * façons de replacer le reste : celle qui déplace le moins de matchs gagne.
 */
export function recalculer(s: Situation): Proposition {
  const p = new Plateau(s)
  const base = new Grille(p)
  for (const m of p.aJouer) if (p.fige(m) && m.jour) base.poser(m, m as Pose, m.rang)
  const garder = (g: Grille, m: Match): boolean => {
    if (!m.jour || (m.jour <= s.aujourdhui && !(m.jour === s.aujourdhui && s.inclureAujourdhui))) return false
    const c = p.cases.find((x) => cle(x) === cle(m as Case))
    const [apres, avant] = g.bornes(m)
    if (!c || c.jour <= apres || c.jour >= avant || !g.tient(m, c, m.rang)) return false
    // Une place choisie à la main l'a été avec l'accord des capitaines.
    if (!m.verrouille && (g.joueCeJour(m, c.jour) || !p.equipesLibres(m, c) || (p.connues.get(m.id)!.every((e) => e) && !p.pauseOk(m, c)))) return false
    g.poser(m, c, m.rang)
    return true
  }
  const mobiles = p.aJouer.filter((m) => !p.fige(m)).toSorted((x, y) => `${x.jour ?? '9'}${x.debut}`.localeCompare(`${y.jour ?? '9'}${y.debut}`))
  for (const m of mobiles.filter((x) => x.verrouille)) garder(base, m)
  const h = hasard(s.graine ?? 1)
  let meilleur: Grille | null = null
  let note = Infinity
  // 5 : ne libérer aucun match. 0 : tout remettre à plat. Entre les deux : à partir d'un tour.
  for (const depuis of [5, 4, 3, 2, 1, 0]) {
    const garde = base.copie()
    const aPoser = mobiles.filter((m) => !garde.poses.has(m.id) && (ORDRE_TOURS[m.tour] >= depuis || !garder(garde, m)))
    for (let i = 0; i < (aPoser.length === 0 ? 1 : 25); i += 1) {
      const g = garde.copie()
      if (aPoser.length > 0) remplir(g, aPoser, h)
      const n = noter(g)
      if (n < note) [meilleur, note] = [g, n]
    }
    if (note < 1e4) break
  }
  return versMatchs(meilleur!)
}

export interface PlacePossible extends Placement {
  statut: 'libre' | 'si' | 'echange'
  /** Pourquoi il faut un accord, ou ce que fait l'échange. */
  raisons: string[]
  echangeAvec: string | null
}

/** Où peut-on mettre ce match à la main ? Les places impossibles ne sont pas proposées. */
export function placesPour(s: Situation, id: string, nom: (equipe: string) => string): PlacePossible[] {
  const p = new Plateau(s)
  const m = p.aJouer.find((x) => x.id === id)
  if (!m || m.score) return []
  const g = new Grille(p)
  for (const x of p.aJouer) if (x.id !== id && x.jour) g.poser(x, x as Pose, x.rang)
  const [apres, avant] = g.bornes(m)
  const liste: PlacePossible[] = []
  const ici = m.jour ? cle(m as Case) : ''
  const pasLibres = (x: Match, c: Case) => p.connues.get(x.id)!.filter((e): e is string => e !== null && ((libresEnsemble(s.libres, e, e, c.jour) >> (c.pause - 1)) & 1) === 0)
  for (const c of p.cases) {
    if (c.jour < s.aujourdhui || c.jour <= apres || c.jour >= avant || cle(c) === ici) continue
    const memePause = g.dans(c).some((x) => p.connues.get(x.m.id)!.some((e) => e && p.connues.get(id)!.includes(e)))
    if (!memePause && g.tient(m, c)) {
      const rang = g.rangLibre(c)
      const absents = pasLibres(m, c)
      const raisons = [
        ...absents.map((e) => `${nom(e)} n'a pas indiqué cette pause. Il faut l'accord du capitaine.`),
        ...(g.joueCeJour(m, c.jour) ? ['Une des équipes joue déjà ce jour-là.'] : []),
        ...(c.jour === s.aujourdhui ? ["C'est aujourd'hui : préviens les deux équipes."] : []),
      ]
      liste.push({ ...c, rang, debut: enHeure(p.horaires(c, [...g.dans(c), { m, rang }])!.get(id)!), statut: raisons.length ? 'si' : 'libre', raisons, echangeAvec: null })
      continue
    }
    if (!m.jour || p.fige(m)) continue
    for (const { m: autre, rang } of g.dans(c)) {
      if (p.fige(autre) || autre.verrouille) continue
      const essai = g.copie()
      essai.retirer(autre)
      const chezMoi = m as Case
      const bornesAutre = g.bornes(autre)
      const autreOk = m.jour > bornesAutre[0] && m.jour < bornesAutre[1] && p.equipesLibres(autre, chezMoi) && !essai.joueCeJour(autre, m.jour) && essai.tient(autre, chezMoi, m.rang)
      if (!autreOk || !p.equipesLibres(m, c) || essai.joueCeJour(m, c.jour) || !essai.tient(m, c, rang)) continue
      const debut = p.horaires(c, [...essai.dans(c), { m, rang }])!.get(id)!
      liste.push({ ...c, rang, debut: enHeure(debut), statut: 'echange', raisons: [], echangeAvec: autre.id })
    }
  }
  const ordre = { libre: 0, si: 1, echange: 2 }
  return liste.toSorted((x, y) => ordre[x.statut] - ordre[y.statut] || `${x.jour}${x.debut}`.localeCompare(`${y.jour}${y.debut}`))
}

/** Refait les heures d'une case après un déplacement à la main. */
export function heuresDeLaCase(s: Situation, c: Case): Map<string, Heure> {
  const p = new Plateau(s)
  const poses = p.aJouer.filter((m) => m.jour === c.jour && m.pause === c.pause && m.terrain === c.terrain).map((m) => ({ m, rang: m.rang }))
  return new Map([...(p.horaires(c, poses) ?? [])].map(([id, debut]) => [id, enHeure(debut)]))
}

export interface Changement { jours?: Jour[]; pauses?: Pauses; durees?: Durees }
export interface Solution { texte: string; changement: Changement }

/** Des solutions déjà essayées : on n'affiche que celles qui marchent. */
export function solutions(s: Situation): Solution[] {
  const { t, aujourdhui } = s
  const marche = (changement: Changement): string | null => {
    const r = recalculer({ ...s, t: { ...t, ...changement }, avant: s.avant ?? t })
    if (r.problemes.length > 0) return null
    const finale = r.matchs.find((m) => m.tour === 'finale')?.jour
    return finale ? `finale le ${jourSansNom(finale)}` : 'tout tient'
  }
  const liste: Solution[] = []
  const essayer = (texte: string, changement: Changement): boolean => {
    const effet = marche(changement)
    if (effet) liste.push({ texte: `${texte} : ${effet}`, changement })
    return effet !== null
  }
  const dernier = t.jours.toSorted().at(-1) ?? aujourdhui
  const depart = dernier > aujourdhui ? dernier : aujourdhui
  const semaine = new Set(t.jours.map(nomDuJour))
  const libres: Jour[] = []
  for (let j = ajouterJours(aujourdhui, 1); j <= ajouterJours(depart, 30); j = ajouterJours(j, 1)) if (midiPossible(j) && !t.jours.includes(j)) libres.push(j)
  const habituels = libres.filter((j) => j > dernier && semaine.has(nomDuJour(j)))
  for (let n = 1; n <= 4; n += 1) {
    const ajout = habituels.slice(0, n)
    if (ajout.length === n && essayer(`Ajouter ${n === 1 ? 'le' : `${n} midis,`} ${enumerer(ajout.map(jourSansNom))}`, { jours: [...t.jours, ...ajout].toSorted() })) break
  }
  for (const j of libres.filter((x) => !semaine.has(nomDuJour(x)))) if (essayer(`Ajouter le ${nomDuJour(j)} ${jourSansNom(j)}`, { jours: [...t.jours, j].toSorted() })) break
  if (t.pauses.etatDeuxieme !== 'activee') essayer('Activer la deuxième pause', { pauses: { ...t.pauses, etatDeuxieme: 'activee' } })
  for (let m = t.durees.miTemps - 1; m >= 5; m -= 1) if (essayer(`Mi-temps de ${m} minutes`, { durees: { ...t.durees, miTemps: m } })) break
  return liste
}

export type { JourDeSemaine }
