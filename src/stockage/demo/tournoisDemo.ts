import { ajouterJours, enMinutes, heureLisible, jourLong } from '../../domaine/dates.ts'
import { etatMatch } from '../../domaine/etats.ts'
import { enPhrase, equipeDe, lireArbre, nomDeSource, nomDuMatch, type Arbre, type Occupant } from '../../domaine/tournoi/arbre.ts'
import { enumerer, generer, heuresDeLaCase, placesPour, recalculer, solutions, type Bloc, type Changement, type Situation } from '../../domaine/tournoi/calendrier.ts'
import { dureeMatch, reglagesImpossibles } from '../../domaine/tournoi/capacite.ts'
import { construire } from '../../domaine/tournoi/format.ts'
import { hasard, melanger } from '../../domaine/tournoi/hasard.ts'
import { erreurDossier, lireCode, nettoyer, nomJoueur, nouveauCode, simplifier } from '../../domaine/tournoi/inscription.ts'
import { scoreRefuse, statistiques, type SaisieScore } from '../../domaine/tournoi/statistiques.ts'
import type { Cote, Dossier, Inscription, Joueur, Match, Source, Tournoi } from '../../domaine/types.ts'
import type {
  Alerte, Apercu, FeuilleMatch, GestionTournois, JoueurPublic, LigneApercu, LigneStat, MatchAffiche, MonEquipe, ReglagesTournoi,
  Reponse, ResultatScore, ResumeBde, Stockage, Suite, TournoiBde, TournoiComplet, TournoiResume,
} from '../contrat.ts'
import type { BaseDemo } from './base.ts'

const oui = <T,>(valeur: T): Reponse<T> => ({ ok: true, valeur })
const non = (message: string, motif: 'refuse' | 'complet' | 'perime' | 'introuvable' = 'refuse'): Reponse<never> => ({ ok: false, motif, message })
const PERDU = non("Ce tournoi n'existe plus.", 'introuvable')
const SANS_MATCH = non("Ce match n'existe plus.", 'introuvable')

const equipesDe = (b: BaseDemo, t: Tournoi) => b.equipes.filter((e) => e.tournoiId === t.id)
const matchsDe = (b: BaseDemo, t: Tournoi) => b.matchs.filter((m) => m.tournoiId === t.id)
const dossiersDe = (b: BaseDemo, t: Tournoi) => b.inscriptions.filter((i) => i.tournoiId === t.id)
const occupent = (b: BaseDemo, t: Tournoi) => dossiersDe(b, t).filter((i) => i.etat !== 'refusee')
const nomEquipe = (b: BaseDemo, id: string) => b.equipes.find((e) => e.id === id)?.nom ?? 'Équipe retirée'
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`

function publics(b: BaseDemo, equipe: string, vraisNoms: boolean): JoueurPublic[] {
  return b.joueurs.filter((j) => j.equipeId === equipe).map((j, i) => {
    const cache = j.cache && !vraisNoms
    return { id: j.id, equipeId: equipe, nom: cache ? `Joueur ${i + 1}` : nomJoueur(j), classe: cache ? '' : j.classe, retire: j.retire }
  })
}

/* ---------- Lire ---------- */

function afficher(b: BaseDemo, t: Tournoi, arbre: Arbre): MatchAffiche[] {
  const matchs = matchsDe(b, t)
  const noms = new Map(equipesDe(b, t).flatMap((e) => publics(b, e.id, false)).map((j) => [j.id, j.nom]))
  const nom = (o: Occupant) => ('equipe' in o ? nomEquipe(b, o.equipe) : 'attend' in o ? nomDeSource(o.attend, matchs) : 'Personne')
  const buteurs = (m: Match, c: Cote) =>
    m.buteurs.filter((x) => x.cote === c).map((x) => (x.joueur ? `${noms.get(x.joueur) ?? 'Joueur effacé'}${x.n > 1 ? ` (${x.n})` : ''}` : `contre son camp${x.n > 1 ? ` (${x.n})` : ''}`))
  return matchs
    .map((m): MatchAffiche => {
      const p = arbre.places.get(m.id)!
      return {
        ...m, tournoiNom: t.nom, tournoiSlug: t.slug, regles: t.regles, titre: nomDuMatch(m),
        idA: equipeDe(p.a), idB: equipeDe(p.b), nomA: nom(p.a), nomB: nom(p.b), sansJouer: p.sansJouer,
        buteursA: buteurs(m, 'a'), buteursB: buteurs(m, 'b'),
        horaireChange: !m.score && m.changeLe !== null && b.aujourdhui <= ajouterJours(m.changeLe, 7),
      }
    })
    .toSorted((x, y) => `${x.jour ?? '9'}${x.debut}`.localeCompare(`${y.jour ?? '9'}${y.debut}`) || x.numero - y.numero)
}

/** Un calendrier en brouillon reste invisible pour les élèves. */
const visibles = (b: BaseDemo, t: Tournoi, arbre: Arbre) => (t.calendrier === 'publie' ? afficher(b, t, arbre) : [])

function resumer(b: BaseDemo, t: Tournoi, arbre: Arbre, matchs: MatchAffiche[]): TournoiResume {
  const finale = matchs.find((m) => m.tour === 'finale')
  const gagnant = finale && equipeDe(arbre.places.get(finale.id)!.vainqueur)
  const aJouer = matchs.filter((m) => !m.annule && !m.sansJouer)
  return {
    ...t,
    placesPrises: occupent(b, t).length,
    enAttente: dossiersDe(b, t).filter((i) => i.etat === 'attente').length,
    matchsJoues: aJouer.filter((m) => m.score).length,
    matchsTotal: aJouer.length,
    champion: gagnant ? nomEquipe(b, gagnant) : null,
  }
}

function completer(b: BaseDemo, t: Tournoi, pourBde: boolean): TournoiComplet {
  const equipes = equipesDe(b, t)
  const arbre = lireArbre(t, equipes, matchsDe(b, t))
  const matchs = pourBde ? afficher(b, t, arbre) : visibles(b, t, arbre)
  const montrer = pourBde || t.calendrier === 'publie'
  const joueurs = equipes.flatMap((e) => publics(b, e.id, false))
  const s = statistiques(equipes, b.joueurs.filter((j) => equipes.some((e) => e.id === j.equipeId)), montrer ? matchsDe(b, t) : [])
  const ligne = (l: { equipe: string; total: number; matchs: number; rang: number }): LigneStat => ({ nom: nomEquipe(b, l.equipe), equipe: '', total: l.total, matchs: l.matchs, rang: l.rang })
  return {
    tournoi: resumer(b, t, arbre, matchs),
    equipes: equipes.map((e) => ({ id: e.id, nom: e.nom, poule: montrer ? e.poule : null, abandon: e.abandon !== null })),
    matchs,
    classements: montrer ? [...arbre.classements].map(([poule, c]) => ({ poule, fini: c.fini, lignes: c.lignes.map((l) => ({ ...l, nom: nomEquipe(b, l.equipe) })) })) : [],
    stats: {
      buteurs: s.buteurs.map((l) => ({ nom: joueurs.find((j) => j.id === l.joueur)!.nom, equipe: nomEquipe(b, l.equipe), total: l.total, matchs: l.matchsEquipe, rang: l.rang })),
      attaque: s.attaque.map(ligne),
      defense: s.defense.map(ligne),
      aAttendre: s.aAttendre.map((e) => nomEquipe(b, e)),
      attribues: s.attribues,
      total: s.total,
    },
  }
}

export const resumesTournois = (b: BaseDemo, brouillons = false): TournoiResume[] =>
  b.tournois.filter((t) => t.publie || brouillons).map((t) => {
    const arbre = lireArbre(t, equipesDe(b, t), matchsDe(b, t))
    return resumer(b, t, arbre, brouillons ? afficher(b, t, arbre) : visibles(b, t, arbre))
  })

export const matchsPublics = (b: BaseDemo): MatchAffiche[] =>
  b.tournois
    .filter((t) => t.publie)
    .flatMap((t) => visibles(b, t, lireArbre(t, equipesDe(b, t), matchsDe(b, t))))
    .toSorted((x, y) => `${x.jour ?? '9'}${x.debut}`.localeCompare(`${y.jour ?? '9'}${y.debut}`))

function situation(b: BaseDemo, t: Tournoi): Situation {
  const blocs: Bloc[] = b.tournois
    .filter((x) => x.id !== t.id && x.calendrier === 'publie')
    .flatMap((x) => matchsDe(b, x).flatMap((m) => (m.jour && !m.annule ? [{ jour: m.jour, terrain: m.terrain, debut: enMinutes(m.debut), fin: enMinutes(m.debut) + dureeMatch(x, m.tour) }] : [])))
  const libres = Object.fromEntries(dossiersDe(b, t).flatMap((i) => (i.equipeId ? [[i.equipeId, i.dossier.libres]] : [])))
  return { t, equipes: equipesDe(b, t), matchs: matchsDe(b, t), libres, blocs, aujourdhui: b.aujourdhui, graine: t.version }
}

function alertesDe(b: BaseDemo, t: Tournoi): Alerte[] {
  if (t.calendrier === 'aucun' || t.termine) return []
  const s = situation(b, t)
  const arbre = lireArbre(t, s.equipes, s.matchs)
  const commun = { tournoiId: t.id, tournoiNom: t.nom }
  const alertes: Alerte[] = arbre.aTirer.map((x) => ({ ...commun, genre: 'tirage', cle: x.cle, texte: `Égalité parfaite entre ${enumerer(x.equipes.map((e) => nomEquipe(b, e)))}. Il faut un tirage au sort.` }))
  for (const m of afficher(b, t, arbre)) {
    if (m.score || m.annule || m.sansJouer) continue
    if (!m.jour) alertes.push({ ...commun, genre: 'a-placer', match: m.id, texte: `${m.titre}, ${m.nomA} contre ${m.nomB} : pas de date.` })
    else if (m.idA && m.idB && m.jour > b.aujourdhui && !m.verrouille) {
      const absents = [m.idA, m.idB].filter((e) => {
        const jour = jourLong(m.jour!).split(' ')[0] as 'mardi'
        return (((s.libres[e]?.[jour] ?? 3) >> (m.pause - 1)) & 1) === 0
      })
      if (absents.length) alertes.push({ ...commun, genre: 'indisponible', match: m.id, texte: `${m.titre} : ${enumerer(absents.map((e) => nomEquipe(b, e)))} n'${absents.length > 1 ? 'ont' : 'a'} pas indiqué cette pause (${jourLong(m.jour)}, ${heureLisible(m.debut)}).` })
    }
  }
  return alertes
}

/* ---------- Modifier ---------- */

const toucher = (t: Tournoi) => void (t.version += 1)

/** Un nouveau nom pour une adresse, sans accent ni espace, jamais deux fois le même. */
function adresse(nom: string, prises: string[]): string {
  const base = simplifier(nom).replace(/ /g, '-') || 'equipe'
  let essai = base
  for (let n = 2; prises.includes(essai); n += 1) essai = `${base}-${n}`
  return essai
}

function majTermine(b: BaseDemo, t: Tournoi) {
  const arbre = lireArbre(t, equipesDe(b, t), matchsDe(b, t))
  const fini = (m: Match | undefined) => !m || m.annule || m.score !== null || arbre.places.get(m.id)!.sansJouer
  const matchs = matchsDe(b, t)
  const finale = matchs.find((m) => m.tour === 'finale')
  t.termine = finale !== undefined && fini(finale) && fini(matchs.find((m) => m.tour === 'petite-finale'))
}

/** Copie le dossier validé dans la partie publique. Un joueur déjà connu garde ses buts. */
function publierEquipe(b: BaseDemo, i: Inscription) {
  let equipe = b.equipes.find((e) => e.id === i.equipeId)
  if (!equipe) {
    equipe = { id: adresse(i.dossier.nom, b.equipes.map((e) => e.id)), tournoiId: i.tournoiId, nom: i.dossier.nom, poule: null, abandon: null }
    b.equipes.push(equipe)
    i.equipeId = equipe.id
  }
  equipe.nom = i.dossier.nom
  const { id } = equipe
  const anciens = b.joueurs.filter((j) => j.equipeId === id)
  const cle = (j: { prenom: string; initiale: string }) => simplifier(`${j.prenom} ${j.initiale}`)
  let numero = Math.max(0, ...anciens.map((j) => Number(j.id.split('.').at(-1))))
  const nouveaux = i.dossier.joueurs.map((j): Joueur => {
    const connu = anciens.find((x) => cle(x) === cle(j))
    if (!connu) numero += 1
    return { ...j, id: connu?.id ?? `${id}.${numero}`, equipeId: id, retire: false }
  })
  const buteurs = new Set(b.matchs.flatMap((m) => m.buteurs.map((x) => x.joueur)))
  const partis = anciens.filter((j) => !nouveaux.some((x) => x.id === j.id) && buteurs.has(j.id)).map((j) => ({ ...j, retire: true }))
  b.joueurs = [...b.joueurs.filter((j) => j.equipeId !== id), ...nouveaux, ...partis]
  i.aRevalider = false
}

function retirerEquipe(b: BaseDemo, id: string | null) {
  if (!id) return
  b.equipes = b.equipes.filter((e) => e.id !== id)
  b.joueurs = b.joueurs.filter((j) => j.equipeId !== id)
}

function ajouterDossier(b: BaseDemo, t: Tournoi, d: Dossier, etat: Inscription['etat']): Reponse<Inscription> {
  if (occupent(b, t).length >= t.placesMax) return non(`Trop tard : les ${t.placesMax} places sont prises. Une place peut se libérer si une équipe est refusée.`, 'complet')
  const dossier = nettoyer(d)
  const erreur = erreurDossier(dossier, t, occupent(b, t).map((i) => i.dossier.nom))
  if (erreur) return non(erreur)
  let code = nouveauCode()
  while (b.inscriptions.some((i) => i.code === code)) code = nouveauCode()
  const i: Inscription = { id: `i-${b.inscriptions.length + 1}-${code.slice(0, 4)}`, tournoiId: t.id, dossier, etat, motif: '', aRevalider: false, equipeId: null, code }
  b.inscriptions.push(i)
  toucher(t)
  return oui(i)
}

const ouvertes = (b: BaseDemo, t: Tournoi) => t.publie && !t.termine && t.calendrier === 'aucun' && b.aujourdhui <= t.cloture

function garderAncien(b: BaseDemo, t: Tournoi) {
  b.anciens[t.id] = {
    reglages: structuredClone({ jours: t.jours, pauses: t.pauses, durees: t.durees }),
    matchs: matchsDe(b, t).map(({ id, jour, pause, rang, debut, terrain, verrouille, reporte, changeLe }) => ({ id, jour, pause, rang, debut, terrain, verrouille, reporte, changeLe })),
  }
}

const bouge = (x: Pick<Match, 'jour' | 'debut' | 'terrain'>, y: Pick<Match, 'jour' | 'debut' | 'terrain'>) => x.jour !== y.jour || (x.jour !== null && (x.debut !== y.debut || x.terrain !== y.terrain))

function annulable(b: BaseDemo, t: Tournoi): boolean {
  const ancien = b.anciens[t.id]
  if (!ancien) return false
  return matchsDe(b, t).every((m) => {
    const a = ancien.matchs.find((x) => x.id === m.id)
    return a !== undefined && (!bouge(a, m) || (m.score === null && (a.jour === null || a.jour >= b.aujourdhui)))
  })
}

/** Remplace les matchs d'un tournoi et note ceux dont l'horaire a changé. */
function poserMatchs(b: BaseDemo, t: Tournoi, nouveaux: Match[]) {
  const parId = new Map(nouveaux.map((m) => [m.id, m]))
  b.matchs = b.matchs.map((m) => {
    const n = parId.get(m.id)
    if (!n) return m
    return t.calendrier === 'publie' && bouge(m, n) ? { ...n, changeLe: b.aujourdhui } : n
  })
}

const quand = (m: Pick<Match, 'jour' | 'debut'>) => (m.jour ? `${jourLong(m.jour)}, ${heureLisible(m.debut)}` : 'pas de date')

function proposer(b: BaseDemo, t: Tournoi, c: Changement, inclureAujourdhui: boolean): { s: Situation; nouveaux: Match[]; apercu: Apercu } | string {
  const futur: Tournoi = { ...t, ...c, jours: [...new Set(c.jours ?? t.jours)].toSorted() }
  const refus = reglagesImpossibles(futur)
  if (refus) return refus
  const s: Situation = { ...situation(b, t), t: futur, avant: t, inclureAujourdhui }
  const r = recalculer(s)
  const affiches = new Map(afficher(b, t, lireArbre(t, s.equipes, s.matchs)).map((m) => [m.id, m]))
  const lignes: LigneApercu[] = []
  for (const n of r.matchs.toSorted((x, y) => `${x.jour ?? '9'}${x.debut}`.localeCompare(`${y.jour ?? '9'}${y.debut}`))) {
    const m = affiches.get(n.id)!
    if (bouge(m, n)) lignes.push({ match: m.id, titre: m.titre, equipes: `${m.nomA} – ${m.nomB}`, avant: quand(m), apres: quand(n), genre: !n.jour ? 'sans-place' : n.jour === m.jour ? 'heure' : 'jour' })
  }
  const nb = (g: LigneApercu['genre']) => lignes.filter((l) => l.genre === g).length
  const joues = s.matchs.filter((m) => m.score).length
  const finale = r.matchs.find((m) => m.tour === 'finale')
  const avantFinale = s.matchs.find((m) => m.tour === 'finale')
  const phrases = [
    joues > 0 ? `${pluriel(joues, 'match')} ${joues > 1 ? 'joués' : 'joué'} : rien ne bouge.` : '',
    lignes.length === 0 ? "Aucun match ne change d'horaire." : '',
    nb('heure') ? `${pluriel(nb('heure'), 'match')} change${nb('heure') > 1 ? 'nt' : ''} d'heure.` : '',
    nb('jour') ? `${pluriel(nb('jour'), 'match')} change${nb('jour') > 1 ? 'nt' : ''} de jour.` : '',
    nb('sans-place') ? `${pluriel(nb('sans-place'), 'match')} n'${nb('sans-place') > 1 ? 'ont' : 'a'} plus de place.` : '',
    finale?.jour && avantFinale?.jour && finale.jour !== avantFinale.jour ? `La finale passe au ${jourLong(finale.jour)}.` : '',
  ]
  return {
    s, nouveaux: r.matchs,
    apercu: {
      version: t.version,
      resume: phrases.filter(Boolean).join(' '),
      lignes,
      problemes: r.problemes.map((p) => ({ titre: `${affiches.get(p.match)!.titre}, ${affiches.get(p.match)!.nomA} – ${affiches.get(p.match)!.nomB}`, raison: p.raison })),
      solutions: r.problemes.length ? solutions(s) : [],
      message: lignes.length ? [`${t.nom} : des horaires changent.`, ...lignes.map((l) => `${l.titre}, ${l.equipes} : ${l.apres === 'pas de date' ? 'reporté, nouvelle date à venir' : l.apres} (avant : ${l.avant})`), 'À jour sur le site du BDE.'].join('\n') : '',
    },
  }
}

/** Compare l'arbre avant et après un score : qui remplace qui, et quels matchs déjà joués sont touchés ? */
function effets(b: BaseDemo, t: Tournoi, avant: Match[], apres: Match[]): { remplace: string[]; joues: string[]; nouveaux: string[] } {
  const equipes = equipesDe(b, t)
  const [x, y] = [lireArbre(t, equipes, avant), lireArbre(t, equipes, apres)]
  const [remplace, joues, nouveaux]: [string[], string[], string[]] = [[], [], []]
  for (const m of apres) {
    if (m.tour === 'poule') continue
    for (const c of ['a', 'b'] as const) {
      const source: Source | null = c === 'a' ? m.sourceA : m.sourceB
      if (!source) continue
      const [ancien, nouveau] = [equipeDe(x.depuis(source)), equipeDe(y.depuis(source))]
      if (ancien === nouveau) continue
      if (m.score) {
        if (nouveau !== (c === 'a' ? m.equipeA : m.equipeB)) joues.push(m.id)
      } else if (ancien) remplace.push(nouveau ? `${nomDuMatch(m)} : ${nomEquipe(b, nouveau)} à la place de ${nomEquipe(b, ancien)}.` : `${nomDuMatch(m)} : la place de ${nomEquipe(b, ancien)} est à refaire.`)
      else if (nouveau) nouveaux.push(`${nomEquipe(b, nouveau)} en ${enPhrase(nomDuMatch(m))}${m.jour ? `, ${jourLong(m.jour)}` : ''}.`)
    }
  }
  return { remplace, joues: [...new Set(joues)], nouveaux }
}

const vider = (m: Match): Match => ({ ...m, score: null, tirsAuBut: null, forfait: null, buteurs: [], decisionBde: false, equipeA: m.sourceA ? null : m.equipeA, equipeB: m.sourceB ? null : m.equipeB })

function noterScore(b: BaseDemo, id: string, saisie: SaisieScore | null, suite: Suite): Reponse<ResultatScore> {
  const m = b.matchs.find((x) => x.id === id)
  const t = b.tournois.find((x) => x.id === m?.tournoiId)
  if (!m || !t) return SANS_MATCH
  const avant = matchsDe(b, t)
  const place = lireArbre(t, equipesDe(b, t), avant).places.get(id)!
  const [a, c] = [equipeDe(place.a), equipeDe(place.b)]
  if (!a || !c) return non('Les deux équipes ne sont pas encore connues.')
  if (m.annule) return non('Ce match est annulé.')
  if (saisie && m.jour && m.jour > b.aujourdhui) return non(`Ce match est prévu ${jourLong(m.jour)}. S'il a été joué plus tôt, déplace-le d'abord.`)
  const refus = saisie && scoreRefuse(t, m, saisie)
  if (refus) return non(refus)
  let nouveau = vider(m)
  if (saisie) {
    const f = saisie.forfait
    const score = f === 'double' ? { a: 0, b: 0 } : f === 'a' ? { a: 0, b: t.regles.forfait } : f === 'b' ? { a: t.regles.forfait, b: 0 } : saisie.score
    const nul = !f && score.a === score.b
    nouveau = {
      ...m, equipeA: a, equipeB: c, score, forfait: f, tirsAuBut: nul && m.tour !== 'poule' ? saisie.tirsAuBut : null,
      buteurs: f ? [] : saisie.buteurs.filter((x) => x.n > 0), jour: m.jour ?? b.aujourdhui, debut: m.debut || t.pauses.premiere.debut, reporte: false,
    }
  }
  let apres = avant.map((x) => (x.id === id ? nouveau : x))
  let e = effets(b, t, avant, apres)
  const titres = (ids: string[]) => ids.map((x) => {
    const y = apres.find((z) => z.id === x)!
    return `${nomDuMatch(y)} : ${nomEquipe(b, y.equipeA ?? '')} – ${nomEquipe(b, y.equipeB ?? '')} (${y.score!.a} à ${y.score!.b})`
  })
  if (e.joues.length) {
    if (suite === 'garder') apres = apres.map((x) => (e.joues.includes(x.id) ? { ...x, decisionBde: true } : x))
    else if (suite === 'rejouer') {
      while (e.joues.length) {
        const aRefaire = e.joues
        apres = apres.map((x) => (aRefaire.includes(x.id) ? { ...vider(x), jour: null, debut: '', verrouille: false, reporte: true } : x))
        e = effets(b, t, avant, apres)
      }
    } else {
      const liste = new Set(e.joues)
      for (let taille = -1; taille !== liste.size; ) {
        taille = liste.size
        const essai = apres.map((x) => (liste.has(x.id) ? vider(x) : x))
        for (const x of effets(b, t, avant, essai).joues) liste.add(x)
      }
      return oui({ etat: 'bloque', effets: titres([...liste]) })
    }
  } else if (e.remplace.length && suite === 'verifier') return oui({ etat: 'a-confirmer', effets: e.remplace })
  poserMatchs(b, { ...t, calendrier: 'brouillon' }, apres)
  majTermine(b, t)
  toucher(t)
  const champion = t.termine ? resumesTournois(b, true).find((x) => x.id === t.id)?.champion : null
  return oui({ etat: 'enregistre', effets: champion ? [`Tournoi gagné par ${champion} !`] : [...e.remplace, ...e.nouveaux] })
}

/** Démo seulement : des scores inventés pour les matchs en retard, dans l'ordre. */
export function inventerScores(b: BaseDemo): number {
  const des = hasard(crypto.getRandomValues(new Uint32Array(1))[0]!)
  const tirer = (n: number) => Math.floor(des() * n)
  let joues = 0
  for (let encore = true; encore; ) {
    encore = false
    for (const m of matchsPublics(b)) {
      if (m.score || m.annule || m.sansJouer || !m.jour || m.jour > b.aujourdhui || !m.idA || !m.idB) continue
      const points = m.regles.unite === 'point'
      const score = points ? { a: 10 + tirer(12), b: 10 + tirer(12) } : { a: tirer(4), b: tirer(4) }
      if (score.a === score.b && !m.regles.nul) score.a += 1
      const buteurs: SaisieScore['buteurs'] = []
      if (!points)
        for (const [cote, id] of [['a', m.idA], ['b', m.idB]] as const) {
          const joueurs = b.joueurs.filter((j) => j.equipeId === id && !j.retire)
          for (let i = 0; i < score[cote] && joueurs.length; i += 1) {
            const joueur = joueurs[tirer(joueurs.length)]!.id
            const deja = buteurs.find((x) => x.joueur === joueur)
            if (deja) deja.n += 1
            else buteurs.push({ cote, joueur, n: 1 })
          }
        }
      const tirsAuBut = score.a === score.b && m.tour !== 'poule' ? { a: 3, b: 2 } : null
      if (!noterScore(b, m.id, { score, tirsAuBut, forfait: null, buteurs }, 'confirmer').ok) continue
      joues += 1
      encore = true
      break
    }
  }
  return joues
}

/* ---------- Le contrat ---------- */

type Lire = () => BaseDemo
type Modifier = <T>(action: (b: BaseDemo) => Reponse<T>) => Reponse<T>

export function tournoisPublics(lire: Lire, modifier: Modifier): Stockage['tournois'] {
  const visible = (b: BaseDemo, slug: string) => (b.reglages.parties.tournois ? b.tournois.find((t) => t.slug === slug && t.publie) : undefined)
  const dossier = (b: BaseDemo, code: string) => {
    const i = b.reglages.parties.tournois ? b.inscriptions.find((x) => x.code === lireCode(code)) : undefined
    const t = b.tournois.find((x) => x.id === i?.tournoiId)
    return i && t ? { i, t } : null
  }
  const FAUX_CODE = non("Ce code n'ouvre aucune équipe. Vérifie-le, ou passe voir le BDE.", 'introuvable')
  return {
    lister: async () => {
      const b = lire()
      return oui(b.reglages.parties.tournois ? resumesTournois(b) : [])
    },
    lire: async (slug) => {
      const b = lire()
      const t = visible(b, slug)
      return t ? oui(completer(b, t, false)) : non("Ce tournoi n'existe pas.", 'introuvable')
    },
    lireEquipe: async (slug, id) => {
      const b = lire()
      const t = visible(b, slug)
      const c = t && completer(b, t, false)
      const equipe = c?.equipes.find((e) => e.id === id)
      if (!c || !equipe) return non("Cette équipe n'existe pas.", 'introuvable')
      const rang = c.classements.find((x) => x.poule === equipe.poule)?.lignes.find((l) => l.equipe === id)?.rang ?? null
      return oui({ tournoi: c.tournoi, equipe, joueurs: publics(b, id, false).filter((j) => !j.retire), matchs: c.matchs.filter((m) => m.idA === id || m.idB === id), rang })
    },
    listerMatchs: async () => {
      const b = lire()
      return oui(b.reglages.parties.tournois ? matchsPublics(b) : [])
    },
    inscrire: async (slug, d, piege) =>
      modifier((b) => {
        const t = visible(b, slug)
        if (!t) return PERDU
        if (piege) return non("L'envoi n'a pas marché. Recharge la page et réessaie.")
        if (!ouvertes(b, t)) return non('Les inscriptions sont closes.')
        const r = ajouterDossier(b, t, d, 'attente')
        return r.ok ? oui(r.valeur.code) : r
      }),
    ouvrirDossier: async (code) => {
      const b = lire()
      const x = dossier(b, code)
      if (!x) return FAUX_CODE
      const { i, t } = x
      const c = completer(b, t, false)
      const valeur: MonEquipe = {
        tournoi: c.tournoi, dossier: i.dossier, code: i.code, etat: i.etat, motif: i.motif, aRevalider: i.aRevalider, equipeId: i.equipeId,
        modifiable: ouvertes(b, t), matchs: i.equipeId ? c.matchs.filter((m) => m.idA === i.equipeId || m.idB === i.equipeId) : [],
      }
      return oui(valeur)
    },
    modifierDossier: async (code, d) =>
      modifier((b) => {
        const x = dossier(b, code)
        if (!x) return FAUX_CODE
        const { i, t } = x
        if (!ouvertes(b, t)) return non('Les inscriptions sont closes. Un changement ? Passe voir le BDE.')
        if (i.etat === 'refusee' && occupent(b, t).length >= t.placesMax) return non('Il ne reste plus de place.', 'complet')
        const propre = nettoyer(d)
        const erreur = erreurDossier(propre, t, occupent(b, t).filter((y) => y.id !== i.id).map((y) => y.dossier.nom))
        if (erreur) return non(erreur)
        const public1 = (y: Dossier) => JSON.stringify([y.nom, y.joueurs])
        if (i.etat === 'validee' && public1(propre) !== public1(i.dossier)) i.aRevalider = true
        if (i.etat === 'refusee') [i.etat, i.motif] = ['attente', '']
        i.dossier = propre
        toucher(t)
        return oui(null)
      }),
    retirerDossier: async (code) =>
      modifier((b) => {
        const x = dossier(b, code)
        if (!x) return FAUX_CODE
        if (!ouvertes(b, x.t)) return non('Les inscriptions sont closes. Passe voir le BDE.')
        retirerEquipe(b, x.i.equipeId)
        b.inscriptions = b.inscriptions.filter((y) => y.id !== x.i.id)
        toucher(x.t)
        return oui(null)
      }),
  }
}

export function resumeBde(b: BaseDemo): Omit<ResumeBde, 'ventes'> {
  if (!b.reglages.parties.tournois) return { aSaisir: [], duJour: [], aValider: [], alertes: [] }
  const matchs = matchsPublics(b).filter((m) => !m.sansJouer)
  return {
    aSaisir: matchs.filter((m) => etatMatch(m, b.aujourdhui) === 'score-attendu' && m.idA && m.idB),
    duJour: matchs.filter((m) => m.jour === b.aujourdhui && !m.annule),
    aValider: b.inscriptions.filter((i) => i.etat === 'attente' || i.aRevalider).map((i) => ({ id: i.id, tournoiId: i.tournoiId, tournoiNom: b.tournois.find((t) => t.id === i.tournoiId)!.nom, nom: i.dossier.nom })),
    alertes: b.tournois.flatMap((t) => alertesDe(b, t)),
  }
}

export function gestionTournois(lire: Lire, modifier: Modifier): GestionTournois {
  /** Trouve le tournoi, agit dessus, et note le changement. */
  const surTournoi = <T,>(id: string, action: (b: BaseDemo, t: Tournoi) => Reponse<T>) =>
    modifier<T>((b) => {
      const t = b.tournois.find((x) => x.id === id)
      if (!t) return PERDU
      const r = action(b, t)
      if (r.ok) toucher(t)
      return r
    })
  const surMatch = <T,>(id: string, action: (b: BaseDemo, t: Tournoi, m: Match) => Reponse<T>) =>
    modifier<T>((b) => {
      const m = b.matchs.find((x) => x.id === id)
      const t = b.tournois.find((x) => x.id === m?.tournoiId)
      if (!m || !t) return SANS_MATCH
      if (m.score) return non('Ce match est déjà joué.')
      const r = action(b, t, m)
      if (r.ok) toucher(t)
      return r
    })
  const surDossier = <T,>(id: string, action: (b: BaseDemo, t: Tournoi, i: Inscription) => Reponse<T>) =>
    modifier<T>((b) => {
      const i = b.inscriptions.find((x) => x.id === id)
      const t = b.tournois.find((x) => x.id === i?.tournoiId)
      if (!i || !t) return non("Cette équipe n'existe plus.", 'introuvable')
      const r = action(b, t, i)
      if (r.ok) toucher(t)
      return r
    })

  function verifierReglages(b: BaseDemo, r: ReglagesTournoi, t: Tournoi | null): string {
    if (r.nom.trim().length < 3) return 'Il manque le nom du tournoi.'
    if (r.nom.trim().length > 40) return 'Le nom du tournoi est trop long.'
    if (r.sport === 'autre' && !r.regles.nom.trim()) return 'Il manque le nom du sport.'
    if (r.placesMax < 3 || r.placesMax > 16) return 'Il faut entre 3 et 16 équipes.'
    if (r.joueursParEquipe < 1 || r.joueursParEquipe > 15 || r.remplacantsMax < 0 || r.remplacantsMax > 10) return 'Le nombre de joueurs est impossible.'
    if (r.terrains.length === 0) return 'Choisis au moins un terrain.'
    if (r.jours.length === 0) return 'Choisis au moins un midi.'
    if (t && occupent(b, t).length > r.placesMax) return `${occupent(b, t).length} équipes sont déjà inscrites : garde au moins ce nombre de places.`
    return reglagesImpossibles(r)
  }

  return {
    lister: async () => oui(resumesTournois(lire(), true)),
    lire: async (id) => {
      const b = lire()
      const t = b.tournois.find((x) => x.id === id)
      if (!t) return PERDU
      const valeur: TournoiBde = {
        ...completer(b, t, true), inscriptions: dossiersDe(b, t), alertes: alertesDe(b, t), annulable: annulable(b, t),
        terrainsConnus: [...new Set(b.tournois.flatMap((x) => x.terrains))],
      }
      return oui(valeur)
    },
    creer: async (r) =>
      modifier((b) => {
        const erreur = verifierReglages(b, r, null)
        if (erreur) return non(erreur)
        const slug = adresse(r.nom, ['nouveau', ...b.tournois.map((t) => t.slug)])
        b.tournois.push({ ...structuredClone(r), nom: r.nom.trim(), jours: r.jours.toSorted(), id: slug, slug, publie: false, termine: false, calendrier: 'aucun', tirages: [], nomsEffaces: false, version: 1 })
        return oui(slug)
      }),
    modifier: async (id, r) =>
      surTournoi(id, (b, t) => {
        const erreur = verifierReglages(b, r, t)
        if (erreur) return non(erreur)
        const change = (...cles: (keyof ReglagesTournoi)[]) => cles.some((c) => JSON.stringify(r[c]) !== JSON.stringify(t[c]))
        if (dossiersDe(b, t).length > 0 && change('joueursParEquipe')) return non('Des équipes sont déjà inscrites : le nombre de joueurs ne change plus.')
        if (t.calendrier !== 'aucun') {
          if (change('sport', 'format', 'petiteFinale', 'terrains')) return non('Le calendrier existe déjà : le sport, le format et les terrains ne changent plus.')
          if (change('jours', 'pauses', 'durees')) return non('Pour changer les horaires, passe par « Voir ce qui change ».')
          if (change('points', 'criteres', 'regles') && matchsDe(b, t).some((m) => m.tour !== 'poule' && m.score)) return non('Les phases finales ont commencé : les points et les égalités ne changent plus.')
        }
        Object.assign(t, structuredClone(r), { nom: r.nom.trim(), jours: r.jours.toSorted() })
        return oui(null)
      }),
    publier: async (id) =>
      surTournoi(id, (_, t) => {
        t.publie = true
        return oui(null)
      }),
    supprimer: async (id) =>
      surTournoi(id, (b, t) => {
        if (t.publie && occupent(b, t).length > 0) return non('Des équipes sont inscrites : ce tournoi ne se supprime plus. Tu peux effacer les noms une fois le tournoi terminé.')
        for (const e of equipesDe(b, t)) retirerEquipe(b, e.id)
        b.matchs = b.matchs.filter((m) => m.tournoiId !== id)
        b.inscriptions = b.inscriptions.filter((i) => i.tournoiId !== id)
        b.tournois = b.tournois.filter((x) => x.id !== id)
        delete b.anciens[id]
        return oui(null)
      }),
    effacerNoms: async (id) =>
      surTournoi(id, (b, t) => {
        if (!t.termine) return non("Ce tournoi n'est pas terminé.")
        const ids = new Set(equipesDe(b, t).map((e) => e.id))
        b.joueurs = b.joueurs.filter((j) => !ids.has(j.equipeId))
        b.inscriptions = b.inscriptions.flatMap((i) => (i.tournoiId !== id ? [i] : i.etat === 'validee' ? [{ ...i, code: '', dossier: { ...i.dossier, joueurs: [] } }] : []))
        b.matchs = b.matchs.map((m) => (m.tournoiId === id ? { ...m, buteurs: [] } : m))
        t.nomsEffaces = true
        return oui(null)
      }),

    deciderEquipe: async (id, etat, motif = '') =>
      surDossier(id, (b, t, i) => {
        if (etat === 'validee') {
          if (i.etat === 'refusee' && occupent(b, t).length >= t.placesMax) return non('Il ne reste plus de place.', 'complet')
          if (t.calendrier !== 'aucun' && !i.equipeId) return non('Le calendrier est déjà fait. Refais-le pour ajouter une équipe.')
          ;[i.etat, i.motif] = ['validee', '']
          publierEquipe(b, i)
          return oui(null)
        }
        if (t.calendrier !== 'aucun') return non('Le calendrier est déjà fait. Utilise « Déclarer un abandon ».')
        retirerEquipe(b, i.equipeId)
        Object.assign(i, { etat: 'refusee', motif: motif.trim(), equipeId: null, aRevalider: false })
        return oui(null)
      }),
    ajouterEquipe: async (id, d) =>
      surTournoi(id, (b, t) => {
        if (t.calendrier !== 'aucun') return non('Le calendrier est déjà fait : on ne peut plus ajouter une équipe.')
        const r = ajouterDossier(b, t, d, 'validee')
        if (!r.ok) return r
        publierEquipe(b, r.valeur)
        return oui(r.valeur.code)
      }),
    modifierEquipe: async (id, d) =>
      surDossier(id, (b, t, i) => {
        const propre = nettoyer(d)
        const erreur = erreurDossier(propre, t, occupent(b, t).filter((x) => x.id !== id).map((x) => x.dossier.nom))
        if (erreur) return non(erreur)
        i.dossier = propre
        if (i.equipeId) publierEquipe(b, i)
        return oui(null)
      }),
    nouveauCode: async (id) =>
      surDossier(id, (_, __, i) => {
        i.code = nouveauCode()
        return oui(i.code)
      }),
    abandonner: async (id) =>
      modifier((b) => {
        const e = b.equipes.find((x) => x.id === id)
        const t = b.tournois.find((x) => x.id === e?.tournoiId)
        if (!e || !t) return PERDU
        if (t.calendrier === 'aucun') return non("Le calendrier n'est pas fait : refuse plutôt l'équipe.")
        const reste = b.matchs.filter((m) => m.tour === 'poule' && !m.score && !m.annule && (m.equipeA === id || m.equipeB === id))
        e.abandon = reste.length ? 'poule' : 'apres'
        for (const m of reste) Object.assign(m, { annule: true, jour: null, debut: '' })
        majTermine(b, t)
        toucher(t)
        return oui(null)
      }),

    genererCalendrier: async (id) =>
      surTournoi(id, (b, t) => {
        const refus = reglagesImpossibles(t)
        if (refus) return non(refus)
        const attente = dossiersDe(b, t).filter((i) => i.etat === 'attente' || i.aRevalider).length
        if (attente) return non(`Il reste ${pluriel(attente, 'équipe')} à valider ou à refuser.`)
        if (matchsDe(b, t).some((m) => m.score)) return non('Des matchs sont déjà joués : le tirage ne se refait plus.')
        const equipes = equipesDe(b, t)
        if (equipes.length < 3) return non('Il faut au moins 3 équipes validées.')
        if (t.cloture >= b.aujourdhui) t.cloture = ajouterJours(b.aujourdhui, -1)
        toucher(t)
        const s = situation(b, t)
        const structure = construire(t, equipes.map((e) => e.id), s.libres, t.version)
        for (const e of equipes) e.poule = structure.poules[e.id] ?? null
        const r = generer({ ...s, equipes, matchs: structure.matchs })
        b.matchs = [...b.matchs.filter((m) => m.tournoiId !== id), ...r.matchs]
        t.calendrier = 'brouillon'
        delete b.anciens[id]
        return oui(null)
      }),
    publierCalendrier: async (id) =>
      surTournoi(id, (b, t) => {
        if (t.calendrier !== 'brouillon') return non('Il n’y a pas de brouillon à publier.')
        const s = situation(b, t)
        const actuel = new Map(s.matchs.map((m) => [m.id, m]))
        if (recalculer(s).matchs.some((m) => bouge(actuel.get(m.id)!, m))) return non('Un autre tournoi a pris une place entre-temps. Refais le tirage, puis publie.')
        t.calendrier = 'publie'
        t.publie = true
        return oui(null)
      }),
    apercu: async (id, c, inclure) => {
      const b = lire()
      const t = b.tournois.find((x) => x.id === id)
      if (!t) return PERDU
      const r = proposer(b, t, c, inclure)
      return typeof r === 'string' ? non(r) : oui(r.apercu)
    },
    confirmer: async (id, c, inclure, version) =>
      surTournoi(id, (b, t) => {
        if (t.version !== version) return non("Quelque chose a changé depuis l'aperçu. Voici le nouvel aperçu.", 'perime')
        const r = proposer(b, t, c, inclure)
        if (typeof r === 'string') return non(r)
        garderAncien(b, t)
        poserMatchs(b, t, r.nouveaux.map((m) => ({ ...m, reporte: m.reporte || !m.jour })))
        Object.assign(t, structuredClone(c), { jours: r.s.t.jours })
        return oui(null)
      }),
    annulerChangement: async (id) =>
      surTournoi(id, (b, t) => {
        const ancien = b.anciens[id]
        if (!ancien || !annulable(b, t)) return non("Ce changement ne s'annule plus : un des matchs a été joué.")
        Object.assign(t, ancien.reglages)
        const parId = new Map(ancien.matchs.map((m) => [m.id, m]))
        b.matchs = b.matchs.map((m) => (m.tournoiId === id && !m.score ? { ...m, ...parId.get(m.id) } : m))
        delete b.anciens[id]
        return oui(null)
      }),
    placesPour: async (id) => {
      const b = lire()
      const m = b.matchs.find((x) => x.id === id)
      const t = b.tournois.find((x) => x.id === m?.tournoiId)
      if (!m || !t) return SANS_MATCH
      const affiches = new Map(completer(b, t, true).matchs.map((x) => [x.id, x]))
      return oui(placesPour(situation(b, t), id, (e) => nomEquipe(b, e)).map((p) => {
        const autre = p.echangeAvec ? affiches.get(p.echangeAvec)! : null
        return { ...p, avec: autre ? `${autre.titre}, ${autre.nomA} – ${autre.nomB}` : '' }
      }))
    },
    deplacer: async (id, p) =>
      surMatch(id, (b, t, m) => {
        const valable = placesPour(situation(b, t), id, (e) => e).find((x) => x.jour === p.jour && x.pause === p.pause && x.terrain === p.terrain && x.echangeAvec === p.echangeAvec)
        if (!valable) return non("Cette place n'est plus libre. Choisis-en une autre.", 'perime')
        garderAncien(b, t)
        const { jour, pause, rang, debut, terrain } = m
        const nouveaux = matchsDe(b, t).map((x): Match => {
          if (x.id === id) return { ...x, jour: valable.jour, pause: valable.pause, rang: valable.rang, terrain: valable.terrain, debut: valable.debut, verrouille: true, reporte: false }
          return x.id === valable.echangeAvec ? { ...x, jour, pause, rang, debut, terrain, verrouille: true } : x
        })
        const s = { ...situation(b, t), matchs: nouveaux }
        const heures = new Map([...heuresDeLaCase(s, valable), ...(jour && valable.echangeAvec ? heuresDeLaCase(s, { jour, pause, terrain }) : [])])
        poserMatchs(b, t, nouveaux.map((x) => ({ ...x, debut: heures.get(x.id) ?? x.debut })))
        return oui(null)
      }),
    deverrouiller: async (id) =>
      surMatch(id, (_, __, m) => {
        m.verrouille = false
        return oui(null)
      }),
    reporter: async (id) =>
      surMatch(id, (b, t, m) => {
        garderAncien(b, t)
        poserMatchs(b, t, [{ ...m, jour: null, debut: '', verrouille: false, reporte: true }])
        return oui(null)
      }),
    reporterMidi: async () =>
      modifier((b) => {
        const touches = b.tournois.filter((t) => t.calendrier === 'publie').flatMap((t) => {
          const arbre = lireArbre(t, equipesDe(b, t), matchsDe(b, t))
          const matchs = matchsDe(b, t).filter((m) => m.jour === b.aujourdhui && !m.score && !m.annule && !arbre.places.get(m.id)!.sansJouer)
          if (matchs.length === 0) return []
          garderAncien(b, t)
          poserMatchs(b, t, matchs.map((m) => ({ ...m, jour: null, debut: '', verrouille: false, reporte: true })))
          toucher(t)
          return [{ id: t.id, nom: t.nom, matchs: matchs.length }]
        })
        return touches.length ? oui(touches) : non("Aucun match à reporter aujourd'hui.")
      }),
    annulerMatch: async (id) =>
      surMatch(id, (_, __, m) => {
        if (m.tour !== 'poule') return non("Un match de phase finale ne s'annule pas : déclare plutôt un forfait.")
        Object.assign(m, { annule: true, jour: null, debut: '' })
        return oui(null)
      }),

    lireMatch: async (id) => {
      const b = lire()
      const m = b.matchs.find((x) => x.id === id)
      const t = b.tournois.find((x) => x.id === m?.tournoiId)
      const match = t && completer(b, t, true).matchs.find((x) => x.id === id)
      if (!t || !match) return SANS_MATCH
      const buteurs = new Set(match.buteurs.map((x) => x.joueur))
      const joueurs = (e: string | null) => (e ? publics(b, e, true).filter((j) => !j.retire || buteurs.has(j.id)) : [])
      const valeur: FeuilleMatch = { match, tournoi: t, joueursA: joueurs(match.idA), joueursB: joueurs(match.idB) }
      return oui(valeur)
    },
    enregistrerScore: async (id, saisie, suite) => {
      // Un simple avertissement ne doit rien enregistrer.
      const essai = noterScore(lire(), id, saisie, suite)
      return essai.ok && essai.valeur.etat === 'enregistre' ? modifier((b) => noterScore(b, id, saisie, suite)) : essai
    },
    tirerAuSort: async (id, cle) =>
      surTournoi(id, (b, t) => {
        const egalite = lireArbre(t, equipesDe(b, t), matchsDe(b, t)).aTirer.find((x) => x.cle === cle)
        if (!egalite) return non("Il n'y a plus d'égalité à départager.")
        const ordre = melanger(egalite.equipes, hasard(crypto.getRandomValues(new Uint32Array(1))[0]!))
        t.tirages.push({ cle, ordre, le: b.aujourdhui })
        return oui(ordre.map((e) => nomEquipe(b, e)))
      }),
  }
}

