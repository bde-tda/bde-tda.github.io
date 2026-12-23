import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Case, Champ, Choix, Confirmer, Nombre, Probleme, useAction } from '../../../composants/Champs.tsx'
import { Lu, Titre } from '../../../composants/Communs.tsx'
import { avertirDates, decaler, erreurDates } from '../../../domaine/boutique/evenements.ts'
import { lireMontant } from '../../../domaine/boutique/noms.ts'
import { ajouterJours, jourLong, prochainsMidis } from '../../../domaine/dates.ts'
import { simplifier } from '../../../domaine/tournoi/inscription.ts'
import type { CouleurEvenement, Produit, Vente } from '../../../domaine/types.ts'
import { reduire } from '../../../image.ts'
import { useLecture, useSite } from '../../../site.tsx'
import type { ReglagesEvenement as Reglages, Reponse, VenteBde } from '../../../stockage/contrat.ts'
import { outilsDemo, stockage } from '../../../stockage/index.ts'
import { TeteEvenement } from '../../Evenement.tsx'

const g = stockage.bde.ventes
const e = stockage.bde.evenements
const COULEURS: [CouleurEvenement, string][] = [['rose', 'Rose'], ['rouge', 'Rouge'], ['peche', 'Pêche'], ['dore', 'Doré'], ['vert', 'Vert'], ['menthe', 'Menthe'], ['bleu', 'Bleu'], ['lilas', 'Lilas']]
const MOTIFS: ['coeurs' | 'boules' | 'oeufs' | 'trefles', string][] = [['coeurs', 'Cœurs'], ['boules', 'Boules'], ['oeufs', 'Œufs'], ['trefles', 'Trèfles']]

/** Ce qui se tape dans les cases reste du texte : on ne le lit qu'à l'enregistrement. */
type ProduitSaisi = Produit & { prixTexte: string; stockTexte: string; veutCouleur: boolean; taillesTexte: string; cle: string }
const saisir = (p: Produit): ProduitSaisi => ({ ...p, cle: p.id || crypto.randomUUID(), prixTexte: p.prix === null ? '' : String(p.prix / 100).replace('.', ','), stockTexte: p.stockMax === null ? '' : String(p.stockMax), veutCouleur: p.couleurs.length > 0, taillesTexte: p.tailles.join(', ') })
const NOUVEAU: Produit = { id: '', nom: '', prix: null, paiement: 'sur-place', stockMax: null, quantiteMax: 10, couleurs: [], tailles: [], guide: [], photos: [], modele3d: null, destinataire: false, mot: false, anonymeOk: false }

/** Renvoie le produit, ou la phrase qui dit ce qui ne va pas. */
function lireProduit(saisi: ProduitSaisi): Produit | string {
  const { prixTexte, stockTexte, veutCouleur, taillesTexte, cle: _, ...p } = saisi
  const nom = p.nom.trim() || 'ce produit'
  const prix = prixTexte.trim() === '' ? null : lireMontant(prixTexte)
  if (prixTexte.trim() !== '' && prix === null) return `Le prix de «\u00a0${nom}\u00a0» n'est pas valable. Écris «\u00a02\u00a0» ou «\u00a02,50\u00a0».`
  if (stockTexte.trim() !== '' && !/^\d{1,5}$/.test(stockTexte.trim())) return `Le stock de «\u00a0${nom}\u00a0» doit être un nombre.`
  return { ...p, prix, stockMax: stockTexte.trim() === '' ? null : Number(stockTexte), couleurs: veutCouleur ? p.couleurs : [], tailles: taillesTexte.split(/[,;]/).map((t) => t.trim()).filter(Boolean) }
}

function CarteProduit({ p, changer, retirer, dejaCommande }: { p: ProduitSaisi; changer: (x: Partial<ProduitSaisi>) => void; retirer?: (() => void) | undefined; dejaCommande: boolean }) {
  const [avecTailles, setAvecTailles] = useState(p.tailles.length > 0)
  return (
    <fieldset className="carte-produit">
      <legend className="hors-ecran">{p.nom || 'Nouveau produit'}</legend>
      <Champ nom="Nom, au singulier">{(id) => <input id={id} value={p.nom} maxLength={40} placeholder="Rose" onChange={(x) => changer({ nom: x.target.value })} />}</Champ>
      <div className="deux">
        <Champ nom="Prix en euros">{(id) => <input id={id} inputMode="decimal" value={p.prixTexte} maxLength={7} placeholder="2,50" onChange={(x) => changer({ prixTexte: x.target.value })} />}</Champ>
        <Champ nom="Stock maximum">{(id) => <input id={id} inputMode="numeric" value={p.stockTexte} maxLength={5} placeholder="Sans limite" onChange={(x) => changer({ stockTexte: x.target.value })} />}</Champ>
      </div>
      <p className="lieu">Sans prix, on ne peut pas encore le réserver.{dejaCommande && ' Les commandes déjà faites gardent leur prix et leur mode de paiement.'}</p>
      <Choix nom="Où se paie-t-il&nbsp;?" valeur={p.paiement} options={[['sur-place', 'Au BDE'], ['ecole-directe', 'École Directe']]} changer={(paiement) => changer({ paiement })} />
      <Nombre nom="Maximum par réservation" valeur={p.quantiteMax} min={1} max={20} changer={(quantiteMax) => changer({ quantiteMax })} />
      <div>
        <p className="champ-nom">L'élève choisit aussi</p>
        <Case coche={p.destinataire} changer={(v) => changer(v ? { destinataire: true, mot: true, anonymeOk: true } : { destinataire: false, mot: false, anonymeOk: false })}>Une personne qui reçoit (prénom, initiale, classe)</Case>
        {p.destinataire && <Case coche={p.mot} changer={(mot) => changer({ mot })}>Un petit mot, relu par le BDE</Case>}
        {p.destinataire && <Case coche={p.anonymeOk} changer={(anonymeOk) => changer({ anonymeOk })}>Anonyme ou signé (sinon, toujours signé)</Case>}
        <Case coche={p.veutCouleur} changer={(veutCouleur) => changer({ veutCouleur, couleurs: veutCouleur && p.couleurs.length === 0 ? [{ nom: '', teinte: '#c62828' }] : p.couleurs })}>Une couleur</Case>
        {p.veutCouleur && (
          <>
            <ul className="edition">
              {p.couleurs.map((c, i) => (
                <li key={i}>
                  <input type="color" aria-label={`Teinte de ${c.nom || 'la couleur'}`} value={c.teinte} onChange={(x) => changer({ couleurs: p.couleurs.map((y, j) => (j === i ? { ...y, teinte: x.target.value } : y)) })} />
                  <input aria-label={`Couleur ${i + 1}`} value={c.nom} maxLength={20} placeholder="Rouge" onChange={(x) => changer({ couleurs: p.couleurs.map((y, j) => (j === i ? { ...y, nom: x.target.value } : y)) })} />
                  <button type="button" className="croix" aria-label={`Retirer ${c.nom || 'cette couleur'}`} onClick={() => changer({ couleurs: p.couleurs.filter((_, j) => j !== i), veutCouleur: p.couleurs.length > 1 })}>×</button>
                </li>
              ))}
            </ul>
            {p.couleurs.length < 8 && <button type="button" className="bouton second" onClick={() => changer({ couleurs: [...p.couleurs, { nom: '', teinte: '#f4e6d4' }] })}>Ajouter une couleur</button>}
          </>
        )}
        <Case coche={avecTailles} changer={(v) => { setAvecTailles(v); if (!v) changer({ taillesTexte: '' }) }}>Une taille</Case>
        {avecTailles && <Champ nom="Tailles" aide="Sépare-les par des virgules.">{(id) => <input id={id} value={p.taillesTexte} maxLength={80} placeholder="S, M, L" onChange={(x) => changer({ taillesTexte: x.target.value })} />}</Champ>}
      </div>
      {retirer && <button type="button" className="bouton second" onClick={retirer}>Retirer ce produit</button>}
    </fieldset>
  )
}

interface PropsFormulaire { depart: Reglages; bouton: string; envoyer: (r: Reglages) => Promise<Reponse<unknown>>; fini: () => void; dejaCommandes: string[] }

function Formulaire({ depart, bouton, envoyer, fini, dejaCommandes }: PropsFormulaire) {
  const [r, setR] = useState(depart)
  const [produits, setProduits] = useState(depart.produits.map(saisir))
  const [enregistre, setEnregistre] = useState(false)
  const { erreur, setErreur, occupe, lancer } = useAction()
  // « Le montrer dès maintenant » change le début pendant que ce formulaire est ouvert.
  const [debutVu, setDebutVu] = useState(depart.debut)
  if (depart.debut !== debutVu) {
    setDebutVu(depart.debut)
    setR({ ...r, debut: depart.debut })
  }
  const changer = (x: Partial<Reglages>) => { setEnregistre(false); setR((avant) => ({ ...avant, ...x })) }
  const changerProduits = (l: ProduitSaisi[]) => { setEnregistre(false); setProduits(l) }
  const date = (nom: string, cle: 'debut' | 'finVente' | 'limitePaiement' | 'livraison') => (
    <Champ nom={nom}>{(id) => <input id={id} type="date" value={r[cle] ?? ''} onChange={(x) => x.target.value && changer({ [cle]: x.target.value })} />}</Champ>
  )
  function enregistrer() {
    const lus = produits.map(lireProduit)
    const faux = lus.find((p) => typeof p === 'string')
    if (faux) return setErreur(faux as string)
    void lancer(() => envoyer({ ...r, produits: lus as Produit[] }), () => { setEnregistre(true); fini() })
  }
  async function ajouterImage(f: File | undefined) {
    if (!f) return
    setErreur('')
    try {
      const x = await g.ajouterFichier(await reduire(f))
      if (x.ok) changer({ image: x.valeur })
      else setErreur(x.message)
    } catch {
      setErreur(`«\u00a0${f.name}\u00a0» n'est pas une image lisible. Essaie en JPG ou PNG.`)
    }
  }
  const dates = erreurDates(r) || avertirDates(r)
  const place = produits.some((p) => p.paiement === 'sur-place')
  const ecole = produits.some((p) => p.paiement === 'ecole-directe')
  return (
    <form className="formulaire" noValidate onSubmit={(x) => { x.preventDefault(); enregistrer() }}>
      <h2>L'événement</h2>
      <Champ nom="Nom">{(id) => <input id={id} value={r.nom} maxLength={40} placeholder="Pâques" onChange={(x) => changer({ nom: x.target.value })} />}</Champ>
      <Champ nom="Texte de présentation">{(id) => <textarea id={id} rows={3} value={r.texte} maxLength={400} onChange={(x) => changer({ texte: x.target.value })} />}</Champ>
      <Champ nom="Lettres des numéros de commande" aide={`Les commandes s'appelleront ${r.lettres.trim().toUpperCase() || 'SV'}-001, ${r.lettres.trim().toUpperCase() || 'SV'}-002…`}>{(id) => <input id={id} className="court" value={r.lettres} maxLength={4} autoCapitalize="characters" onChange={(x) => changer({ lettres: x.target.value })} />}</Champ>

      <h2>Les dates</h2>
      <div className="deux">
        {date('Apparaît le', 'debut')}
        {date('Disparaît après le', 'finVente')}
        {date('Dernier jour pour payer', 'limitePaiement')}
        {date('Livraison', 'livraison')}
      </div>
      {dates && <p className="alerte">{dates}</p>}
      <p className="lieu">Après la date de fin, l'événement disparaît tout seul. Les commandes restent ici, et les liens personnels marchent encore.</p>

      <h2>L'allure</h2>
      <div className="apercu-tete"><TeteApercu v={r} /></div>
      <div className="champ">
        <span className="champ-nom">Couleur</span>
        <div className="palette" role="group" aria-label="Couleur">{COULEURS.map(([c, nom]) => <button key={c} type="button" className={`couleur-${c}`} aria-pressed={r.couleur === c} onClick={() => changer({ couleur: c })}>{nom}</button>)}</div>
      </div>
      {!r.image && <Choix nom="Dessin" valeur={r.motif ?? 'trefles'} options={MOTIFS} changer={(m) => changer({ motif: m === 'trefles' ? null : m })} />}
      {r.image ? <button type="button" className="bouton second" onClick={() => changer({ image: null })}>Retirer l'image</button> : <Champ nom="Image à la place du dessin (facultatif)" aide="Sans aucun élève dessus.">{(id) => <input id={id} type="file" accept="image/*" onChange={(x) => { void ajouterImage(x.target.files?.[0]); x.target.value = '' }} />}</Champ>}
      {outilsDemo && r.image && <p className="note-demo">Démo&nbsp;: l'image reste sur cet appareil.</p>}

      <h2>Les produits</h2>
      {produits.map((p, i) => (
        <CarteProduit
          key={p.cle} p={p} dejaCommande={dejaCommandes.includes(p.id)} changer={(x) => changerProduits(produits.map((y, j) => (j === i ? { ...y, ...x } : y)))}
          retirer={produits.length > 1 && !dejaCommandes.includes(p.id) ? () => changerProduits(produits.filter((_, j) => j !== i)) : undefined}
        />
      ))}
      {produits.length < 8 && <button type="button" className="bouton second" onClick={() => changerProduits([...produits, saisir(NOUVEAU)])}>Ajouter un produit</button>}

      <h2>Comment payer</h2>
      {place && <Champ nom="Au BDE&nbsp;: où et quand" aide="Cette phrase va dans le mail et sur la page de l'élève.">{(id) => <textarea id={id} rows={2} value={r.explication} maxLength={200} placeholder="au stand du BDE, de 11 h 50 à 13 h 40" onChange={(x) => changer({ explication: x.target.value })} />}</Champ>}
      {ecole && <Champ nom="Sur École Directe&nbsp;: le chemin" aide="La comptable te donne le chemin exact.">{(id) => <textarea id={id} rows={2} value={r.explicationEcole} maxLength={300} onChange={(x) => changer({ explicationEcole: x.target.value })} />}</Champ>}

      <div className="collant enregistrer">
        <Probleme>{erreur}</Probleme>
        <button type="submit" className="bouton" disabled={occupe || enregistre}>{enregistre ? 'Enregistré' : bouton}</button>
      </div>
    </form>
  )
}

/** L'aperçu n'est pas le titre de la page : il ne change ni l'onglet ni le plan de la page. */
const TeteApercu = ({ v }: { v: Reglages }) => <TeteEvenement v={{ ...v, nom: v.nom || 'Nom' }} apercu />

export function ReglagesEvenement({ d }: { d: VenteBde }) {
  const v = d.vente
  const { aujourdhui } = useSite()
  const aller = useNavigate()
  const { erreur, lancer } = useAction()
  const vide = d.commandes.length === 0
  return (
    <>
      <Formulaire depart={v} bouton="Enregistrer les réglages" envoyer={(r) => e.regler(v.id, r)} fini={() => undefined} dejaCommandes={[...new Set(d.commandes.map((c) => c.produitId))]} />
      <section>
        <h2>Le refaire plus tard</h2>
        <p>Copie les textes, les produits et les réglages, avec de nouvelles dates. Les commandes ne sont pas copiées.</p>
        <Link className="bouton second suite" to={`/bde/ventes/nouveau?de=${v.id}`}>Dupliquer cet événement</Link>
      </section>
      <section>
        <h2>Quand tout est fini</h2>
        <Probleme>{erreur}</Probleme>
        {vide ? (
          <>
            <p>{d.bilan ? 'Les données des élèves sont effacées. Il reste les totaux.' : 'Aucune commande\u00a0: tu peux supprimer cet événement.'}</p>
            <div className="suite"><Confirmer nom="Supprimer l'événement" question="C'est définitif. Pour seulement le cacher, coupe-le avec l'interrupteur en haut." oui="Supprimer pour toujours" faire={() => void lancer(() => e.supprimer(v.id), () => void aller('/bde/ventes', { replace: true }))} /></div>
          </>
        ) : (
          <>
            <p>Efface les noms, les adresses, les petits mots et les paiements. Il reste les totaux.</p>
            {aujourdhui > (v.livraison ?? v.limitePaiement)
              ? <div className="suite"><Confirmer nom="Supprimer les données des élèves" question="C'est définitif&nbsp;: impossible de revenir en arrière. Les liens personnels ne marcheront plus." oui="Supprimer pour toujours" faire={() => void lancer(() => g.effacerDonnees(v.id))} /></div>
              : <p className="lieu">Le bouton apparaîtra le lendemain de la livraison.</p>}
          </>
        )}
      </section>
    </>
  )
}

/** « Pâques » donne « PA ». Le BDE peut changer. */
const proposer = (nom: string) => simplifier(nom).replace(/[^a-z]/g, '').slice(0, 2).toUpperCase()

function Copie({ v }: { v: Vente }) {
  const { aujourdhui } = useSite()
  const aller = useNavigate()
  const { erreur, occupe, lancer } = useAction()
  const [nom, setNom] = useState('')
  const [lettres, setLettres] = useState<string | null>(null)
  const [livraison, setLivraison] = useState('')
  const l = lettres ?? proposer(nom)
  const dates = livraison ? decaler(v, livraison) : null
  return (
    <form className="formulaire" noValidate onSubmit={(x) => { x.preventDefault(); if (dates) void lancer(() => e.dupliquer(v.id, { nom, lettres: l, livraison }), (id) => void aller(`/bde/ventes/${id}/reglages`, { replace: true })) }}>
      <Champ nom="Nom du nouvel événement">{(id) => <input id={id} value={nom} maxLength={40} placeholder="Pâques" onChange={(x) => setNom(x.target.value)} />}</Champ>
      <Champ nom="Jour de livraison">{(id) => <input id={id} type="date" value={livraison} min={aujourdhui} onChange={(x) => setLivraison(x.target.value)} />}</Champ>
      <Champ nom="Lettres des numéros de commande" aide={l ? `${l.toUpperCase()}-001, ${l.toUpperCase()}-002…` : 'Une à quatre lettres.'}>{(id) => <input id={id} className="court" value={l} maxLength={4} autoCapitalize="characters" onChange={(x) => setLettres(x.target.value)} />}</Champ>
      {dates && <p className="statut">Il apparaît le <b>{jourLong(dates.debut)}</b>, disparaît après le <b>{jourLong(dates.finVente)}</b>, et se paie jusqu'au <b>{jourLong(dates.limitePaiement)}</b>. Les mêmes écarts que «&nbsp;{v.nom} ». Tout se change ensuite.</p>}
      {dates && avertirDates(dates) && <p className="alerte">{avertirDates(dates)}</p>}
      <Probleme>{erreur}</Probleme>
      <button type="submit" className="bouton" disabled={occupe || !nom.trim() || !dates}>Créer la copie</button>
      <p className="lieu">Les élèves ne la voient pas tant que tu ne l'actives pas.</p>
    </form>
  )
}

export function NouvelEvenement() {
  const { aujourdhui } = useSite()
  const aller = useNavigate()
  const ventes = useLecture('ventes-bde', () => stockage.bde.listerVentes())
  const [choisi, setChoisi] = useState(() => new URLSearchParams(location.search).get('de'))
  // Neuf midis de cours à partir de la semaine prochaine : jamais un dimanche ni les vacances.
  const midis = prochainsMidis(ajouterJours(aujourdhui, 7), 9, ['lundi', 'mardi', 'jeudi', 'vendredi'])
  const depart: Reglages = {
    nom: '', lettres: '', texte: '', couleur: 'lilas', motif: null, image: null, debut: midis[0]!, finVente: midis[5]!, limitePaiement: midis[6]!, livraison: midis[8]!,
    explication: 'au stand du BDE, de 11 h 50 à 13 h 40', explicationEcole: '', produits: [NOUVEAU],
  }
  return (
    <>
      <p className="retour"><Link to="/bde/ventes">Ventes</Link></p>
      <Titre onglet="Nouvel événement">Nouvel événement</Titre>
      <Lu de={ventes}>
        {(liste) => {
          const anciens = liste.filter((v) => v.genre === 'evenement')
          const v = anciens.find((x) => x.id === choisi)
          return (
            <>
              <div className="champ depart">
                <span className="champ-nom">Partir de</span>
                <div className="mots" role="group" aria-label="Partir de">
                  {anciens.map((x) => <button key={x.id} type="button" aria-pressed={x.id === choisi} onClick={() => setChoisi(x.id)}>{x.nom}</button>)}
                  <button type="button" aria-pressed={choisi === 'vide'} onClick={() => setChoisi('vide')}>Une page vide</button>
                </div>
                <small>Le plus rapide&nbsp;: copier un ancien événement, puis changer ce qu'il faut.</small>
              </div>
              {v && <Copie key={v.id} v={v} />}
              {choisi === 'vide' && <Formulaire depart={depart} bouton="Créer l'événement" envoyer={async (r) => { const x = await e.creer(r); if (x.ok) void aller(`/bde/ventes/${x.valeur}/commandes`, { replace: true }); return x }} fini={() => undefined} dejaCommandes={[]} />}
            </>
          )
        }}
      </Lu>
    </>
  )
}
