import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Probleme, useAction } from '../composants/Champs.tsx'
import { ChampsDuDestinataire, ChampsOptions, ChoixProduit, prendre, produitDepart } from '../composants/ChampsEvenement.tsx'
import { Titre } from '../composants/Communs.tsx'
import { ChampsEleve } from '../composants/FormulaireCommande.tsx'
import { ArcsDecores } from '../composants/Motifs.tsx'
import { useFichier } from '../composants/Pull.tsx'
import { erreurSaisie, rangerSaisie } from '../domaine/boutique/commandes.ts'
import { compter, optionsDe } from '../domaine/boutique/evenements.ts'
import { jourLong } from '../domaine/dates.ts'
import { prixLisible } from '../domaine/etats.ts'
import type { CommandeSaisie, Vente } from '../domaine/types.ts'
import { useSite } from '../site.tsx'
import type { VentePublique } from '../stockage/contrat.ts'
import { outilsDemo, stockage } from '../stockage/index.ts'
import type { Suite } from './Pulls.tsx'

/** `apercu` : dans les réglages, ce n'est pas le titre de la page. */
export function TeteEvenement({ v, apercu = false }: { v: Pick<Vente, 'couleur' | 'motif' | 'image' | 'nom'>; apercu?: boolean }) {
  const image = useFichier(v.image)
  return (
    <header className={`evenement-tete couleur-${v.couleur}`}>
      {image ? <img src={image} alt="" /> : <div className="evenement-arcs"><ArcsDecores motif={v.motif} /><ArcsDecores motif={v.motif} /><ArcsDecores motif={v.motif} /></div>}
      {apercu ? <p className="titre">{v.nom}</p> : <Titre onglet={v.nom}>{v.nom}</Titre>}
    </header>
  )
}

export function Evenement({ v }: { v: VentePublique }) {
  const { reglages } = useSite()
  const suite = useLocation().state as Suite | null
  const [s, changer] = useState<CommandeSaisie>(() => {
    const vide: CommandeSaisie = { prenom: '', nom: '', classe: '', mail: '', taille: '', couleur: '', quantite: 1, pour: null, ...suite?.eleve }
    const p = produitDepart(v)
    return p ? prendre(vide, p) : vide
  })
  const [piege, setPiege] = useState('')
  const { erreur, setErreur, occupe, lancer } = useAction()
  const aller = useNavigate()
  const p = v.produits.find((x) => x.id === s.produitId)
  const reste = p ? (v.restant[p.id] ?? null) : null
  const propre = p ? rangerSaisie(s, p) : s
  const probleme = p ? erreurSaisie(propre, p, reglages.classes) : 'Choisis ce que tu veux offrir.'

  function envoyer() {
    if (probleme || !p) return setErreur(probleme)
    void lancer(() => stockage.ventes.reserver(v.slug, propre, piege), ({ secret, numero }) => {
      const { prenom, nom, classe, mail } = propre
      const etat: Suite = { eleve: { prenom, nom, classe, mail }, avant: [...(suite?.avant ?? []), { numero, montant: p.prix! * propre.quantite }], nouveau: true }
      void aller(`/commande#${secret}`, { state: etat })
    })
  }
  function exemple() {
    const eleve = suite?.eleve ? {} : outilsDemo!.exempleCommande()
    changer({ ...s, prenom: s.prenom, ...eleve, taille: s.taille, couleur: s.couleur, quantite: s.quantite, pour: p?.destinataire ? { ...outilsDemo!.exemplePour(), signe: s.pour?.signe ?? null } : null })
    setErreur('')
  }

  return (
    <>
      <TeteEvenement v={v} />
      {v.texte && <p className="chapeau">{v.texte}</p>}
      <dl className="fiche">
        <div><dt>Réserver</dt><dd>jusqu'au {jourLong(v.finVente)}</dd></div>
        <div><dt>Payer</dt><dd>jusqu'au {jourLong(v.limitePaiement)}</dd></div>
        {v.livraison && <div><dt>Livraison</dt><dd>{jourLong(v.livraison)}</dd></div>}
      </dl>
      <form className="formulaire" noValidate onSubmit={(e) => { e.preventDefault(); envoyer() }}>
        <h2>Je choisis</h2>
        <ChoixProduit v={v} restant={v.restant} choisi={p?.id} choisir={(x) => { setErreur(''); changer(prendre(s, x)) }} />
        {p && (
          <>
            <ChampsOptions s={s} changer={changer} p={p} reste={reste} />
            {outilsDemo && (
              <div className="note-demo">
                <p>C'est une démo : n'écris ni vrai nom, ni vraie adresse.</p>
                <button type="button" className="bouton second" onClick={exemple}>Remplir avec un exemple</button>
              </div>
            )}
            {p.destinataire && <><h2>Pour qui ?</h2><ChampsDuDestinataire s={s} changer={changer} p={p} /></>}
            <h2>Toi</h2>
            <ChampsEleve s={s} changer={changer} place={p.paiement === 'sur-place'} />
            {/* Champ invisible : seul un robot le remplit. */}
            <input className="hors-ecran" tabIndex={-1} aria-hidden="true" autoComplete="off" name="site-web" value={piege} onChange={(e) => setPiege(e.target.value)} />
            {!probleme && (
              <p className="statut" aria-live="polite">
                <b>{compter(p.nom, propre.quantite)}{optionsDe(propre) && `, ${optionsDe(propre)}`} : {prixLisible(p.prix! * propre.quantite)}</b><br />
                {propre.pour && <>Pour <b>{propre.pour.prenom} {propre.pour.initiale}., {propre.pour.classe}</b>, envoi {propre.pour.signe ? 'signé' : 'anonyme'}<br /></>}
                Le mail part à <b>{propre.mail}</b>
              </p>
            )}
          </>
        )}
        <Probleme>{erreur}</Probleme>
        <button type="submit" className="bouton" disabled={occupe}>Je réserve</button>
        <p className="lieu">Rien ne se paie sur ce site. Seul le BDE voit ces infos. <Link to="/donnees">Ce que le site garde</Link></p>
      </form>
    </>
  )
}
