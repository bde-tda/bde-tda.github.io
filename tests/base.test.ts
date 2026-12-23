import { describe, expect, it } from 'vitest'
import { ajouterJours, heureLisible, jourComplet, quand } from '../src/domaine/dates.ts'
import { etatTournoi, etatVente, prixLisible } from '../src/domaine/etats.ts'
import { creerExemples } from '../src/stockage/demo/exemples.ts'
import { creerStockageDemo, type Casier } from '../src/stockage/demo/stockageDemo.ts'
import { fauxCasier, valeur } from './outils.ts'

describe('dates', () => {
  it('écrit les dates en français', () => {
    expect(jourComplet('2027-02-04')).toBe('jeudi 4 février 2027')
    expect(jourComplet('2027-02-01')).toBe('lundi 1er février 2027')
    expect(heureLisible('11:55')).toBe('11 h 55')
    expect(quand('2027-02-05', '2027-02-04')).toBe('demain midi')
  })
  it("ne saute pas de jour au changement d'heure", () => {
    expect(ajouterJours('2027-03-27', 1)).toBe('2027-03-28')
    expect(ajouterJours('2027-03-28', 1)).toBe('2027-03-29')
  })
})

describe('exemples', () => {
  const base = creerExemples()
  it('le foot d’hiver a 9 matchs joués, 1 score à saisir et 6 à venir', () => {
    const m = base.matchs.filter((x) => x.tournoiId === 'foot-hiver')
    expect(m).toHaveLength(16)
    expect(m.filter((x) => x.score)).toHaveLength(9)
    expect(m.filter((x) => !x.score && x.jour! < base.aujourdhui)).toHaveLength(1)
  })
  it('chaque match vise de vraies équipes de son tournoi, un jour de ce tournoi', () => {
    for (const m of base.matchs) {
      const t = base.tournois.find((x) => x.id === m.tournoiId)!
      expect(t.jours).toContain(m.jour)
      for (const p of [m.equipeA, m.equipeB]) if (p) expect(base.equipes.find((e) => e.id === p)?.tournoiId).toBe(m.tournoiId)
    }
  })
  it('aucun match un mercredi, un week-end, un jour férié ou en vacances', () => {
    for (const j of base.tournois.flatMap((t) => t.jours)) {
      expect([1, 2, 4, 5]).toContain(new Date(`${j}T12:00:00Z`).getUTCDay())
      expect(['2026-11-11', '2027-03-29']).not.toContain(j)
      expect(j >= '2027-02-20' && j < '2027-03-08').toBe(false)
      expect(j >= '2026-12-19' && j < '2027-01-04').toBe(false)
    }
  })
})

describe('états', () => {
  const base = creerExemples()
  const sv = { ...base.ventes.find((v) => v.id === 'saint-valentin')!, active: true }
  it('un événement est visible du premier au dernier jour inclus', () => {
    expect(etatVente(sv, '2027-01-31')).toBe('programmee')
    expect(etatVente(sv, '2027-02-01')).toBe('ouverte')
    expect(etatVente(sv, '2027-02-09')).toBe('ouverte')
    expect(etatVente(sv, '2027-02-10')).toBe('finie')
    expect(etatVente({ ...sv, active: false }, '2027-02-04')).toBe('brouillon')
  })
  it('un tournoi plein est complet', () => {
    const t = base.tournois.find((x) => x.id === 'basket')!
    expect(etatTournoi(t, 6, base.aujourdhui)).toBe('inscriptions')
    expect(etatTournoi(t, 8, base.aujourdhui)).toBe('complet')
    expect(etatTournoi(t, 8, '2027-02-20')).toBe('bientot')
  })
  it('un prix vide ne s’affiche pas 0 €', () => {
    expect(prixLisible(null)).toBe('Prix bientôt disponible')
    expect(prixLisible(3500)).toBe('35\u00a0€')
    expect(prixLisible(350)).toBe('3,50\u00a0€')
  })
})

describe('stockage de la démo', () => {
  it('la Saint-Valentin apparaît quand on l’active, puis disparaît toute seule', async () => {
    const s = creerStockageDemo(fauxCasier())
    const noms = async () => valeur(await s.ventes.listerVisibles()).map((v) => v.id)
    expect(await noms()).toEqual(['pulls'])
    await s.bde.activerVente('saint-valentin', true)
    expect(await noms()).toEqual(['pulls', 'saint-valentin'])
    await s.demo.avancerAu('2027-02-10')
    expect(await noms()).toEqual(['pulls'])
    expect((await s.ventes.lire('saint-valentin-2027')).ok).toBe(false)
  })
  it('couper une partie la retire, le reste continue', async () => {
    const s = creerStockageDemo(fauxCasier())
    await s.reglages.activerPartie('pulls', false)
    expect(valeur(await s.ventes.listerVisibles())).toEqual([])
    expect(valeur(await s.tournois.lister())).toHaveLength(3)
    await s.reglages.activerPartie('tournois', false)
    expect(valeur(await s.tournois.listerMatchs())).toEqual([])
    expect((await s.tournois.lire('foot-hiver')).ok).toBe(false)
  })
  it('une équipe en attente occupe une place, sans que son nom soit public', async () => {
    const s = creerStockageDemo(fauxCasier())
    const r = valeur(await s.tournois.lire('basket-printemps'))
    expect(r.tournoi.placesPrises).toBe(6)
    expect(JSON.stringify(r)).not.toContain('Dunkerque')
  })
  it('garde les changements, puis remet à zéro', async () => {
    const casier = fauxCasier()
    await creerStockageDemo(casier).demo.avancerAu('2027-02-10')
    const s = creerStockageDemo(casier)
    expect(await s.aujourdhui()).toBe('2027-02-10')
    expect((await s.demo.avancerAu('2027-02-05')).ok).toBe(false)
    await s.demo.remettreAZero()
    expect(await s.aujourdhui()).toBe('2027-02-04')
  })
  it('recharge les exemples si les données sont abîmées ou trop vieilles', async () => {
    for (const brut of ['{pas du json', '{"version":0}', 'null']) {
      expect(await creerStockageDemo(fauxCasier({ 'site-bde:demo': brut })).aujourdhui()).toBe('2027-02-04')
    }
  })
  it('marche en mémoire si le navigateur refuse d’enregistrer', async () => {
    const plein: Casier = { getItem: () => null, setItem: () => { throw new Error('plein') } }
    for (const casier of [plein, null]) {
      const s = creerStockageDemo(casier)
      await s.reglages.activerPartie('pulls', false)
      expect(valeur(await s.reglages.lire()).parties.pulls).toBe(false)
      expect(s.demo.enregistrementPossible()).toBe(false)
    }
  })
  it('le champion du foot de rentrée gagne aux tirs au but', async () => {
    const r = valeur(await creerStockageDemo(fauxCasier()).tournois.lister())
    expect(r.find((t) => t.id === 'foot-rentree')?.champion).toBe('Les Beffrois')
  })
})

describe('réglages du site', () => {
  const site = () => creerStockageDemo({ getItem: () => null, setItem: () => {} })
  it('le BDE change les textes et les classes, bien rangés', async () => {
    const s = site()
    const r = await s.reglages.lire()
    if (!r.ok) throw new Error()
    expect((await s.reglages.regler({ ...r.valeur, nomBde: '  Nouveau  BDE ', mandat: '2027-2028', classes: ['2a', ' 2B ', '', '2a', '1 stmg'] })).ok).toBe(true)
    const apres = await s.reglages.lire()
    expect(apres.ok && apres.valeur).toMatchObject({ nomBde: 'Nouveau BDE', mandat: '2027-2028', classes: ['2A', '2B', '1 STMG'], parties: { tournois: true, pulls: true } })
  })
  it('refuse un texte vide, un mandat faux ou aucune classe', async () => {
    const s = site()
    const r = await s.reglages.lire()
    if (!r.ok) throw new Error()
    for (const faux of [{ nomBde: ' ' }, { mandat: '2026' }, { mandat: '2026-2028' }, { accueil: '' }, { ouNousTrouver: '' }, { classes: [' '] }, { classes: ['2A 2B 2C 2D'] }, { accueil: 'a'.repeat(141) }])
      expect([faux, (await s.reglages.regler({ ...r.valeur, ...faux })).ok]).toEqual([faux, false])
  })
  it('garde toujours au moins deux membres, sans doublon, et ne les montre jamais aux élèves', async () => {
    const s = site()
    const noms = async () => { const r = await s.bde.membres.lister(); return r.ok ? r.valeur : [] }
    expect((await s.bde.membres.ajouter({ nom: 'Com', mail: ' COM@exemple.fr ' })).ok).toBe(true)
    expect((await s.bde.membres.ajouter({ nom: 'Com', mail: 'com@exemple.fr' })).ok).toBe(false)
    expect((await s.bde.membres.ajouter({ nom: 'Com', mail: 'com@exemple' })).ok).toBe(false)
    for (const m of (await noms()).slice(2)) expect((await s.bde.membres.retirer(m.id)).ok).toBe(true)
    expect((await s.bde.membres.retirer((await noms())[0]!.id)).ok).toBe(false)
    expect(await noms()).toHaveLength(2)
    expect(JSON.stringify(await s.reglages.lire())).not.toContain('@')
  })
})
