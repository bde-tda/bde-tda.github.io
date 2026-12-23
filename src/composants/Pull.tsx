import { createElement, useEffect, useState } from 'react'
import type { Produit } from '../domaine/types.ts'
import { useLecture } from '../site.tsx'
import { stockage } from '../stockage/index.ts'
import { DessinPull } from './Motifs.tsx'

export function useFichier(id: string | null): string | null {
  const lu = useLecture(`fichier:${id}`, async () => ({ ok: true as const, valeur: id ? await stockage.ventes.adresseFichier(id) : null }))
  return lu.etat === 'pret' ? lu.valeur : null
}

function Photo({ id, n }: { id: string; n: number }) {
  const adresse = useFichier(id)
  return <div className="niche">{adresse ? <img src={adresse} alt={`Le pull, photo ${n}`} /> : <span>Photo {n}</span>}</div>
}

export function Galerie3({ photos, teinte }: { photos: string[]; teinte: string }) {
  if (photos.length === 0) return <figure className="pull-dessin"><DessinPull teinte={teinte} /><figcaption>Dessin provisoire, en attendant les vraies photos.</figcaption></figure>
  return <div className="niches" tabIndex={0} role="group" aria-label="Photos du pull">{photos.map((id, i) => <Photo key={id} id={id} n={i + 1} />)}</div>
}

/** Le programme 3D est lourd : il ne se télécharge que si un modèle existe et que l'élève appuie. */
export function Vue3D({ modele }: { modele: string }) {
  const adresse = useFichier(modele)
  const [etat, setEtat] = useState<'ferme' | 'charge' | 'pret' | 'panne'>('ferme')
  useEffect(() => {
    if (etat !== 'charge') return
    let actif = true
    import('@google/model-viewer').then(() => actif && setEtat('pret'), () => actif && setEtat('panne'))
    return () => { actif = false }
  }, [etat])
  if (!adresse) return null
  if (etat !== 'pret') return (
    <button type="button" className="bouton second" disabled={etat === 'charge'} onClick={() => setEtat('charge')}>
      {etat === 'charge' ? 'Chargement…' : etat === 'panne' ? 'La vue 3D ne marche pas. Réessayer' : 'Voir le pull en 3D'}
    </button>
  )
  return <figure className="vue-3d">{createElement('model-viewer', { src: adresse, alt: 'Le pull en 3D', 'camera-controls': true, 'touch-action': 'pan-y', 'auto-rotate': true })}<figcaption>Fais-le tourner avec le doigt.</figcaption></figure>
}

export function GuideTailles({ p }: { p: Produit }) {
  const lignes = p.guide.filter((l) => p.tailles.includes(l.taille) && (l.largeur || l.longueur))
  if (lignes.length === 0) return null
  return (
    <details className="plus">
      <summary>Guide des tailles</summary>
      <p>Pose à plat un pull qui te va, puis compare. La largeur se mesure d'une aisselle à l'autre.</p>
      <table className="guide">
        <thead><tr><th>Taille</th><th>Largeur</th><th>Longueur</th></tr></thead>
        <tbody>{lignes.map((l) => <tr key={l.taille}><th>{l.taille}</th><td>{l.largeur ? `${l.largeur} cm` : '–'}</td><td>{l.longueur ? `${l.longueur} cm` : '–'}</td></tr>)}</tbody>
      </table>
    </details>
  )
}

export function ChoixPull({ p, couleur, taille, changer }: { p: Produit; couleur: string; taille: string; changer: (x: { couleur?: string; taille?: string }) => void }) {
  return (
    <>
      {p.couleurs.length > 0 && <fieldset className="options">
        <legend>Couleur</legend>
        <div className="couleurs">{p.couleurs.map((c) => <button key={c.nom} type="button" aria-pressed={c.nom === couleur} onClick={() => changer({ couleur: c.nom })}><i style={{ background: c.teinte }} aria-hidden="true" />{c.nom}</button>)}</div>
      </fieldset>}
      {p.tailles.length > 0 && <fieldset className="options">
        <legend>Taille</legend>
        <div className="tailles">{p.tailles.map((t) => <button key={t} type="button" aria-pressed={t === taille} onClick={() => changer({ taille: t })}>{t}</button>)}</div>
      </fieldset>}
    </>
  )
}
