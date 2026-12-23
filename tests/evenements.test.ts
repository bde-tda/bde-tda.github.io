import { describe, expect, it } from 'vitest'
import { csvEvenement, decaler, erreurDates, etiquettesDe, limiteMot, nommer, pretALivrer, restant } from '../src/domaine/boutique/evenements.ts'
import { nomEtat } from '../src/domaine/boutique/commandes.ts'
import type { CommandeSaisie, PourSaisie } from '../src/domaine/types.ts'
import { creerStockageDemo } from '../src/stockage/demo/stockageDemo.ts'
import { fauxCasier, valeur } from './outils.ts'

const SV = 'saint-valentin'
const ADRESSE = 'saint-valentin-2027'
const POUR: PourSaisie = { prenom: 'Nour', initiale: 'b.', classe: '1X', mot: 'Bravo  pour ton but !', signe: false }
const SAISIE: CommandeSaisie = { prenom: 'Camille', nom: 'Dubrœucq', classe: 'TX', mail: 'camille@exemple.fr', taille: '', couleur: '', quantite: 1, produitId: 'rose', pour: POUR }

async function site(active = true) {
  const s = creerStockageDemo(fauxCasier())
  if (active) valeur(await s.bde.activerVente(SV, true))
  const e = s.bde.evenements
  const lire = async (id = SV) => valeur(await s.bde.ventes.lire(id))
  const cmd = async (numero: string) => (await lire()).commandes.find((c) => c.numero === numero)!
  const reserver = async (x: Partial<CommandeSaisie> = {}) => s.ventes.reserver(ADRESSE, { ...SAISIE, ...x }, '')
  const mails = async () => valeur(await s.demo.boiteDEnvoi())
  return { s, e, lire, cmd, reserver, mails }
}

describe('l’événement apparaît et disparaît', () => {
  it('les exemples font les bons totaux', async () => {
    const { lire } = await site()
    const d = await lire()
    // À la main : 2+2+3+4+2+2+2+2 = 19 €, sans la commande annulée ; Zoé (2 €) n'a pas payé.
    expect(d.resume).toMatchObject({ commandes: 8, articles: 9, attendu: 1900, paye: 1700, manque: 200, aRembourser: 0 })
    expect(d.commandes.filter((c) => pretALivrer(c, d.vente, '2027-02-04')).map((c) => c.numero).toSorted()).toEqual(['SV-001', 'SV-002', 'SV-003', 'SV-007', 'SV-008'])
  })
  it('activé avant son début, il attend ; après la fin, il part sans perdre les commandes', async () => {
    const { s, e, lire, reserver } = await site()
    const { vente } = await lire()
    valeur(await e.regler(SV, { ...vente, debut: '2027-02-06' }))
    const vu = async () => valeur(await s.ventes.listerVisibles()).some((v) => v.id === SV)
    expect(await vu()).toBe(false)
    valeur(await s.demo.avancerAu('2027-02-06'))
    expect(await vu()).toBe(true)
    valeur(await s.demo.avancerAu('2027-02-10'))
    expect(await vu()).toBe(false)
    expect((await reserver()).ok).toBe(false)
    expect((await lire()).commandes).toHaveLength(9)
  })
  it('un lien personnel marche encore quand l’événement a disparu', async () => {
    const { s, reserver } = await site()
    const { secret } = valeur(await reserver())
    valeur(await s.bde.activerVente(SV, false))
    expect(valeur(await s.ventes.ouvrirCommande(secret)).commande.numero).toBe('SV-010')
  })
})

describe('réserver pour quelqu’un', () => {
  it('range la saisie et refuse ce qui manque', async () => {
    const { cmd, reserver } = await site()
    valeur(await reserver())
    expect((await cmd('SV-010')).pour).toEqual({ prenom: 'Nour', initiale: 'B', classe: '1X', mot: 'Bravo pour ton but !', signe: false, etatMot: 'a-relire', raisonMot: '' })
    for (const faux of [{ signe: null }, { prenom: '' }, { prenom: 'www.pub.fr' }, { initiale: 'Bernard' }, { classe: 'ZZ' }, { mot: 'a'.repeat(201) }]) expect((await reserver({ pour: { ...POUR, ...faux } })).ok).toBe(false)
    expect((await reserver({ pour: null })).ok).toBe(false)
    expect((await reserver({ produitId: 'inconnu' })).ok).toBe(false)
  })
  it('ne dépasse jamais le stock, et une annulation le rend', async () => {
    const { s, e, lire, reserver } = await site()
    const { vente } = await lire()
    valeur(await e.regler(SV, { ...vente, produits: vente.produits.map((p) => (p.id === 'chocolats' ? { ...p, stockMax: 3 } : p)) }))
    const reste = async () => valeur(await s.ventes.lire(ADRESSE)).restant['chocolats']
    expect(await reste()).toBe(2)
    expect((await reserver({ produitId: 'chocolats', quantite: 3 })).ok).toBe(false)
    const { secret } = valeur(await reserver({ produitId: 'chocolats', quantite: 2 }))
    expect(await reste()).toBe(0)
    expect((await reserver({ produitId: 'chocolats' })).ok).toBe(false)
    valeur(await s.ventes.annulerCommande(secret, false))
    expect(await reste()).toBe(2)
    valeur(await reserver({ produitId: 'chocolats' }))
    const annulee = (await lire()).commandes.find((c) => c.etat === 'annulee' && c.produitId === 'chocolats')!
    expect((await s.bde.ventes.retablir(annulee.id)).ok).toBe(false)
  })
  it('le mail dit quoi payer, jamais pour qui ni le petit mot', async () => {
    const { reserver, mails } = await site()
    valeur(await reserver({ quantite: 2 }))
    const [m] = await mails()
    expect(m!.modele).toBe('place-reservation')
    expect(m!.texte).toContain('2 roses, pour 4')
    expect(m!.texte).toContain('jeudi 11 février')
    expect(m!.texte).toContain('lundi 15 février')
    expect(`${m!.objet}${m!.texte}`).not.toMatch(/Nour|1X|Bravo|\{|pull/)
  })
})

describe('le stand et les petits mots', () => {
  it('encaisse plusieurs commandes, puis se corrige', async () => {
    const { e, lire, cmd, reserver, mails } = await site()
    valeur(await reserver())
    valeur(await reserver({ produitId: 'chocolats' }))
    const ids = [(await cmd('SV-010')).id, (await cmd('SV-011')).id]
    expect(valeur(await e.encaisser(ids, 'especes'))).toBe(500)
    expect((await e.encaisser(ids, 'especes')).ok).toBe(false)
    expect((await lire()).resume.paye).toBe(2200)
    expect((await mails()).filter((m) => m.modele === 'place-paiement')).toHaveLength(2)
    valeur(await e.defaire(ids))
    expect((await lire()).resume.paye).toBe(1700)
    expect((await cmd('SV-010')).etat).toBe('reservee')
    expect((await mails()).filter((m) => m.modele === 'place-paiement')).toHaveLength(0)
  })
  it('un mot refusé prévient l’acheteur, qui le réécrit, et il repasse par le BDE', async () => {
    const { s, e, cmd, reserver, mails } = await site()
    const { secret } = valeur(await reserver())
    const { id } = await cmd('SV-010')
    valeur(await e.relireMot(id, 'Bravo pour ton but !', 'il peut blesser.'))
    const [m] = await mails()
    expect(m!.modele).toBe('mot')
    expect(m!.texte).toContain('il peut blesser.')
    expect(m!.texte).toContain('vendredi 12 février')
    expect(m!.texte).not.toContain('Bravo')
    expect((await s.ventes.modifierPour(secret, POUR)).ok).toBe(false)
    valeur(await s.ventes.modifierPour(secret, { ...POUR, mot: 'Bien joué !' }))
    expect((await cmd('SV-010')).pour!.etatMot).toBe('a-relire')
    expect((await e.relireMot(id, 'Bravo pour ton but !', '')).ok).toBe(false)
  })
  it('après la limite de paiement, seul le mot refusé se change encore', async () => {
    const { s, cmd } = await site()
    valeur(await s.demo.avancerAu('2027-02-12'))
    const refuse = await cmd('SV-005')
    valeur(await s.ventes.modifierPour(refuse.secret, { ...POUR, mot: 'Pour un super gardien.' }))
    expect((await cmd('SV-005')).pour).toMatchObject({ prenom: 'Corentin', mot: 'Pour un super gardien.', etatMot: 'a-relire', signe: true })
    expect((await s.ventes.modifierPour((await cmd('SV-001')).secret, POUR)).ok).toBe(false)
  })
  it('un mot refusé et jamais réécrit : la rose part sans mot', async () => {
    const { s, e, lire } = await site()
    valeur(await s.demo.avancerAu('2027-02-15'))
    valeur(await e.preparerEtiquettes(SV))
    const d = await lire()
    const x = etiquettesDe(d.commandes, d.vente).find((l) => l.prenom === 'Corentin')!
    expect(x.mot).toBe('')
  })
})

describe('anonyme veut dire anonyme', () => {
  it('ni l’étiquette ni la liste ne disent qui envoie', async () => {
    const { e, lire } = await site()
    expect(valeur(await e.preparerEtiquettes(SV))).toHaveLength(5)
    const d = await lire()
    const imprime = etiquettesDe(d.commandes, d.vente)
    expect(imprime.map((x) => `${x.numero} ${x.prenom} ${x.initiale}`)).toEqual(['1X-1 Marius K', '2Y-1 Anouk R', 'TX-1 Clémence D', 'TX-2 Léa Ma', 'TX-3 Léa Mo'])
    for (const c of d.commandes.filter((x) => x.pour && !x.pour.signe && x.etiquette)) {
      const { id: _, ...l } = imprime.find((y) => y.id === c.id)!
      for (const cache of [c.prenom, c.nom, c.numero, c.mail]) expect(JSON.stringify(l)).not.toContain(cache)
      expect(l.de).toBe('Envoi anonyme')
    }
    expect(imprime.find((x) => x.prenom === 'Marius')!.de).toBe('De la part de Salomé V., 1X')
  })
  it('les nouvelles étiquettes continuent les numéros, et l’élève ne change plus rien', async () => {
    const { s, e, lire, cmd, reserver } = await site()
    valeur(await e.preparerEtiquettes(SV))
    expect((await e.preparerEtiquettes(SV)).ok).toBe(false)
    const { secret } = valeur(await reserver({ pour: { ...POUR, classe: 'TX', mot: '' } }))
    const { id } = await cmd('SV-010')
    valeur(await e.encaisser([id], 'carte'))
    valeur(await e.preparerEtiquettes(SV))
    expect((await cmd('SV-010')).etiquette).toBe('TX-4')
    expect((await s.ventes.modifierPour(secret, POUR)).ok).toBe(false)
    valeur(await e.livrer([id]))
    expect(nomEtat((await cmd('SV-010')).etat, 'evenement')).toBe('Livré')
    expect((await e.livrer([(await cmd('SV-006')).id])).ok).toBe(false)
    valeur(await s.bde.ventes.reculer(id))
    expect((await cmd('SV-010')).etat).toBe('payee')
    expect((await lire()).resume.paye).toBe(1900)
  })
  it('l’export ne le dit pas non plus, et regarder laisse une trace', async () => {
    const { e, lire, cmd } = await site()
    const d = await lire()
    const csv = csvEvenement(d.commandes, d.vente, (c) => c.etat)
    expect(csv).not.toMatch(/Timothée|Lesage|dérivées/)
    expect(csv).toContain('Salomé Vasseur')
    const { id } = await cmd('SV-001')
    expect(valeur(await e.voirAcheteur(id))).toBe('Timothée Lesage, 1W')
    expect((await cmd('SV-001')).historique.at(-1)!.texte).toContain('A regardé qui envoie')
  })
})

describe('effacer les données d’un événement fini', () => {
  it('attend la livraison, puis efface tout sauf les totaux, même avec une réservation jamais payée', async () => {
    const { s, e, lire, cmd } = await site()
    const { secret } = await cmd('SV-006')
    const nina = await cmd('SV-004')
    valeur(await e.relireMot(nina.id, nina.pour!.mot, ''))
    expect((await cmd('SV-006')).etat).toBe('reservee')
    expect((await s.bde.ventes.effacerDonnees(SV)).ok).toBe(false)
    valeur(await s.demo.avancerAu('2027-02-15'))
    const ids = valeur(await e.preparerEtiquettes(SV))
    valeur(await s.demo.avancerAu('2027-02-20'))
    expect((await s.bde.ventes.effacerDonnees(SV)).ok).toBe(false)
    valeur(await e.livrer(ids))
    expect((await lire()).commandes.filter((c) => c.etat === 'reservee').map((c) => c.numero)).toEqual(['SV-006'])
    valeur(await s.bde.ventes.effacerDonnees(SV))
    const d = await lire()
    expect(d.commandes).toEqual([])
    expect(d.bilan).toMatchObject({ commandes: 8, articles: 9, paye: 1700 })
    expect((await s.ventes.ouvrirCommande(secret)).ok).toBe(false)
    expect(valeur(await s.demo.boiteDEnvoi()).some((m) => m.objet.includes('SV-'))).toBe(false)
  })
})

describe('un membre crée un événement seul', () => {
  it('duplique Noël sans ses commandes, coupé, avec les mêmes écarts de dates', async () => {
    const { s, e, lire } = await site()
    const id = valeur(await e.dupliquer(SV, { nom: 'Pâques', lettres: 'pq', livraison: '2027-03-30' }))
    const { vente, commandes } = await lire(id)
    expect(vente).toMatchObject({ nom: 'Pâques', slug: 'paques-2027', lettres: 'PQ', active: false, debut: '2027-03-16', finVente: '2027-03-24', limitePaiement: '2027-03-26', livraison: '2027-03-30' })
    expect(commandes).toEqual([])
    expect(vente.produits.map((p) => p.nom)).toEqual(['Rose', 'Boîte de chocolats'])
    expect(vente.produits.map((p) => restant(p, [])).join()).toBe('150,60')
    expect((await e.dupliquer(SV, { nom: 'Autre', lettres: 'PQ', livraison: '2027-03-30' })).ok).toBe(false)
    valeur(await e.supprimer(id))
    expect((await e.supprimer(SV)).ok).toBe(false)
    expect(valeur(await s.bde.listerVentes()).some((v) => v.id === id)).toBe(false)
  })
  it('refuse les réglages impossibles', async () => {
    const { e, lire } = await site()
    const { vente } = await lire()
    const [rose, chocolats] = vente.produits
    for (const faux of [{ nom: ' ' }, { livraison: null }, { finVente: '2027-01-30' }, { limitePaiement: '2027-02-20' }, { produits: [] }, { produits: [chocolats!] }, { lettres: 'P' }, { lettres: 'XX' }, { explication: '' }, { produits: [{ ...rose!, paiement: 'ecole-directe' as const }, chocolats!] }])
      expect([faux, (await e.regler(SV, { ...vente, ...faux })).ok]).toEqual([faux, false])
    valeur(await e.regler(SV, vente))
  })
  it('un événement payé par École Directe suit la liste de la comptable', async () => {
    const { s, e, lire, mails } = await site()
    const { vente } = await lire()
    const id = valeur(await e.creer({ ...vente, nom: 'Badges', lettres: 'BA', explicationEcole: 'onglet « Porte-monnaie », ligne « Badges »', produits: [{ ...vente.produits[0]!, id: '', nom: 'Badge', paiement: 'ecole-directe', destinataire: false, tailles: ['s'], couleurs: [{ nom: 'Violet', teinte: '#5b2a86' }] }] }))
    valeur(await s.bde.activerVente(id, true))
    valeur(await s.ventes.reserver('badges-2027', { ...SAISIE, produitId: undefined as never, taille: 'S', couleur: 'Violet', pour: null }, ''))
    const m = (await mails())[0]!
    expect(m.modele).toBe('reservation')
    expect(m.texte).toContain('1 badge (violet, taille S)')
    expect(m.texte).toContain('ligne « Badges »')
    const liste = s.demo.fausseListe(id)
    expect(liste).toContain('Badges')
    expect(liste).not.toContain('Pull')
    const c = (await lire(id)).commandes[0]!
    expect((await e.encaisser([c.id], 'carte')).ok).toBe(false)
  })
})

describe('petites règles', () => {
  it('accorde les noms et compte les jours', () => {
    expect([nommer('Boîte de chocolats', 2), nommer('Rose', 1), nommer('Choix', 3)]).toEqual(['boîtes de chocolats', 'rose', 'choix'])
    const v = { debut: '2027-02-01', finVente: '2027-02-09', limitePaiement: '2027-02-11', livraison: '2027-02-15' }
    expect(limiteMot(v as never)).toBe('2027-02-12')
    expect(limiteMot({ ...v, livraison: '2027-03-08' } as never)).toBe('2027-02-19')
    expect(erreurDates(v)).toBe('')
    expect(decaler(v, '2027-02-16').debut).toBe('2027-02-02')
  })
})
