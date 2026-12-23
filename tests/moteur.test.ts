import { describe, expect, it } from 'vitest'
import { enMinutes, midiPossible, nomDuJour } from '../src/domaine/dates.ts'
import { equipeDe, lireArbre } from '../src/domaine/tournoi/arbre.ts'
import { generer, placesPour, recalculer, solutions, type Situation } from '../src/domaine/tournoi/calendrier.ts'
import { capacite, dureeMatch, prevision, reglagesImpossibles, REGLES } from '../src/domaine/tournoi/capacite.ts'
import { classer } from '../src/domaine/tournoi/classement.ts'
import { construire, taillesPoules } from '../src/domaine/tournoi/format.ts'
import { hasard } from '../src/domaine/tournoi/hasard.ts'
import { motInterdit, nouveauCode, lireCode, erreurNom } from '../src/domaine/tournoi/inscription.ts'
import { scoreRefuse } from '../src/domaine/tournoi/statistiques.ts'
import type { Libres, Tournoi } from '../src/domaine/types.ts'
import { AVANT, equipes, jouer, midis, poule, situation, toujours, tournoi, verifier } from './outils.ts'

const lance = (s: Situation): Situation => ({ ...s, matchs: generer(s).matchs })
const joursUtiles = (s: Situation) => new Set(s.matchs.map((m) => m.jour)).size

describe('durées et nombre de matchs par pause', () => {
  const t = (miTemps: number, repos = 3, matchsParPause = 2) => tournoi({ durees: { miTemps, repos, matchsParPause } })
  it('2 × 6 : 15 minutes, 3 tiennent tout juste, 2 sont prévus', () => {
    expect(capacite(t(6), 'poule')).toMatchObject({ duree: 15, maximum: 3, prevus: 2, departs: ['11:55', '12:15'], fin: '12:30', toutJuste: false })
    expect(capacite(t(6, 3, 3), 'poule')).toMatchObject({ prevus: 3, departs: ['11:50', '12:10', '12:30'], fin: '12:45', toutJuste: true })
  })
  it('2 × 10 : 2 matchs tiennent tout juste', () => {
    expect(capacite(t(10, 5), 'poule')).toMatchObject({ duree: 25, maximum: 2, departs: ['11:50', '12:20'], fin: '12:45' })
    expect(capacite(t(10, 3), 'poule')).toMatchObject({ duree: 23, maximum: 2, departs: ['11:54', '12:22'], fin: '12:45' })
  })
  it('garde 5 minutes pour les tirs au but et la prolongation', () => {
    expect(capacite(t(6), 'demie')).toMatchObject({ duree: 20, prevus: 2, departs: ['11:55', '12:20'] })
    expect(capacite(t(10), 'demie')).toMatchObject({ duree: 28, prevus: 1 })
    expect(dureeMatch(tournoi({ regles: REGLES.basket }), 'poule')).toBe(20)
  })
  it('une seule mi-temps : le repos ne compte pas', () => {
    expect(dureeMatch(tournoi({ durees: { nbMiTemps: 1, miTemps: 15 } }), 'poule')).toBe(15)
  })
  it('refuse un match plus long que la pause et des pauses qui se chevauchent', () => {
    expect(reglagesImpossibles(t(30))).toContain('68 minutes ne tiennent pas dans une pause de 55')
    expect(reglagesImpossibles(tournoi({ pauses: { premiere: { debut: '11:50', fin: '12:50' } } }))).toContain('chevauchent')
    expect(reglagesImpossibles(t(6))).toBe('')
  })
})

describe('nombre de midis', () => {
  const m = (n: number, c: Parameters<typeof tournoi>[0] = {}) => prevision(tournoi(c), n)
  it('calcule matchs et midis au minimum', () => {
    expect([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((n) => m(n).matchs)).toEqual([4, 7, 11, 10, 13, 16, 13, 16, 19, 20, 23, 26, 29, 32])
    expect([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((n) => m(n).midis)).toEqual([4, 4, 6, 5, 7, 8, 7, 8, 10, 10, 12, 13, 15, 16])
    expect(m(12, { format: 'elimination' }).midis).toBe(6)
    expect([m(8).conseilles, m(12).conseilles]).toEqual([10, 13])
  })
  it('suit les durées et la deuxième pause', () => {
    expect([8, 12].map((n) => m(n, { durees: { miTemps: 10 } }).midis)).toEqual([10, 14])
    expect([8, 12].map((n) => m(n, { pauses: { etatDeuxieme: 'activee' } }).midis)).toEqual([5, 6])
  })
  it('le nombre de matchs annoncé est celui qui est vraiment créé', () => {
    for (const format of ['poules', 'elimination'] as const)
      for (let n = 3; n <= 16; n += 1) {
        const t = tournoi({ format })
        expect(construire(t, equipes(n).map((e) => e.id), {}, n).matchs, `${format} ${n}`).toHaveLength(prevision(t, n).matchs)
      }
  })
  it('évite mercredis, vacances et jours fériés', () => {
    for (const j of ['2027-02-22', '2027-03-01', '2027-03-29', '2027-02-03', '2027-02-06']) expect(midiPossible(j)).toBe(false)
    expect(midiPossible('2027-03-08')).toBe(true)
  })
})

describe('calendrier', () => {
  it('place tout au plus vite : 8, 12 et 16 équipes', () => {
    for (const [n, attendu] of [[8, 8], [12, 10], [16, 16]] as const) {
      const s = lance(situation(tournoi({ placesMax: 16, jours: midis(20) }), n))
      expect(joursUtiles(s), `${n} équipes`).toBe(attendu)
    }
  })
  it('même numéro de tirage, même calendrier', () => {
    expect(lance(situation(tournoi(), 8, {}, 7)).matchs).toEqual(lance(situation(tournoi(), 8, {}, 7)).matchs)
  })
  it('une équipe qui a répondu « aucune » le mardi ne joue jamais un mardi en poule', () => {
    const s = lance(situation(tournoi(), 8, { e1: { ...toujours, mardi: 0 } }))
    for (const m of s.matchs.filter((x) => x.equipeA === 'e1' || x.equipeB === 'e1')) expect(nomDuJour(m.jour!)).toBe('jeudi')
  })
  it('deuxième pause : jamais, en secours, activée', () => {
    const seconde: Libres = { lundi: 2, mardi: 2, jeudi: 2, vendredi: 2 }
    const libres = { e1: seconde }
    const secours = lance(situation(tournoi({ jours: midis(12) }), 4, libres))
    for (const m of secours.matchs.filter((x) => x.tour === 'poule')) expect(m.pause).toBe(m.equipeA === 'e1' || m.equipeB === 'e1' ? 2 : 1)
    const jamais = generer(situation(tournoi({ pauses: { etatDeuxieme: 'jamais' } }), 4, libres))
    expect(jamais.problemes.filter((p) => p.raison.includes('jamais'))).toHaveLength(3)
    const activee = lance(situation(tournoi({ pauses: { etatDeuxieme: 'activee' } }), 8))
    expect(joursUtiles(activee)).toBe(5)
  })
  it('en secours, le manque de place ne fait pas passer à la deuxième pause', () => {
    const r = generer(situation(tournoi({ jours: midis(4) }), 8))
    expect(r.problemes.length).toBeGreaterThan(0)
    expect(r.matchs.filter((m) => m.jour).every((m) => m.pause === 1)).toBe(true)
  })
  it('signale une paire sans pause commune au lieu de la placer', () => {
    const libres = { e1: { ...toujours, mardi: 1, jeudi: 0 }, e2: { ...toujours, mardi: 2, jeudi: 2 } } as Record<string, Libres>
    const r = generer(situation(tournoi(), 4, libres))
    const m = r.matchs.find((x) => [x.equipeA, x.equipeB].includes('e1') && [x.equipeA, x.equipeB].includes('e2'))!
    expect(m.jour).toBeNull()
    expect(r.problemes[0]!.raison).toContain('jamais libres en même temps')
  })
  it('le tirage des poules évite les matchs impossibles quand c’est possible', () => {
    const premiere: Libres = { lundi: 1, mardi: 1, jeudi: 1, vendredi: 1 }
    const seconde: Libres = { lundi: 2, mardi: 2, jeudi: 2, vendredi: 2 }
    const libres = Object.fromEntries(equipes(8).map((e, i) => [e.id, i < 4 ? premiere : seconde]))
    for (let g = 1; g <= 5; g += 1) expect(generer(situation(tournoi({ jours: midis(14) }), 8, libres, g)).problemes.filter((p) => p.raison.includes('jamais'))).toEqual([])
  })
  it('partage le terrain avec un autre tournoi sans chevauchement', () => {
    const jours = midis(20)
    const s = { ...situation(tournoi({ jours }), 8), blocs: jours.slice(0, 6).map((jour) => ({ jour, terrain: 'Terrain de la cour', debut: 715, fin: 735 })) }
    const r = generer(s)
    expect(r.problemes).toEqual([])
    for (const m of r.matchs) if (jours.slice(0, 6).includes(m.jour!)) expect(enMinutes(m.debut)).toBeGreaterThanOrEqual(740)
    // Une finale de foot de 28 minutes ne laisse pas la place à un basket de 20.
    const long = { ...s, t: tournoi({ jours, regles: REGLES.basket }), blocs: jours.slice(0, 1).map((jour) => ({ jour, terrain: 'Terrain de la cour', debut: 715, fin: 743 })) }
    expect(generer(long).matchs.some((m) => m.jour === jours[0])).toBe(false)
  })
})

describe('changements', () => {
  const depart = () => jouer(lance(situation(tournoi(), 8)), midis(6)[5]!, hasard(3))
  it('recalculer sans rien changer ne change rien', () => {
    const s = depart()
    expect(recalculer(s)).toEqual({ matchs: s.matchs, problemes: [] })
  })
  it('un match verrouillé garde son midi et sa pause', () => {
    const s = depart()
    const jour = midis(10)[9]!
    const matchs = s.matchs.map((m) => (m.tour === 'finale' ? { ...m, jour, rang: 1, debut: '11:55', verrouille: true } : m))
    const r = recalculer({ ...s, matchs, t: { ...s.t, durees: { ...s.t.durees, miTemps: 10 } }, avant: s.t })
    expect(r.matchs.find((m) => m.tour === 'finale')).toMatchObject({ jour, pause: 1, verrouille: true })
    expect(r.problemes).toEqual([])
  })
  it('un midi fermé : seuls ses matchs et la suite bougent', () => {
    const s = lance(situation(tournoi(), 8))
    const ferme = midis(3)[2]!
    const r = recalculer({ ...s, t: { ...s.t, jours: s.t.jours.filter((j) => j !== ferme) }, avant: s.t })
    expect(r.problemes).toEqual([])
    for (const m of s.matchs.filter((x) => x.tour === 'poule' && x.jour !== ferme)) expect(r.matchs.find((x) => x.id === m.id)!.jour).toBe(m.jour)
  })
  it('décaler la première pause décale les heures, pas les jours', () => {
    const s = lance(situation(tournoi(), 8))
    const r = recalculer({ ...s, t: { ...s.t, pauses: { ...s.t.pauses, premiere: { debut: '11:40', fin: '12:35' } } }, avant: s.t })
    for (const m of s.matchs) {
      const x = r.matchs.find((y) => y.id === m.id)!
      expect([x.jour, enMinutes(x.debut)]).toEqual([m.jour, enMinutes(m.debut) - 10])
    }
  })
  it('ne propose que des solutions qui marchent', () => {
    const s = { ...situation(tournoi({ jours: midis(6) }), 8) }
    s.matchs = generer(s).matchs
    const liste = solutions(s)
    expect(liste.some((x) => x.texte.startsWith('Ajouter 2 midis'))).toBe(true)
    for (const x of liste) expect(recalculer({ ...s, t: { ...s.t, ...x.changement }, avant: s.t }).problemes, x.texte).toEqual([])
  })
  it('les places proposées pour un déplacement respectent les règles', () => {
    const s = lance(situation(tournoi(), 8, { e1: { ...toujours, jeudi: 2 } }))
    for (const m of s.matchs.filter((x) => x.tour === 'poule')) {
      for (const p of placesPour(s, m.id, (e) => e)) {
        const matchs = s.matchs.map((x) => (x.id === m.id ? { ...x, jour: p.jour, pause: p.pause, rang: p.rang, debut: p.debut, terrain: p.terrain } : x.id === p.echangeAvec ? { ...x, jour: m.jour, pause: m.pause, rang: m.rang, debut: m.debut, terrain: m.terrain } : x))
        if (p.statut !== 'si') verifier({ ...s, matchs }, `${m.id} vers ${p.jour}`)
      }
    }
  })
})

describe('classement', () => {
  const ordre = (lignes: string[], c: Partial<Tournoi> = {}) => {
    const p = poule(lignes)
    return classer(tournoi(c), 'A', p.equipes, p.matchs, 2)
  }
  const noms = (lignes: string[], c?: Partial<Tournoi>) => ordre(lignes, c).lignes.map((l) => l.equipe).join('')
  it('départage au résultat direct', () => {
    const l = ['A 3-2 B', 'C 1-0 A', 'A 0-0 D', 'B 1-0 C', 'B 0-0 D', 'C 1-1 D']
    expect(noms(l)).toBe('ABCD')
    expect(ordre(l).lignes[0]!.grace).toBe('direct')
  })
  it('à trois, ne regarde que les équipes encore à égalité', () => {
    expect(noms(['A 3-0 B', 'C 3-2 A', 'B 2-0 C', 'A 0-0 D', 'B 1-1 D', 'C 0-0 D'])).toBe('ABCD')
  })
  const cercle = ['A 2-1 B', 'B 2-1 C', 'C 2-1 A', 'A 1-0 D', 'B 1-0 D', 'C 1-0 D']
  it('demande un tirage quand tout est égal, puis le garde', () => {
    expect(ordre(cercle).aTirer).toEqual([['A', 'B', 'C']])
    const tirages = [{ cle: 'A', ordre: ['C', 'A', 'B'], le: AVANT }]
    expect(noms(cercle, { tirages })).toBe('CABD')
    expect(ordre(cercle, { tirages }).aTirer).toEqual([])
  })
  it('suit l’ordre des critères choisi', () => {
    const l = ['B 1-0 A', 'A 2-0 C', 'A 3-0 D', 'B 1-0 C', 'D 1-0 B', 'C 1-0 D']
    expect(noms(l)[0]).toBe('A')
    expect(noms(l, { criteres: ['direct', 'difference', 'marques'] })[0]).toBe('B')
  })
  it('poule pas finie : même rang, pas de tirage', () => {
    const c = ordre(['A 1-1 B', 'C ? D', 'A ? C', 'B ? D', 'A ? D', 'B ? C'])
    expect(c.lignes.filter((l) => l.points === 1).map((l) => l.rang)).toEqual([1, 1])
    expect(c.aTirer).toEqual([])
  })
  it('forfait, double forfait et abandon', () => {
    const p = poule(['A 3-0 B', 'A 0-0 C', 'B 0-1 C'])
    const f = (forfait: 'b' | 'double') => classer(tournoi(), 'A', p.equipes, p.matchs.map((m, i) => (i === 0 ? { ...m, forfait } : m)), 2)
    expect(f('b').lignes.find((l) => l.equipe === 'A')).toMatchObject({ points: 4, difference: 3 })
    expect(f('double').lignes.find((l) => l.equipe === 'A')).toMatchObject({ points: 1, difference: -3 })
    const partie = classer(tournoi(), 'A', p.equipes.map((e) => (e.id === 'B' ? { ...e, abandon: 'poule' } : e)), p.matchs, 2)
    expect(partie.lignes.map((l) => [l.equipe, l.joues])).toEqual([['A', 1], ['C', 1], ['B', 0]])
  })
})

describe('arbre', () => {
  it('poules : croisements, et même poule seulement en finale', () => {
    for (const n of [8, 12, 16]) {
      const s = situation(tournoi({ placesMax: 16, jours: midis(20) }), n)
      const premiers = s.matchs.filter((m) => m.tour !== 'poule' && m.sourceA?.de === 'poule')
      for (const m of premiers) expect(m.sourceA!.de === 'poule' && m.sourceB!.de === 'poule' && m.sourceA!.poule !== m.sourceB!.poule).toBe(true)
    }
    expect(taillesPoules(10)).toEqual([4, 3, 3])
  })
  it('élimination directe : 3, 2, 1 et 4 équipes exemptées, jamais deux ensemble', () => {
    for (const [n, premier] of [[5, 1], [6, 2], [7, 3], [12, 4]] as const) {
      const s = situation(tournoi({ format: 'elimination' }), n)
      const tour = n > 8 ? 'huitieme' : 'quart'
      expect(s.matchs.filter((m) => m.tour === tour)).toHaveLength(premier)
      for (const m of s.matchs) expect(m.equipeA === null && m.sourceA === null).toBe(false)
    }
  })
  it('l’arbre avance tout seul jusqu’au champion, de 3 à 16 équipes', () => {
    for (const format of ['poules', 'elimination'] as const)
      for (let n = 3; n <= 16; n += 1) {
        const s = lance(situation(tournoi({ format, placesMax: 16, jours: midis(24) }), n))
        const fin = jouer(s, '2027-12-31', hasard(n))
        const finale = fin.matchs.find((m) => m.tour === 'finale')!
        const arbre = lireArbre(fin.t, fin.equipes, fin.matchs)
        if (arbre.aTirer.length === 0) expect(equipeDe(arbre.places.get(finale.id)!.vainqueur), `${format} ${n}`).toBe(finale.equipeA)
      }
  })
  it('double forfait en demie : l’adversaire suivant passe sans jouer', () => {
    const s = situation(tournoi({ format: 'elimination' }), 4)
    const matchs = s.matchs.map((m) => (m.tour === 'demie' ? { ...m, score: m.position ? { a: 2, b: 0 } : { a: 0, b: 0 }, forfait: m.position ? null : ('double' as const) } : m))
    const arbre = lireArbre(s.t, s.equipes, matchs)
    const finale = arbre.places.get(matchs.find((m) => m.tour === 'finale')!.id)!
    expect(finale.sansJouer).toBe(true)
    expect(equipeDe(finale.vainqueur)).toBe(matchs.find((m) => m.tour === 'demie' && m.position === 1)!.equipeA)
  })
  it('refuse un nul qui demande un vainqueur', () => {
    const nul = { score: { a: 1, b: 1 }, tirsAuBut: null, forfait: null, buteurs: [] }
    expect(scoreRefuse(tournoi(), { tour: 'poule' }, nul)).toBe('')
    expect(scoreRefuse(tournoi(), { tour: 'demie' }, nul)).toContain('tirs au but')
    expect(scoreRefuse(tournoi(), { tour: 'demie' }, { ...nul, tirsAuBut: { a: 3, b: 2 } })).toBe('')
    expect(scoreRefuse(tournoi({ regles: REGLES.basket }), { tour: 'poule' }, nul)).toContain('prolongation')
  })
})

describe('inscription', () => {
  it('refuse les noms insultants, même déguisés, et laisse passer les autres', () => {
    for (const n of ['Les C0nnards', 'FC Enculés', 'c o n', 'Les Coooons', 'P.U.T.E', 'M3rde FC', 'Les Boulets de la 2W']) expect(motInterdit(n), n).toBe(true)
    for (const n of ['Concorde', 'Les Arcs-Boutants', 'Racing Récré', 'Inter Cantine', 'Culture FC', 'Les Conquérants', 'Atlético Perm', 'Real Cloître', 'Niquel Chrome', 'Dunkerque Dunk', 'FC Gaufre', 'Les Paniers Percés', 'Les Mongolfières', 'Bordeaux', 'Les Violets']) expect(motInterdit(n), n).toBe(false)
  })
  it('deux fois le même nom, même avec des accents, est refusé', () => {
    expect(erreurNom('LES CLOITRES', ['Les Cloîtrés'])).toContain('déjà ce nom')
  })
  it('les codes sont lisibles et tous différents', () => {
    const codes = Array.from({ length: 500 }, nouveauCode)
    expect(new Set(codes).size).toBe(500)
    for (const c of codes) expect(c).toMatch(/^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/)
    expect(lireCode(' k7pm 3xrt')).toBe('K7PM-3XRT')
  })
})
