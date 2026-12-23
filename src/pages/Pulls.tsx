import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Probleme, useAction } from '../composants/Champs.tsx'
import { Titre } from '../composants/Communs.tsx'
import { ChampsEleve, ChampsProduit, saisieVide } from '../composants/FormulaireCommande.tsx'
import { Galerie3, Vue3D } from '../composants/Pull.tsx'
import { erreurSaisie, rangerSaisie, reservationsOuvertes } from '../domaine/boutique/commandes.ts'
import { jourLong } from '../domaine/dates.ts'
import { prixLisible } from '../domaine/etats.ts'
import type { CommandeSaisie, Vente } from '../domaine/types.ts'
import { useSite } from '../site.tsx'
import { outilsDemo, stockage } from '../stockage/index.ts'

/** Ce qu'on garde d'une réservation à la suivante, tant que la page reste ouverte. Rien n'est écrit sur l'appareil. */
export interface Suite {
  eleve?: Pick<CommandeSaisie, 'prenom' | 'nom' | 'classe' | 'mail'>
  avant?: { numero: string; montant: number }[]
  nouveau?: boolean
}

export function Pulls({ v }: { v: Vente }) {
  const p = v.produits[0]!
  const { reglages, aujourdhui } = useSite()
  const suite = useLocation().state as Suite | null
  const [s, changer] = useState<CommandeSaisie>(() => ({ ...saisieVide(p), ...suite?.eleve }))
  const [piege, setPiege] = useState('')
  const { erreur, setErreur, occupe, lancer } = useAction()
  const aller = useNavigate()
  const ouvert = reservationsOuvertes(v, p, aujourdhui)
  const propre = rangerSaisie(s)
  const pret = erreurSaisie(propre, p, reglages.classes) === ''

  function envoyer() {
    const probleme = erreurSaisie(propre, p, reglages.classes)
    if (probleme) return setErreur(probleme)
    void lancer(() => stockage.ventes.reserver(v.slug, propre, piege), ({ secret, numero }) => {
      const { prenom, nom, classe, mail } = propre
      const etat: Suite = { eleve: { prenom, nom, classe, mail }, avant: [...(suite?.avant ?? []), { numero, montant: p.prix! * propre.quantite }], nouveau: true }
      void aller(`/commande#${secret}`, { state: etat })
    })
  }

  return (
    <>
      <div className="pull-page">
        <div className="pull-photos">
          <Galerie3 photos={p.photos} teinte={(p.couleurs.find((c) => c.nom === s.couleur) ?? p.couleurs[0])?.teinte ?? '#6b2fb3'} />
          {p.modele3d && <Vue3D modele={p.modele3d} />}
        </div>
        <div>
          <Titre onglet={v.nom}>{v.nom}</Titre>
          <p className="prix-pull"><b>{prixLisible(p.prix)}</b>{ouvert && <span>Réserve jusqu'au {jourLong(v.finVente)} à 23&nbsp;h&nbsp;59</span>}</p>
          {v.texte && <p className="chapeau">{v.texte}</p>}
          {!ouvert && <p className="alerte">{p.prix === null ? 'Les réservations ouvriront quand le prix sera connu.' : 'Les réservations sont fermées. Tu as déjà réservé\u00a0? Ton lien personnel marche encore.'}</p>}
          {ouvert && (
            <form className="formulaire" noValidate onSubmit={(e) => { e.preventDefault(); envoyer() }}>
              <h2>Je réserve</h2>
              <ChampsProduit s={s} changer={changer} p={p} />
              <h2>Pour qui&nbsp;?</h2>
              {outilsDemo && !suite?.eleve && (
                <div className="note-demo">
                  <p>C'est une démo&nbsp;: n'écris ni vrai nom, ni vraie adresse.</p>
                  <button type="button" className="bouton second" onClick={() => changer({ ...s, ...outilsDemo!.exempleCommande() })}>Remplir avec un exemple</button>
                </div>
              )}
              <ChampsEleve s={s} changer={changer} />
              {/* Champ invisible : seul un robot le remplit. */}
              <input className="hors-ecran" tabIndex={-1} aria-hidden="true" autoComplete="off" name="site-web" value={piege} onChange={(e) => setPiege(e.target.value)} />
              {pret && (
                <p className="statut" aria-live="polite">
                  <b>{propre.quantite} pull{propre.quantite > 1 && 's'}, {propre.couleur.toLowerCase()}, taille {propre.taille} : {prixLisible(p.prix! * propre.quantite)}</b><br />
                  Le mail part à <b>{propre.mail}</b>
                </p>
              )}
              <Probleme>{erreur}</Probleme>
              <button type="submit" className="bouton" disabled={occupe}>Je réserve</button>
              <p className="lieu">Rien ne se paie sur ce site. Seul le BDE voit ces infos. <Link to="/donnees">Ce que le site garde</Link></p>
            </form>
          )}
        </div>
      </div>
    </>
  )
}
