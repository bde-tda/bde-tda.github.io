import { signature } from '../domaine/boutique/evenements.ts'
import { prixLisible } from '../domaine/etats.ts'
import type { CommandeSaisie, Produit, Vente } from '../domaine/types.ts'
import { Nombre } from './Champs.tsx'
import { ChampsPour, pourVide } from './Destinataire.tsx'
import { saisieVide } from './FormulaireCommande.tsx'
import { ChoixPull } from './Pull.tsx'

type Restant = Record<string, number | null>
export const lieuPaiement = (p: Produit) => (p.paiement === 'ecole-directe' ? 'À payer sur École Directe' : 'À payer au BDE, en espèces ou par carte')

/** Quand il n'y a qu'un produit, il est déjà choisi. */
export const produitDepart = (v: Vente): Produit | undefined => (v.produits.length === 1 ? v.produits[0] : undefined)
/** Change de produit sans perdre ce qui est déjà écrit. */
export const prendre = (s: CommandeSaisie, p: Produit): CommandeSaisie => {
  const { taille, couleur } = saisieVide(p)
  return { ...s, produitId: p.id, taille, couleur, quantite: 1, pour: p.destinataire ? { ...pourVide(p), ...s.pour, ...(p.anonymeOk ? {} : { signe: true }) } : null }
}

export function ChoixProduit({ v, restant, choisi, choisir }: { v: Vente; restant: Restant; choisi: string | undefined; choisir: (p: Produit) => void }) {
  return (
    <ul className="produits">
      {v.produits.map((p) => {
        const reste = restant[p.id] ?? null
        const ferme = p.prix === null || reste === 0
        return (
          <li key={p.id}>
            <button type="button" aria-pressed={p.id === choisi} disabled={ferme} onClick={() => choisir(p)}>
              <b>{p.nom}</b>
              <span className="prix">{prixLisible(p.prix)}</span>
              <small>{reste === 0 ? 'Complet' : `${lieuPaiement(p)}${reste !== null && reste <= 10 ? `. Plus que ${reste}` : ''}`}</small>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Combien, quelle couleur, quelle taille. */
export function ChampsOptions({ s, changer, p, reste }: { s: CommandeSaisie; changer: (s: CommandeSaisie) => void; p: Produit; reste: number | null }) {
  return (
    <>
      <ChoixPull p={p} couleur={s.couleur} taille={s.taille} changer={(x) => changer({ ...s, ...x })} />
      <Nombre nom="Quantité" valeur={s.quantite} min={1} max={Math.min(p.quantiteMax, reste ?? p.quantiteMax)} changer={(quantite) => changer({ ...s, quantite })} />
      {p.destinataire && s.quantite > 1 && <p className="lieu">Tout ira à la même personne. Pour quelqu'un d'autre, fais une autre réservation.</p>}
    </>
  )
}

export const ChampsDuDestinataire = ({ s, changer, p }: { s: CommandeSaisie; changer: (s: CommandeSaisie) => void; p: Produit }) =>
  p.destinataire && s.pour ? <ChampsPour x={s.pour} p={p} de={s.prenom.trim() && s.nom.trim() && s.classe ? signature({ prenom: s.prenom.trim(), nom: s.nom.trim(), classe: s.classe }) : ''} changer={(pour) => changer({ ...s, pour })} /> : null
