import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { enCsv } from '../src/domaine/boutique/commandes.ts'
import { lireExcel } from '../src/domaine/boutique/excel.ts'
import { decoder, devinerColonnes, interpreter, lireTexte, semblesComplete } from '../src/domaine/boutique/liste.ts'
import { mailsDe, motsInconnus, remplir, texteOrigine, TEXTES } from '../src/domaine/boutique/mails.ts'
import { cleClasse, lireDate, lireMontant, lireNom, memeNom } from '../src/domaine/boutique/noms.ts'
import type { CommandeSaisie, LigneListe, NomMail } from '../src/domaine/types.ts'
import { CLASSES } from '../src/stockage/demo/exemples.ts'
import { creerStockageDemo } from '../src/stockage/demo/stockageDemo.ts'
import { fauxCasier, valeur } from './outils.ts'

const site = () => {
  const s = creerStockageDemo(fauxCasier())
  const b = s.bde.ventes
  const lire = async () => valeur(await b.lire('pulls'))
  const lignes = (csv = s.demo.fausseListe()) => { const t = lireTexte(csv, CLASSES); return interpreter(t, devinerColonnes(t, CLASSES)) }
  const importer = async (l: LigneListe[] = lignes().lignes, complete = true, arreteeAu = '2027-02-04') => valeur(await b.importer('pulls', l, { arreteeAu, complete }))
  const etat = async (n: string) => (await lire()).commandes.find((c) => c.numero === n)!.etat
  const id = async (n: string) => (await lire()).commandes.find((c) => c.numero === n)!.id
  const cas = async (nom: string) => { const c = (await lire()).comparaison!; return [...c.douteux, ...c.surs, ...c.sansReservation].find((x) => x.nom.includes(nom))! }
  const repondre = async (nom: string, texte: string) => { const c = await cas(nom); valeur(await b.trancher('pulls', c.cle, c.reponses.find((r) => r.texte.includes(texte))!.id)) }
  const validerTout = async () => valeur(await b.validerSurs('pulls', (await lire()).comparaison!.surs.map((c) => c.cle)))
  return { s, b, lire, lignes, importer, etat, id, cas, repondre, validerTout }
}
const SAISIE: CommandeSaisie = { prenom: 'Camille', nom: 'Dubrœucq', classe: 'TX', mail: 'camille@exemple.fr', taille: 'S', couleur: 'Crème', quantite: 1 }

describe('lire ce qu’écrit la comptable', () => {
  it('les noms', () => {
    const sur = (l: string, prenom: string, nom: string) => memeNom(lireNom(l), { prenom, nom, classe: '' })
    expect(sur('CREPIN Eloise', 'Éloïse', 'Crépin')).toBe(true)
    expect(sur('DHAENE Maelys', 'Maëlys', "D'Haene")).toBe(true)
    expect(sur('VAN DEN BERGHE Anatole', 'Anatole', 'Vandenberghe')).toBe(true)
    expect(sur('Zoé NGUYEN CARLIER', 'Zoé', 'Nguyen-Carlier')).toBe(true)
    expect(sur('MOREL Inès', 'Inès', 'Belkacem')).toBe(false)
    expect(sur('', '', '')).toBe(false)
  })
  it('les classes', () => {
    for (const c of ['TG3', 'Terminale 3', 'T°3', 'Tle G3', 'TERM 3']) expect(cleClasse(c)).toBe('t3')
    for (const c of ['1G2', '1ère 2', 'Première 2']) expect(cleClasse(c)).toBe('12')
    for (const c of ['2nde 4', 'Seconde 4', '2GT4', '2NDE 4']) expect(cleClasse(c)).toBe('24')
    expect(cleClasse('TSTMG3')).not.toBe(cleClasse('TG3'))
    expect(cleClasse('T°Y')).toBe(cleClasse('TY'))
    expect(cleClasse('')).toBe('')
  })
  it('les montants, sans jamais deviner', () => {
    for (const m of ['35', '35,00', '35.00', '35 €', '35,00 EUR', '+35']) expect(lireMontant(m), m).toBe(3500)
    expect(lireMontant('1 035,00')).toBe(103500)
    expect(lireMontant('1.035,00')).toBe(103500)
    expect(lireMontant('-35,00')).toBe(-3500)
    for (const m of ['payé', '', '35 €/pull', '35.000', '3,5,0']) expect(lireMontant(m), m).toBeNull()
  })
  it('les dates', () => {
    for (const d of ['28/01/2027', '28/1/27', '2027-01-28', '28 janv. 2027', '28 janvier 2027', '46415']) expect(lireDate(d), d).toBe('2027-01-28')
    for (const d of ['31/02/2027', 'hier', '35']) expect(lireDate(d), d).toBeNull()
  })
  it('un texte collé avec ou sans colonnes, avec ou sans titres', () => {
    const lu = (t: string) => { const x = lireTexte(t, CLASSES); return interpreter(x, devinerColonnes(x, CLASSES)).lignes.map((l) => [l.nom, cleClasse(l.classe), l.montant, l.date]) }
    const attendu = [['CREPIN Eloise', '2y', 3500, '2027-01-29'], ['WARLOP Sacha', 'ty', 7000, '2027-01-30']]
    expect(lu('CREPIN Eloise\t2NDE Y\t29/01/2027\t35,00\nWARLOP Sacha\tT°Y\t30/01/2027\t70,00')).toEqual(attendu)
    expect(lu('CREPIN Eloise 2NDE Y 29/01/2027 35,00 €\nWARLOP Sacha TY 30/01/2027 70 €')).toEqual(attendu)
    expect(lu('"Nom, prénom","Classe","Date","Crédit","Débit"\r\n"CREPIN Eloise","2Y","29/01/2027","35,00",""\r\n"WARLOP Sacha","TY","30/01/2027","70,00",""')).toEqual(attendu)
    expect(lu('Nom;Prénom;Classe;Date;Montant payé\nCREPIN;Eloise;2Y;29/01/2027;35\nWARLOP;Sacha;TY;30/01/2027;70\nVIDE;Zéro;TY;30/01/2027;0')).toEqual(attendu)
  })
  it('un vieux fichier avec ses accents', () => {
    expect(decoder(new Uint8Array([0x45, 0x6c, 0xe9, 0x61]))).toBe('Eléa')
    expect(decoder(new TextEncoder().encode('Eléa'))).toBe('Eléa')
  })
  it('un vrai fichier Excel donne la même chose que le texte', async () => {
    const feuilles = await lireExcel(new Uint8Array(readFileSync('public/exemples/fausse-liste.xlsx')))
    expect(feuilles.map((f) => f.nom)).toEqual(['Paiements', 'Notes & infos'])
    const t = feuilles[0]!.lignes
    const x = interpreter(t, devinerColonnes(t, CLASSES))
    const { lignes, total, annonce } = site().lignes()
    expect([x.total, x.annonce]).toEqual([total, annonce])
    expect(x.lignes.map((l) => [l.nom, l.classe, l.montant, l.date])).toEqual(lignes.map((l) => [l.nom, l.classe, l.montant, l.date]))
  })
  it('devine si la liste reprend tout', () => {
    const l = (nom: string): LigneListe => ({ nom, classe: 'TX', montant: 3500, brut: '35', date: null })
    expect(semblesComplete([l('A B')], [l('B A'), l('C D')])).toBe(true)
    expect(semblesComplete([l('A B')], [l('C D')])).toBe(false)
    expect(semblesComplete([l('A B'), l('E F')], [l('A B')])).toBeNull()
  })
})

describe('comparaison avec la fausse liste', () => {
  it('donne les groupes et les totaux calculés à la main', async () => {
    const x = site()
    expect((await x.lire()).resume).toMatchObject({ commandes: 28, attendu: 105000, paye: 7000 })
    const l = x.lignes()
    expect([l.lignes.length, l.total, l.annonce]).toEqual([24, 90500, 94000])
    await x.importer()
    const { comparaison: c, commandes } = await x.lire()
    const total = (cas: { montant: number }[]) => cas.reduce((n, y) => n + y.montant, 0)
    const n = (ids: string[]) => ids.map((i) => commandes.find((y) => y.id === i)!.numero).toSorted()
    expect(c!.surs).toHaveLength(7)
    expect(n(c!.surs.flatMap((y) => y.commandes))).toEqual(['P-001', 'P-002', 'P-003', 'P-004', 'P-005', 'P-006', 'P-007', 'P-008'])
    expect(total(c!.surs)).toBe(31500)
    expect(n(c!.pasPayees)).toEqual(['P-024', 'P-025', 'P-026', 'P-027'])
    expect(c!.sansReservation.map((y) => y.nom)).toEqual(['DESCAMPS Victor', 'ROUSSEL Lison'])
    expect(total(c!.sansReservation)).toBe(10500)
    expect(c!.douteux).toHaveLength(11)
    expect(total(c!.douteux)).toBe(41500)
    expect(c!.douteux.map((y) => y.genre)).toEqual(['homonymes', 'homonymes', 'choisir', 'double', 'trop', 'proche', 'proche', 'proche', 'partiel', 'annulee', 'illisible'])
    expect(total(c!.dejaComptes)).toBe(7000)
  })
  it('ne passe rien en « payée » sans le BDE, et chaque commande est dans un groupe et un seul', async () => {
    const x = site()
    const avant = (await x.lire()).commandes.map((c) => c.etat)
    await x.importer()
    const { commandes, comparaison: c } = await x.lire()
    expect(commandes.map((y) => y.etat)).toEqual(avant)
    const cites = [...c!.surs, ...c!.douteux].flatMap((y) => y.commandes).concat(c!.pasPayees)
    expect(cites.toSorted()).toEqual(commandes.filter((y) => y.etat === 'reservee').map((y) => y.id).toSorted())
    expect(new Set(cites).size).toBe(cites.length)
  })
  it('valider, puis relire la même liste, ne compte aucun euro en double', async () => {
    const x = site()
    await x.importer()
    expect(await x.validerTout()).toBe(8)
    expect((await x.lire()).resume).toMatchObject({ paye: 38500, manque: 66500 })
    await x.importer()
    const r = await x.lire()
    expect(r.comparaison!.surs).toEqual([])
    expect(r.comparaison!.douteux).toHaveLength(11)
    expect(r.resume.paye).toBe(38500)
  })
  it('suivre les réponses proposées règle tous les cas', async () => {
    const x = site()
    await x.importer()
    await x.validerTout()
    await x.repondre('GASPARD', 'Martial Gaspard')
    await x.repondre('WATTEL', 'Faustine Wattel, 2Z')
    await x.repondre('LESAGE', 'P-013')
    await x.repondre('DERYCKE', 'double')
    await x.repondre('HENNEBELLE', 'Alix')
    await x.repondre('QUENTIN', 'Jade')
    await x.repondre('MOREL', 'Inès')
    await x.repondre('LEFEVRE', 'Clothilde')
    await x.repondre('BONNEL', 'Attendre')
    await x.repondre('FLAMENT', 'Rétablir')
    await x.repondre('VERHAEGHE', 'attendu')
    const r = await x.lire()
    expect(r.comparaison!.douteux).toEqual([])
    expect(r.resume).toMatchObject({ commandes: 29, attendu: 108500, paye: 80000, aRembourser: 0 }) // 385 + 415, additionnés à la main
    expect(await x.etat('P-012')).toBe('payee')
    expect(await x.etat('P-011')).toBe('reservee')
    expect(await x.etat('P-017')).toBe('payee')
    expect(await x.etat('P-021')).toBe('reservee')
    // Relire la même liste ne rouvre aucun cas.
    await x.importer()
    const encore = await x.lire()
    expect([encore.comparaison!.douteux, encore.comparaison!.surs, encore.resume.paye]).toEqual([[], [], 80000])
  })
  it('les 5 € qui manquaient arrivent dans la liste suivante, complète ou non', async () => {
    for (const complete of [true, false]) {
      const x = site()
      await x.importer()
      await x.repondre('BONNEL', 'Attendre')
      const suite: LigneListe = { nom: 'BONNEL Ulysse', classe: '2X', montant: 500, brut: '5', date: '2027-02-10' }
      await x.importer(complete ? [...x.lignes().lignes, suite] : [suite], complete)
      const c = await x.cas('BONNEL')
      expect([c.genre, c.montant]).toEqual(['sur', 500])
    }
  })
  it('un paiement disparu de la liste est signalé', async () => {
    const x = site()
    await x.importer(x.lignes().lignes.filter((l) => !l.nom.includes('LEMAIRE')))
    expect((await x.cas('LEMAIRE')).genre).toBe('disparu')
    await x.repondre('LEMAIRE', 'Retirer')
    expect(await x.etat('P-028')).toBe('reservee')
  })
  it('un paiement en retard attend une décision', async () => {
    const x = site()
    await x.importer([...x.lignes().lignes, { nom: 'PREVOST Gabin', classe: 'TW', montant: 3500, brut: '35', date: '2027-02-22' }])
    expect((await x.cas('PREVOST')).genre).toBe('retard')
  })
  it('remettre une commande à « réservé » remet son argent à traiter', async () => {
    const x = site()
    await x.importer()
    await x.validerTout()
    valeur(await x.b.reculer(await x.id('P-004')))
    const c = await x.cas('OUKACI')
    expect([c.genre, c.montant, c.commandes.length]).toEqual(['sur', 3500, 1])
    expect(await x.etat('P-005')).toBe('payee')
  })
  it('un paiement noté à la main n’est pas compté une deuxième fois par la liste', async () => {
    const x = site()
    expect((await x.b.payerALaMain(await x.id('P-001'), '')).ok).toBe(false)
    valeur(await x.b.payerALaMain(await x.id('P-001'), 'vu avec la comptable'))
    await x.importer()
    expect((await x.lire()).comparaison!.dejaComptes.map((d) => d.nom)).toContain('CREPIN Eloise')
  })
  it('celui qui a payé sans réserver : le BDE crée sa commande, elle est payée', async () => {
    const x = site()
    await x.importer()
    const c = await x.cas('ROUSSEL')
    const numero = valeur(await x.b.ajouterCommande('pulls', { ...SAISIE, prenom: 'Lison', nom: 'Roussel', classe: 'TZ', mail: '', quantite: 2 }, c.cle))
    expect(await x.etat(numero)).toBe('payee')
    await x.importer()
    expect((await x.lire()).comparaison!.sansReservation.map((y) => y.nom)).toEqual(['DESCAMPS Victor'])
  })
})

describe('parcours d’un pull', () => {
  it('réserver, lire le bon mail, changer de taille, payer, recevoir', async () => {
    const x = site()
    const { secret, numero } = valeur(await x.s.ventes.reserver('pulls', SAISIE, ''))
    expect(numero).toBe('P-030')
    expect(secret.length).toBeGreaterThanOrEqual(22)
    const mail = valeur(await x.s.demo.boiteDEnvoi())[0]!
    expect(mail.a).toBe('camille@exemple.fr')
    expect(mail.objet).toBe('Ton pull du lycée : il reste à payer (commande P-030)')
    // Les espaces insécables empêchent « 35 € » et « 23 h 59 » de se couper en fin de ligne.
    expect(mail.texte.replaceAll('\u00a0', ' ')).toBe(`Salut Camille,
Ta réservation est bien enregistrée : 1 pull, couleur crème, taille S, pour 35 €.
Pour la valider, il faut payer sur École Directe avant le vendredi 19 février à 23 h 59 : dans le porte-monnaie ouvert par le lycée (chemin exact à confirmer par la comptable).
Si c'est un parent qui paie, transfère-lui ce mail.
Vérifie bien ta taille. Tu peux la changer ici jusqu'au vendredi 19 février à 23 h 59 : https://exemple.fr/commande/#${secret}
Sans paiement à cette date, ta réservation sera annulée.
Le BDE TDADDICT`)
    valeur(await x.s.ventes.modifierCommande(secret, 'M', 'Violet'))
    expect(valeur(await x.s.demo.boiteDEnvoi())[0]!.modele).toBe('modifiee')

    await x.importer()
    expect((await x.cas('CQ Camille')).genre).toBe('sur')
    await x.validerTout()
    expect(await x.etat('P-030')).toBe('payee')
    expect(valeur(await x.b.envoyer('pulls', 'paiement', [await x.id('P-030')]))).toEqual({ envoyes: 1, sansAdresse: 0 })
    expect(valeur(await x.b.envoyer('pulls', 'paiement', [await x.id('P-030')])).envoyes).toBe(0)

    expect(valeur(await x.b.commanderAuFournisseur('pulls'))).toBe(12)
    expect((await x.s.ventes.modifierCommande(secret, 'L', 'Violet')).ok).toBe(false)
    expect((await x.b.arriver('pulls', { lieu: '', quand: '' })).ok).toBe(false)
    valeur(await x.b.arriver('pulls', { lieu: 'au stand du BDE', quand: 'mardi à 12 h' }))
    expect(valeur(await x.s.ventes.ouvrirCommande(secret)).retrait).toContain('au stand du BDE, mardi à 12 h')
    valeur(await x.b.remettre(await x.id('P-030')))
    expect(await x.etat('P-030')).toBe('remise')
  })
  it('le numéro n’ouvre rien, et le lien ne montre rien du BDE', async () => {
    const x = site()
    for (const s of ['P-001', '', 'c-1']) expect((await x.s.ventes.ouvrirCommande(s)).ok).toBe(false)
    const { secret } = valeur(await x.s.ventes.reserver('pulls', SAISIE, ''))
    valeur(await x.b.noter(await x.id('P-030'), 'note du BDE'))
    const vu = JSON.stringify(valeur(await x.s.ventes.ouvrirCommande(secret)))
    for (const mot of ['note du BDE', 'Dubrœucq', 'historique', 'Crépin']) expect(vu).not.toContain(mot)
  })
  it('rien de privé dans ce que lit un visiteur', async () => {
    const { s } = site()
    const vu = JSON.stringify([valeur(await s.ventes.listerVisibles()), valeur(await s.ventes.lire('pulls')), valeur(await s.reglages.lire())])
    for (const mot of ['Crépin', '@', 'P-001', 'CREPIN']) expect(vu).not.toContain(mot)
  })
  it('refuse les mauvaises saisies, les robots et les réservations fermées', async () => {
    const { s } = site()
    const essai = async (m: Partial<CommandeSaisie>, piege = '') => (await s.ventes.reserver('pulls', { ...SAISIE, ...m }, piege)).ok
    expect(await essai({ prenom: 'www.pub.fr' })).toBe(false)
    expect(await essai({ nom: 'Promo 50' })).toBe(false)
    expect(await essai({ mail: 'camille@exemple' })).toBe(false)
    expect(await essai({ mail: 'a@b.fr,c@d.fr' })).toBe(false)
    expect(await essai({ taille: '' })).toBe(false)
    expect(await essai({ quantite: 6 })).toBe(false)
    expect(await essai({ classe: 'TG9' })).toBe(false)
    expect(await essai({}, 'robot')).toBe(false)
    expect(await essai({ nom: "D'Haene-Lœw" })).toBe(true)
    await s.demo.avancerAu('2027-02-20')
    expect(await essai({})).toBe(false)
  })
  it('un prix vide ferme les réservations, et l’ancien prix reste sur les commandes', async () => {
    const x = site()
    const { vente: v } = await x.lire()
    const regler = async (prix: number | null) => valeur(await x.b.regler('pulls', { ...v, ...v.produits[0]!, nom: v.nom, prix }))
    await regler(4000)
    expect((await x.lire()).resume.attendu).toBe(105000)
    await regler(null)
    expect((await x.s.ventes.reserver('pulls', SAISIE, '')).ok).toBe(false)
  })
  it('n’annule que les vraies impayées, après la dernière liste', async () => {
    const x = site()
    await x.importer()
    expect((await x.b.annulerImpayees('pulls', false)).ok).toBe(false)
    valeur(await x.s.ventes.annulerCommande((await x.lire()).commandes.find((c) => c.numero === 'P-024')!.secret, true))
    await x.s.demo.avancerAu('2027-02-22')
    expect((await x.b.annulerImpayees('pulls', false)).ok).toBe(false)
    await x.importer(undefined, true, '2027-02-22')
    expect(valeur(await x.b.annulerImpayees('pulls', false))).toBe(3)
    expect(await x.etat('P-024')).toBe('reservee')
    expect(await x.etat('P-021')).toBe('reservee')
    expect(await x.etat('P-025')).toBe('annulee')
  })
  it('annuler une commande payée l’inscrit à rembourser, la rétablir l’enlève', async () => {
    const x = site()
    valeur(await x.b.annuler(await x.id('P-028'), 'déménagement'))
    expect((await x.lire()).resume).toMatchObject({ paye: 3500, aRembourser: 3500 })
    expect(valeur(await x.s.demo.boiteDEnvoi())[0]!.texte).toContain('Tu avais payé 35\u00a0€')
    valeur(await x.b.retablir(await x.id('P-028')))
    expect(await x.etat('P-028')).toBe('payee')
  })
  it('efface les données seulement quand tout est fini, et garde les totaux', async () => {
    const x = site()
    expect((await x.b.effacerDonnees('pulls')).ok).toBe(false)
    await x.s.demo.avancerAu('2027-02-22')
    valeur(await x.b.annulerImpayees('pulls', true))
    expect((await x.b.effacerDonnees('pulls')).ok).toBe(false)
    valeur(await x.b.commanderAuFournisseur('pulls'))
    valeur(await x.b.arriver('pulls', { lieu: 'au stand', quand: 'mardi' }))
    for (const c of (await x.lire()).commandes.filter((y) => y.etat === 'arrivee')) valeur(await x.b.remettre(c.id))
    valeur(await x.b.effacerDonnees('pulls'))
    const r = await x.lire()
    expect([r.commandes, r.paiements, r.liste]).toEqual([[], [], null])
    expect(r.bilan).toMatchObject({ commandes: 2, articles: 2, paye: 7000 })
  })
})

describe('mails et exports', () => {
  it('met le « s » à partir de 2, sans toucher au modèle', () => {
    const mots = { quantité: '2', prénom: '{couleur}', couleur: 'violet', 'info taille': '' }
    expect(remplir({ objet: '{quantité} pull', texte: '{prénom}\n{info taille}\n{quantité} pulls' }, mots)).toEqual({ objet: '2 pulls', texte: '{couleur}\n2 pulls', manque: [] })
    expect(remplir({ objet: '', texte: '{taille}' }, mots).manque).toEqual(['taille'])
  })
  it('refuse un mot mal recopié', async () => {
    const vente = (await site().s.bde.listerVentes())
    const tous = (Object.keys(TEXTES) as NomMail[])
    for (const v of valeur(vente)) for (const m of v.genre === 'pulls' ? mailsDe(v) : tous.filter((x) => x !== 'arrivee')) expect([m, motsInconnus(texteOrigine(v.genre, m), m, v.genre)]).toEqual([m, []])
    const { b } = site()
    expect((await b.ecrireMail('pulls', 'relance', { objet: 'x', texte: 'Salut {prenom}' })).ok).toBe(false)
    valeur(await b.ecrireMail('pulls', 'relance', { objet: 'x', texte: 'Salut {prénom}' }))
    valeur(await b.ecrireMail('pulls', 'relance', null))
    expect(valeur(await b.lire('pulls')).textes.relance).toEqual(TEXTES.relance)
  })
  it('un nom ou une note ne devient jamais une formule Excel', () => {
    expect(enCsv([['=1+1', 'a;b', -5]])).toBe(`\ufeff'=1+1;"a;b";-5\r\n`)
  })
})
