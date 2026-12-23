import { describe, expect, it } from 'vitest'
import type { SaisieScore } from '../src/domaine/tournoi/statistiques.ts'
import type { Dossier } from '../src/domaine/types.ts'
import { creerExemples, elevesInventes } from '../src/stockage/demo/exemples.ts'
import { creerStockageDemo } from '../src/stockage/demo/stockageDemo.ts'
import { fauxCasier, valeur } from './outils.ts'

const nouveau = () => creerStockageDemo(fauxCasier())
const dossier = (nom: string, n = 0): Dossier => ({ nom, joueurs: elevesInventes(200 + n * 7, 6), libres: { lundi: 3, mardi: 3, jeudi: 3, vendredi: 3 } })
const but = (a: number, b: number, plus: Partial<SaisieScore> = {}): SaisieScore => ({ score: { a, b }, tirsAuBut: null, forfait: null, buteurs: [], ...plus })
const rang = async (s: ReturnType<typeof nouveau>, poule: string) => valeur(await s.tournois.lire('foot-hiver')).classements.find((c) => c.poule === poule)!.lignes.map((l) => [l.nom, l.points, l.difference])
const demies = async (s: ReturnType<typeof nouveau>) => valeur(await s.tournois.lire('foot-hiver')).matchs.filter((m) => m.tour === 'demie').map((m) => [m.nomA, m.nomB])

describe('exemples du foot d’hiver', () => {
  it('classement avant la saisie', async () => {
    const s = nouveau()
    expect(await rang(s, 'A')).toEqual([['Les Gargouilles', 7, 4], ['FC Rosace', 4, 2], ['Les Cloîtrés', 3, -1], ['Inter Cantine', 0, -5]])
    expect(await rang(s, 'B')).toEqual([['AS Vitrail', 6, 2], ['Olympique Préau', 4, 3], ['Les Arcs-Boutants', 1, -1], ['Racing Récré', 0, -4]])
  })
  it('attaque et défense en moyenne, sans les forfaits', async () => {
    const { stats } = valeur(await nouveau().tournois.lire('foot-hiver'))
    expect(stats.attaque.slice(0, 3).map((l) => [l.nom, l.total, l.matchs])).toEqual([['FC Rosace', 4, 2], ['AS Vitrail', 4, 2], ['Les Gargouilles', 5, 3]])
    expect(stats.aAttendre).toEqual(['Racing Récré', 'Olympique Préau'])
    expect(stats.attribues).toBe(stats.total - 1)
  })
  it('chaque buteur joue dans la bonne équipe, et il n’y a pas plus de buteurs que de buts', () => {
    const b = creerExemples()
    for (const m of b.matchs)
      for (const c of ['a', 'b'] as const) {
        const liste = m.buteurs.filter((x) => x.cote === c)
        for (const x of liste) if (x.joueur) expect(b.joueurs.find((j) => j.id === x.joueur)?.equipeId).toBe(c === 'a' ? m.equipeA : m.equipeB)
        expect(liste.reduce((n, x) => n + x.n, 0)).toBeLessThanOrEqual(m.score?.[c] ?? 0)
      }
  })
  it('aucun élève inventé en double dans un tournoi, et tous les codes sont différents', () => {
    const b = creerExemples()
    for (const t of b.tournois) {
      const noms = b.inscriptions.filter((i) => i.tournoiId === t.id).flatMap((i) => i.dossier.joueurs.map((j) => `${j.prenom} ${j.initiale} ${j.classe}`))
      expect(new Set(noms).size).toBe(noms.length)
    }
    expect(new Set(b.inscriptions.map((i) => i.code)).size).toBe(b.inscriptions.length)
  })
})

describe('inscription d’une équipe', () => {
  it('reçoit un code, attend la validation, puis devient publique', async () => {
    const s = nouveau()
    const code = valeur(await s.tournois.inscrire('basket-printemps', dossier('Les Smashés'), ''))
    expect(JSON.stringify(valeur(await s.tournois.lire('basket-printemps')))).not.toContain('Smashés')
    expect(valeur(await s.tournois.ouvrirDossier(code.toLowerCase().replace('-', ' ')))).toMatchObject({ etat: 'attente', modifiable: true })
    const { aValider } = valeur(await s.bde.resume())
    valeur(await s.bde.tournois.deciderEquipe(aValider.find((x) => x.nom === 'Les Smashés')!.id, 'validee'))
    const { equipes } = valeur(await s.tournois.lire('basket-printemps'))
    expect(equipes.map((e) => e.nom)).toContain('Les Smashés')
    expect(valeur(await s.tournois.lireEquipe('basket-printemps', 'les-smashes')).joueurs).toHaveLength(6)
  })
  it('deux inscriptions en même temps pour la dernière place : une seule passe', async () => {
    const s = nouveau()
    valeur(await s.tournois.inscrire('basket-printemps', dossier('Une'), ''))
    const r = await Promise.all([s.tournois.inscrire('basket-printemps', dossier('Deux', 1), ''), s.tournois.inscrire('basket-printemps', dossier('Trois', 2), '')])
    expect(r.filter((x) => x.ok)).toHaveLength(1)
    expect(r.find((x) => !x.ok)).toMatchObject({ motif: 'complet' })
    expect(valeur(await s.tournois.lire('basket-printemps')).tournoi.placesPrises).toBe(8)
    // Refuser une équipe libère sa place.
    valeur(await s.bde.tournois.deciderEquipe('i-dunk', 'refusee', 'Dossier en double'))
    expect((await s.tournois.inscrire('basket-printemps', dossier('Quatre', 3), '')).ok).toBe(true)
  })
  it('deux fenêtres du même navigateur ne dépassent pas le nombre de places', async () => {
    const casier = fauxCasier()
    const [x, y] = [creerStockageDemo(casier), creerStockageDemo(casier)]
    const r = await Promise.all([0, 1, 2, 3].map((n) => (n % 2 ? x : y).tournois.inscrire('basket-printemps', dossier(`Équipe ${n}`, n), '')))
    expect(r.filter((z) => z.ok)).toHaveLength(2)
  })
  it('refuse les erreurs, les robots et les dossiers hors délai', async () => {
    const s = nouveau()
    const essai = async (d: Dossier, piege = '') => {
      const r = await s.tournois.inscrire('basket-printemps', d, piege)
      return r.ok ? '' : r.message
    }
    expect(await essai(dossier('AIR CHAPELLE'))).toContain('déjà ce nom')
    expect(await essai(dossier('Les Connards'))).toContain('ne passe pas')
    expect(await essai({ ...dossier('Trop peu'), joueurs: elevesInventes(0, 4) })).toContain('au moins 5')
    expect(await essai({ ...dossier('Trop'), joueurs: elevesInventes(0, 9) })).toContain('8 joueurs au maximum')
    expect(await essai({ ...dossier('Jamais là'), libres: { lundi: 3, mardi: 0, jeudi: 0, vendredi: 3 } })).toContain('mardi ou le jeudi')
    expect(await essai(dossier('Robot'), 'http://spam')).toContain("n'a pas marché")
    await s.demo.avancerAu('2027-02-20')
    expect(await essai(dossier('En retard'))).toContain('closes')
  })
  it('le capitaine modifie : les pauses tout de suite, le nom après validation', async () => {
    const s = nouveau()
    const code = creerExemples().inscriptions.find((i) => i.equipeId === 'chapelle')!.code
    const { dossier: d } = valeur(await s.tournois.ouvrirDossier(code))
    valeur(await s.tournois.modifierDossier(code, { ...d, nom: 'Air Cloître' }))
    const noms = async () => valeur(await s.tournois.lire('basket-printemps')).equipes.map((e) => e.nom)
    expect(await noms()).toContain('Air Chapelle')
    valeur(await s.bde.tournois.deciderEquipe('i-chapelle', 'validee'))
    expect(await noms()).toContain('Air Cloître')
    expect((await s.tournois.ouvrirDossier('AAAA-AAAA')).ok).toBe(false)
  })
})

describe('ce qui est public', () => {
  it('ni code, ni pause libre, ni dossier, ni nom caché', async () => {
    const s = nouveau()
    const b = creerExemples()
    const tout = JSON.stringify([
      await s.tournois.lister(), await s.tournois.listerMatchs(),
      ...(await Promise.all(b.tournois.map((t) => s.tournois.lire(t.slug)))),
      ...(await Promise.all(b.equipes.map((e) => s.tournois.lireEquipe(b.tournois.find((t) => t.id === e.tournoiId)!.slug, e.id)))),
    ])
    for (const i of b.inscriptions) expect(tout).not.toContain(i.code)
    expect(tout).not.toContain('libres')
    expect(tout).not.toContain('Dunkerque')
    const cache = b.joueurs.find((j) => j.cache)!
    const { joueurs } = valeur(await s.tournois.lireEquipe('foot-hiver', 'rosace'))
    expect(joueurs[3]).toMatchObject({ nom: 'Joueur 4', classe: '' })
    expect(joueurs.map((j) => j.nom)).not.toContain(`${cache.prenom} ${cache.initiale}.`)
  })
  it('un tournoi en brouillon et un calendrier en brouillon restent invisibles', async () => {
    const s = nouveau()
    valeur(await s.bde.tournois.deciderEquipe('i-dunk', 'validee'))
    valeur(await s.bde.tournois.genererCalendrier('basket'))
    const eleve = valeur(await s.tournois.lire('basket-printemps'))
    expect([eleve.matchs, eleve.classements, eleve.equipes.filter((e) => e.poule)]).toEqual([[], [], []])
    expect(valeur(await s.bde.tournois.lire('basket')).matchs).toHaveLength(10)
    valeur(await s.bde.tournois.publierCalendrier('basket'))
    expect(valeur(await s.tournois.lire('basket-printemps')).matchs).toHaveLength(10)
  })
})

describe('le scénario de la démo', () => {
  it('saisir 1–2 par erreur, corriger en 2–1 : l’arbre suit', async () => {
    const s = nouveau()
    expect(valeur(await s.bde.resume()).aSaisir.map((m) => m.id)).toEqual(['foot-hiver-10'])
    expect(valeur(await s.bde.tournois.enregistrerScore('foot-hiver-10', but(1, 2), 'verifier'))).toMatchObject({ etat: 'enregistre' })
    expect((await rang(s, 'A')).slice(0, 2)).toEqual([['Les Gargouilles', 7, 4], ['FC Rosace', 7, 3]])
    expect(await demies(s)).toEqual([['Les Gargouilles', '2e poule B'], ['1er poule B', 'FC Rosace']])
    const r = valeur(await s.bde.tournois.enregistrerScore('foot-hiver-10', but(2, 1), 'verifier'))
    expect(r).toEqual({ etat: 'a-confirmer', effets: ['Demi-finale 2 : Les Cloîtrés à la place de FC Rosace.'] })
    expect(await demies(s)).toContainEqual(['1er poule B', 'FC Rosace'])
    valeur(await s.bde.tournois.enregistrerScore('foot-hiver-10', but(2, 1), 'confirmer'))
    expect(await demies(s)).toContainEqual(['1er poule B', 'Les Cloîtrés'])
  })
  it('passer les mi-temps de 6 à 10 minutes', async () => {
    const s = nouveau()
    valeur(await s.bde.tournois.enregistrerScore('foot-hiver-10', but(2, 1), 'verifier'))
    const t = valeur(await s.bde.tournois.lire('foot-hiver')).tournoi
    const c = { durees: { ...t.durees, miTemps: 10 } }
    const a = valeur(await s.bde.tournois.apercu('foot-hiver', c, false))
    expect(a.resume).toBe('10 matchs joués : rien ne bouge. 3 matchs changent de jour. La finale passe au jeudi 18 février.')
    expect(a.lignes.map((l) => [l.titre, l.apres])).toEqual([['Demi-finale 2', 'jeudi 11 février, 11 h 55'], ['Petite finale', 'mardi 16 février, 11 h 55'], ['Finale', 'jeudi 18 février, 11 h 55']])
    expect(valeur(await s.bde.tournois.lire('foot-hiver')).matchs.find((m) => m.tour === 'finale')!.jour).toBe('2027-02-11')
    // Un score saisi entre l'aperçu et la confirmation : l'aperçu est à refaire.
    valeur(await s.bde.tournois.enregistrerScore('foot-hiver-11', but(1, 1), 'verifier'))
    expect(await s.bde.tournois.confirmer('foot-hiver', c, false, a.version)).toMatchObject({ ok: false, motif: 'perime' })
    const b = valeur(await s.bde.tournois.apercu('foot-hiver', c, false))
    valeur(await s.bde.tournois.confirmer('foot-hiver', c, false, b.version))
    const apres = valeur(await s.bde.tournois.lire('foot-hiver'))
    expect(apres.matchs.find((m) => m.tour === 'finale')).toMatchObject({ jour: '2027-02-18', horaireChange: true })
    expect(apres.annulable).toBe(true)
    valeur(await s.bde.tournois.annulerChangement('foot-hiver'))
    const retour = valeur(await s.bde.tournois.lire('foot-hiver'))
    expect(retour.matchs.find((m) => m.tour === 'finale')).toMatchObject({ jour: '2027-02-11', debut: '12:20', horaireChange: false })
    expect(retour.tournoi.durees.miTemps).toBe(6)
  })
  it('Olympique Préau deuxième : le BDE est prévenu et une solution existe', async () => {
    const s = nouveau()
    for (const [id, a, b] of [['10', 2, 1], ['11', 1, 1], ['12', 2, 0]] as const) valeur(await s.bde.tournois.enregistrerScore(`foot-hiver-${id}`, but(a, b), 'verifier'))
    const { alertes } = valeur(await s.bde.tournois.lire('foot-hiver'))
    expect(alertes).toHaveLength(1)
    expect(alertes[0]!.texte).toContain("Olympique Préau n'a pas indiqué cette pause")
    const a = valeur(await s.bde.tournois.apercu('foot-hiver', {}, false))
    expect(a.problemes).toEqual([])
    valeur(await s.bde.tournois.confirmer('foot-hiver', {}, false, a.version))
    expect(valeur(await s.bde.tournois.lire('foot-hiver')).alertes).toEqual([])
  })
  it('jusqu’au champion, puis une correction après la demie', async () => {
    const s = nouveau()
    const g = s.bde.tournois
    for (const [id, a, b] of [['10', 2, 1], ['11', 2, 1], ['12', 3, 0]] as const) valeur(await g.enregistrerScore(`foot-hiver-${id}`, but(a, b), 'verifier'))
    expect((await g.enregistrerScore('foot-hiver-13', but(1, 0), 'verifier')).ok).toBe(false)
    await s.demo.avancerAu('2027-02-11')
    expect((await g.enregistrerScore('foot-hiver-13', but(1, 1), 'verifier')).ok).toBe(false)
    valeur(await g.enregistrerScore('foot-hiver-13', but(1, 1, { tirsAuBut: { a: 3, b: 2 } }), 'verifier'))
    valeur(await g.enregistrerScore('foot-hiver-14', but(0, 2), 'verifier'))
    valeur(await g.enregistrerScore('foot-hiver-15', but(1, 0), 'verifier'))
    expect(valeur(await g.enregistrerScore('foot-hiver-16', but(1, 2), 'verifier'))).toEqual({ etat: 'enregistre', effets: ['Tournoi gagné par Les Cloîtrés !'] })
    expect(valeur(await s.tournois.lister()).find((t) => t.id === 'foot-hiver')).toMatchObject({ termine: true, champion: 'Les Cloîtrés' })
    // Le score de poule était faux : la demie et la finale sont déjà jouées.
    const r = valeur(await g.enregistrerScore('foot-hiver-10', but(1, 2), 'verifier'))
    expect(r.etat).toBe('bloque')
    expect(r.effets).toHaveLength(3)
    expect(valeur(await g.lireMatch('foot-hiver-10')).match.score).toEqual({ a: 2, b: 1 })
    const copie = async (suite: 'garder' | 'rejouer') => {
      valeur(await g.enregistrerScore('foot-hiver-10', but(1, 2), suite))
      return valeur(await g.lire('foot-hiver')).matchs.filter((m) => m.tour !== 'poule')
    }
    const garde = await copie('garder')
    expect(garde.find((m) => m.id === 'foot-hiver-14')).toMatchObject({ nomB: 'Les Cloîtrés', score: { a: 0, b: 2 }, decisionBde: true })
    valeur(await g.enregistrerScore('foot-hiver-10', but(2, 1), 'verifier'))
    const refait = await copie('rejouer')
    expect(refait.find((m) => m.id === 'foot-hiver-13')!.score).toEqual({ a: 1, b: 1 })
    expect(refait.find((m) => m.id === 'foot-hiver-14')).toMatchObject({ nomB: 'FC Rosace', score: null, jour: null, reporte: true })
    expect(refait.find((m) => m.id === 'foot-hiver-16')).toMatchObject({ score: null })
    expect(valeur(await s.tournois.lister()).find((t) => t.id === 'foot-hiver')!.termine).toBe(false)
  })
})

describe('gérer un tournoi', () => {
  it('créer, inscrire, générer, déplacer, reporter, abandonner', async () => {
    const s = nouveau()
    const g = s.bde.tournois
    const modele = valeur(await g.lire('basket')).tournoi
    const id = valeur(await g.creer({ ...modele, nom: 'Hand du Printemps', sport: 'autre', regles: { nom: 'Hand', unite: 'but', nul: true, forfait: 5 }, jours: [...modele.jours, '2027-04-13', '2027-04-15'] }))
    expect(id).toBe('hand-du-printemps')
    expect((await s.tournois.lire(id)).ok).toBe(false)
    valeur(await g.publier(id))
    for (let i = 0; i < 5; i += 1) valeur(await g.ajouterEquipe(id, dossier(`Équipe ${i}`, i)))
    valeur(await g.genererCalendrier(id))
    valeur(await g.publierCalendrier(id))
    const { matchs } = valeur(await g.lire(id))
    expect(matchs).toHaveLength(11)
    const m = matchs[0]!
    const places = valeur(await g.placesPour(m.id))
    const libre = places.find((p) => p.statut === 'libre')!
    valeur(await g.deplacer(m.id, libre))
    expect(valeur(await g.lireMatch(m.id)).match).toMatchObject({ jour: libre.jour, debut: libre.debut, verrouille: true, horaireChange: true })
    valeur(await g.reporter(m.id))
    expect(valeur(await g.lire(id)).alertes.map((a) => a.genre)).toEqual(['a-placer'])
    const a = valeur(await g.apercu(id, {}, false))
    valeur(await g.confirmer(id, {}, false, a.version))
    expect(valeur(await g.lire(id)).alertes).toEqual([])
    valeur(await g.abandonner(m.idA!))
    expect(valeur(await g.lire(id)).matchs.filter((x) => x.annule)).toHaveLength(4)
  })
  it('échanger deux matchs garde un calendrier valable', async () => {
    const s = nouveau()
    const g = s.bde.tournois
    const places = valeur(await g.placesPour('foot-hiver-15'))
    expect(places.some((p) => p.jour === '2027-02-16')).toBe(true)
    expect(places.every((p) => p.jour > '2027-02-09')).toBe(true)
    const echange = places.find((p) => p.statut === 'echange')
    if (echange) valeur(await g.deplacer('foot-hiver-15', echange))
  })
  it('un tirage au sort se fait une seule fois', async () => {
    const s = nouveau()
    const g = s.bde.tournois
    expect((await g.tirerAuSort('foot-hiver', 'A')).ok).toBe(false)
    const modele = valeur(await g.lire('foot-hiver')).tournoi
    const id = valeur(await g.creer({ ...modele, nom: 'Petit foot', jours: valeur(await g.lire('basket')).tournoi.jours }))
    for (let i = 0; i < 4; i += 1) valeur(await g.ajouterEquipe(id, dossier(`Équipe ${i}`, i)))
    valeur(await g.genererCalendrier(id))
    valeur(await g.publierCalendrier(id))
    await s.demo.avancerAu('2027-04-08')
    for (const m of valeur(await g.lire(id)).matchs.filter((x) => x.tour === 'poule')) valeur(await g.enregistrerScore(m.id, but(0, 0), 'verifier'))
    const avant = valeur(await g.lire(id))
    expect(avant.alertes.map((a) => a.genre)).toEqual(['tirage'])
    const ordre = valeur(await g.tirerAuSort(id, 'A'))
    const apres = valeur(await g.lire(id))
    expect(apres.classements[0]!.lignes.map((l) => l.nom)).toEqual(ordre)
    expect(apres.matchs.find((m) => m.tour === 'finale')).toMatchObject({ nomA: ordre[0], nomB: ordre[1] })
    expect((await g.tirerAuSort(id, 'A')).ok).toBe(false)
  })
  it('un tournoi terminé perd ses noms, pas ses scores', async () => {
    const s = nouveau()
    const g = s.bde.tournois
    expect((await g.effacerNoms('foot-hiver')).ok).toBe(false)
    expect((await g.supprimer('foot-hiver')).ok).toBe(false)
    valeur(await g.effacerNoms('foot-rentree'))
    const r = valeur(await s.tournois.lire('foot-rentree'))
    expect(r.tournoi.champion).toBe('Les Beffrois')
    expect(r.stats.buteurs).toEqual([])
    expect(valeur(await s.tournois.lireEquipe('foot-rentree', 'beffrois')).joueurs).toEqual([])
    expect(JSON.stringify(valeur(await g.lire('foot-rentree')).inscriptions)).not.toContain('prenom')
  })
  it('génération refusée tant qu’une équipe attend', async () => {
    expect(await nouveau().bde.tournois.genererCalendrier('basket')).toMatchObject({ ok: false, message: 'Il reste 1 équipe à valider ou à refuser.' })
  })
})
