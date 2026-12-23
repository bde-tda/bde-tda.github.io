import { useState } from 'react'
import { Link } from 'react-router'
import { Champ, Confirmer, Nombre, Probleme, useAction } from '../../../composants/Champs.tsx'
import { useFichier, Vue3D } from '../../../composants/Pull.tsx'
import { lireMontant } from '../../../domaine/boutique/noms.ts'
import { prixLisible } from '../../../domaine/etats.ts'
import type { LigneGuide } from '../../../domaine/types.ts'
import { useSite } from '../../../site.tsx'
import type { ReglagesVente, VenteBde } from '../../../stockage/contrat.ts'
import { outilsDemo, stockage } from '../../../stockage/index.ts'

const g = stockage.bde.ventes

/** Réduit la photo. La redessiner enlève aussi le lieu et la date cachés dans le fichier. */
async function reduire(f: File): Promise<Blob> {
  const image = await createImageBitmap(f)
  const echelle = Math.min(1, 1200 / Math.max(image.width, image.height))
  const toile = document.createElement('canvas')
  toile.width = Math.round(image.width * echelle)
  toile.height = Math.round(image.height * echelle)
  toile.getContext('2d')!.drawImage(image, 0, 0, toile.width, toile.height)
  return new Promise((oui, non) => toile.toBlob((b) => (b ? oui(b) : non(new Error('image'))), 'image/jpeg', 0.82))
}

function Vignette({ id, n, retirer, avancer }: { id: string; n: number; retirer: () => void; avancer?: () => void }) {
  const adresse = useFichier(id)
  return <li>{adresse ? <img src={adresse} alt={`Photo ${n}`} /> : <span>Photo {n}</span>}<button type="button" onClick={retirer}>Retirer</button>{avancer && <button type="button" onClick={avancer}>Mettre avant</button>}</li>
}

const ligneVide: LigneGuide = { taille: '', largeur: null, longueur: null }

export function ReglagesDeVente({ d }: { d: VenteBde }) {
  const v = d.vente
  const p = v.produits[0]!
  const { aujourdhui } = useSite()
  const [r, setR] = useState<ReglagesVente>({ nom: v.nom, texte: v.texte, debut: v.debut, finVente: v.finVente, limitePaiement: v.limitePaiement, explication: v.explication, prix: p.prix, couleurs: p.couleurs, tailles: p.tailles, quantiteMax: p.quantiteMax, guide: p.guide, photos: p.photos, modele3d: p.modele3d })
  const [prix, setPrix] = useState(p.prix === null ? '' : String(p.prix / 100).replace('.', ','))
  // Une ligne par taille, dans l'ordre affiché aux élèves.
  const [lignes, setLignes] = useState<LigneGuide[]>(p.tailles.map((t) => p.guide.find((x) => x.taille === t) ?? { ...ligneVide, taille: t }))
  const [enregistre, setEnregistre] = useState(false)
  const { erreur, setErreur, occupe, lancer } = useAction()
  const changer = (x: Partial<ReglagesVente>) => { setEnregistre(false); setR((avant) => ({ ...avant, ...x })) }
  const ligne = (i: number, x: Partial<LigneGuide>) => { setEnregistre(false); setLignes(lignes.map((l, j) => (j === i ? { ...l, ...x } : l))) }
  const cm = (s: string) => { const n = Number(s.replace(',', '.')); return s.trim() === '' || !Number.isFinite(n) || n <= 0 || n > 200 ? null : n }

  function enregistrer() {
    const montant = prix.trim() === '' ? null : lireMontant(prix)
    if (prix.trim() !== '' && montant === null) return setErreur("Le prix n'est pas valable. Écris « 35 » ou « 35,50 ».")
    const guide = lignes.map((l) => ({ ...l, taille: l.taille.trim().toUpperCase() })).filter((l) => l.taille)
    void lancer(() => g.regler(v.id, { ...r, prix: montant, finVente: r.limitePaiement, tailles: guide.map((l) => l.taille), guide }), () => setEnregistre(true))
  }
  async function ajouterPhotos(fichiers: FileList | null) {
    setErreur('')
    for (const f of [...(fichiers ?? [])].slice(0, 6)) {
      try {
        const x = await g.ajouterFichier(await reduire(f))
        if (x.ok) setR((avant) => ({ ...avant, photos: [...avant.photos, x.valeur].slice(0, 6) }))
        else setErreur(x.message)
      } catch {
        setErreur(`« ${f.name} » n'est pas une image lisible. Essaie en JPG ou PNG.`)
      }
    }
    setEnregistre(false)
  }
  async function ajouterModele(f: File | undefined) {
    if (!f) return
    const debut = new TextDecoder().decode(await f.slice(0, 4).arrayBuffer())
    if (debut !== 'glTF') return setErreur('Il faut un fichier 3D qui finit par .glb.')
    if (f.size > 15_000_000) return setErreur('Ce modèle est trop lourd : 15 Mo au maximum.')
    void lancer(() => g.ajouterFichier(new Blob([f], { type: 'model/gltf-binary' })), (modele3d) => changer({ modele3d }))
  }

  return (
    <>
      <form className="formulaire" noValidate onSubmit={(e) => { e.preventDefault(); enregistrer() }}>
        <h2>La vente</h2>
        <Champ nom="Nom">{(id) => <input id={id} value={r.nom} maxLength={40} onChange={(e) => changer({ nom: e.target.value })} />}</Champ>
        <Champ nom="Texte de présentation">{(id) => <textarea id={id} rows={3} value={r.texte} maxLength={400} onChange={(e) => changer({ texte: e.target.value })} />}</Champ>
        <Champ nom="Prix en euros" aide={`Vide : le site affiche « ${prixLisible(null)} ». Les commandes déjà faites gardent leur prix.`}>{(id) => <input id={id} inputMode="decimal" value={prix} maxLength={7} onChange={(e) => { setEnregistre(false); setPrix(e.target.value) }} />}</Champ>
        <div className="deux">
          <Champ nom="Ouverture">{(id) => <input id={id} type="date" value={r.debut} onChange={(e) => e.target.value && changer({ debut: e.target.value })} />}</Champ>
          <Champ nom="Date limite">{(id) => <input id={id} type="date" value={r.limitePaiement} onChange={(e) => e.target.value && changer({ limitePaiement: e.target.value, finVente: e.target.value })} />}</Champ>
        </div>
        <p className="lieu">La date limite vaut pour réserver, payer et changer de taille, jusqu'à 23 h 59.{r.limitePaiement !== v.limitePaiement && d.resume.commandes > 0 && ' Les mails déjà partis montrent l’ancienne date : pense à la relance.'}</p>
        <Champ nom="Comment payer sur École Directe" aide="La comptable te donne le chemin exact. Dans le mail, ce texte suit « avant le vendredi 19 février à 23 h 59 : ».">{(id) => <textarea id={id} rows={3} value={r.explication} maxLength={300} onChange={(e) => changer({ explication: e.target.value })} />}</Champ>

        <h2>Le pull</h2>
        <div>
          <h3>Couleurs</h3>
          <ul className="edition">
            {r.couleurs.map((c, i) => (
              <li key={i}>
                <input type="color" aria-label={`Teinte de ${c.nom || 'la couleur'}`} value={c.teinte} onChange={(e) => changer({ couleurs: r.couleurs.map((x, j) => (j === i ? { ...x, teinte: e.target.value } : x)) })} />
                <input aria-label={`Couleur ${i + 1}`} value={c.nom} maxLength={20} placeholder="Nom" onChange={(e) => changer({ couleurs: r.couleurs.map((x, j) => (j === i ? { ...x, nom: e.target.value } : x)) })} />
                <button type="button" className="croix" aria-label={`Retirer ${c.nom}`} onClick={() => changer({ couleurs: r.couleurs.filter((_, j) => j !== i) })}>×</button>
              </li>
            ))}
          </ul>
          {r.couleurs.length < 8 && <button type="button" className="bouton second" onClick={() => changer({ couleurs: [...r.couleurs, { nom: '', teinte: '#9878a8' }] })}>Ajouter une couleur</button>}
        </div>
        <div>
          <h3>Tailles et guide, en cm</h3>
          <ul className="edition guide-edition">
            <li aria-hidden="true"><small>Taille</small><small>Largeur</small><small>Longueur</small><span /></li>
            {lignes.map((l, i) => (
              <li key={i}>
                <input aria-label={`Taille ${i + 1}`} value={l.taille} maxLength={6} onChange={(e) => ligne(i, { taille: e.target.value })} />
                <input aria-label={`Largeur ${l.taille}`} inputMode="decimal" defaultValue={l.largeur ?? ''} onChange={(e) => ligne(i, { largeur: cm(e.target.value) })} />
                <input aria-label={`Longueur ${l.taille}`} inputMode="decimal" defaultValue={l.longueur ?? ''} onChange={(e) => ligne(i, { longueur: cm(e.target.value) })} />
                <button type="button" className="croix" aria-label={`Retirer la taille ${l.taille}`} onClick={() => { setEnregistre(false); setLignes(lignes.filter((_, j) => j !== i)) }}>×</button>
              </li>
            ))}
          </ul>
          {lignes.length < 12 && <button type="button" className="bouton second" onClick={() => setLignes([...lignes, { ...ligneVide }])}>Ajouter une taille</button>}
          <p className="lieu">Les commandes déjà faites gardent leur taille, même si tu la retires ici.</p>
        </div>
        <Nombre nom="Pulls par réservation, au maximum" valeur={r.quantiteMax} min={1} max={20} changer={(quantiteMax) => changer({ quantiteMax })} />

        <div>
          <h3>Photos</h3>
          <p>Six au maximum, <b>sans aucun élève dessus</b>. Sans photo, le site affiche des emplacements « Photo 1, 2, 3 ».</p>
          {r.photos.length > 0 && <ul className="vignettes">{r.photos.map((id, i) => <Vignette key={id} id={id} n={i + 1} retirer={() => changer({ photos: r.photos.filter((x) => x !== id) })} {...(i > 0 ? { avancer: () => changer({ photos: r.photos.map((x, j) => (j === i - 1 ? id : j === i ? r.photos[i - 1]! : x)) }) } : {})} />)}</ul>}
          {r.photos.length < 6 && <Champ nom="Ajouter des photos">{(id) => <input id={id} type="file" accept="image/*" multiple onChange={(e) => { void ajouterPhotos(e.target.files).then(() => { e.target.value = '' }) }} />}</Champ>}
        </div>
        <div>
          <h3>Vue 3D</h3>
          <p>Sans modèle, les élèves ne voient rien de plus et rien ne se télécharge.</p>
          {r.modele3d ? <div className="pile"><Vue3D modele={r.modele3d} /><button type="button" className="bouton second" onClick={() => changer({ modele3d: null })}>Retirer le modèle 3D</button></div> : <Champ nom="Ajouter un modèle .glb">{(id) => <input id={id} type="file" accept=".glb,model/gltf-binary" onChange={(e) => { void ajouterModele(e.target.files?.[0]); e.target.value = '' }} />}</Champ>}
        </div>
        {outilsDemo && <p className="note-demo">Démo : photos et modèle restent sur cet appareil. « Remettre la démo à zéro » les efface.</p>}

        <div className="collant enregistrer">
          <Probleme>{erreur}</Probleme>
          <button type="submit" className="bouton" disabled={occupe || enregistre}>{enregistre ? 'Enregistré' : 'Enregistrer les réglages'}</button>
        </div>
      </form>

      <section>
        <h2>Quand tout est fini</h2>
        <p>Efface les noms, les adresses, les paiements et la liste de la comptable. Il reste les totaux. Possible quand tous les pulls sont remis.</p>
        {aujourdhui > v.limitePaiement && d.commandes.length > 0
          ? <Confirmer nom="Supprimer les données des élèves" question="C'est définitif : impossible de revenir en arrière. Les liens personnels ne marcheront plus." oui="Supprimer pour toujours" faire={() => void lancer(() => g.effacerDonnees(v.id), () => setErreur(''))} />
          : <p className="lieu">{d.bilan && d.commandes.length === 0 ? 'Les données sont déjà effacées.' : 'Le bouton apparaîtra après la date limite.'}</p>}
        <p><Link to={`/bde/ventes/${v.id}/commandes`}>Voir les commandes</Link></p>
      </section>
    </>
  )
}
