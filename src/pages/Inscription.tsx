import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { retenirCode, useBrouillon } from '../brouillon.ts'
import { Case, Probleme, useAction } from '../composants/Champs.tsx'
import { Lu, Titre, Vide } from '../composants/Communs.tsx'
import { ChampsJoueurs, ChampsLibres, dossierVide, resumeLibres } from '../composants/FormulaireEquipe.tsx'
import { etatTournoi } from '../domaine/etats.ts'
import { erreurJoueurs, erreurLibres, erreurNom, nettoyer, nomJoueur } from '../domaine/tournoi/inscription.ts'
import { useLecture, useSite } from '../site.tsx'
import type { TournoiComplet } from '../stockage/contrat.ts'
import { outilsDemo, stockage } from '../stockage/index.ts'
import { Fermee, Introuvable } from './Introuvable.tsx'

const ETAPES = ['Ton équipe', 'Vos pauses libres', 'Vérifie']

function Formulaire({ c: { tournoi: t, equipes } }: { c: TournoiComplet }) {
  const [d, changer, vider] = useBrouillon(`inscription:${t.id}`, dossierVide(t))
  const [etape, setEtape] = useState(0)
  const [accord, setAccord] = useState(false)
  const [piege, setPiege] = useState('')
  const { erreur, setErreur, occupe, lancer } = useAction()
  const aller = useNavigate()
  const haut = useRef<HTMLParagraphElement>(null)
  const premier = useRef(true)
  useEffect(() => {
    if (premier.current) premier.current = false
    else {
      window.scrollTo(0, 0)
      haut.current?.focus()
    }
  }, [etape])
  const propre = nettoyer(d)

  function continuer() {
    const probleme = etape === 0 ? erreurNom(propre.nom, equipes.map((e) => e.nom)) || erreurJoueurs(propre, t) : erreurLibres(d.libres, t)
    setErreur(probleme)
    if (probleme) return
    if (etape === 0) changer({ ...propre })
    setEtape(etape + 1)
  }
  function envoyer() {
    if (!accord) return setErreur('Demande leur accord à tes coéquipiers, puis coche la case.')
    void lancer(() => stockage.tournois.inscrire(t.slug, propre, piege), (code) => {
      retenirCode(code)
      vider()
      void aller('/mon-equipe', { state: { code, nouveau: true }, replace: true })
    })
  }

  return (
    <form className="formulaire" noValidate onSubmit={(e) => { e.preventDefault(); if (etape < 2) continuer(); else envoyer() }}>
      <p className="etapes" ref={haut} tabIndex={-1}><b>{etape + 1} sur 3</b> {ETAPES[etape]}</p>
      {etape === 0 && (
        <>
          {outilsDemo && (
            <div className="note-demo">
              <p>C'est une démo&nbsp;: n'écris pas de vrais noms.</p>
              <button type="button" className="bouton second" onClick={() => changer(outilsDemo!.exempleDossier(t))}>Remplir avec un exemple</button>
            </div>
          )}
          <ChampsJoueurs d={d} changer={changer} t={t} />
        </>
      )}
      {etape === 1 && (
        <>
          <p>Choisis les pauses où <b>toute l'équipe</b> est libre. Le calendrier se fera avec.</p>
          <ChampsLibres d={d} changer={changer} t={t} />
        </>
      )}
      {etape === 2 && (
        <>
          <h2>{propre.nom}</h2>
          <ul className="joueurs">{propre.joueurs.map((j, i) => <li key={i}><b>{nomJoueur(j)}</b><span>{j.classe}{i === 0 && ', capitaine'}{j.cache && ', nom caché'}</span></li>)}</ul>
          <p><b>Vous êtes libres</b><br />{resumeLibres(d.libres, t)}</p>
          <Case coche={accord} changer={setAccord}>Mes coéquipiers sont d'accord pour que leur prénom, la première lettre de leur nom et leur classe s'affichent sur le site.</Case>
          <p className="lieu">Rien ne s'affiche avant la validation du BDE. <Link to="/donnees">Ce que le site garde</Link></p>
        </>
      )}
      {/* Champ invisible : seul un robot le remplit. */}
      <input className="hors-ecran" tabIndex={-1} aria-hidden="true" autoComplete="off" name="site-web" value={piege} onChange={(e) => setPiege(e.target.value)} />
      <Probleme>{erreur}</Probleme>
      <div className="actions">
        {etape > 0 && <button type="button" className="bouton second" onClick={() => { setErreur(''); setEtape(etape - 1) }}>Retour</button>}
        <button type="submit" className="bouton" disabled={occupe}>{etape < 2 ? 'Continuer' : "Envoyer l'inscription"}</button>
      </div>
      <p className="lieu">Ce que tu écris reste sur ce téléphone tant que tu n'as pas envoyé. Tu peux quitter et revenir.</p>
    </form>
  )
}

export function Inscription() {
  const { slug = '' } = useParams()
  const { reglages, aujourdhui } = useSite()
  const lecture = useLecture(`tournoi:${slug}`, () => stockage.tournois.lire(slug))
  if (!reglages.parties.tournois) return <Fermee />
  return (
    <Lu de={lecture} refus={<Introuvable />}>
      {(c) => {
        const etat = etatTournoi(c.tournoi, c.tournoi.placesPrises, aujourdhui)
        const ouvert = etat === 'inscriptions' && c.tournoi.calendrier === 'aucun'
        return (
          <>
            <p className="retour"><Link to={`/tournois/${slug}`}>{c.tournoi.nom}</Link></p>
            <Titre onglet={`Inscription, ${c.tournoi.nom}`}>Inscrire <em>mon équipe</em></Titre>
            {ouvert ? <Formulaire c={c} /> : (
              <Vide titre={etat === 'complet' ? `Les ${c.tournoi.placesMax} places sont prises.` : 'Les inscriptions sont closes.'}>
                <p>{etat === 'complet' ? "Une place peut se libérer. Ce que tu as écrit est gardé sur ton téléphone. Passe voir le BDE." : 'Passe voir le BDE si tu as une question.'}</p>
                <Link className="bouton second" to={`/tournois/${slug}`}>Voir le tournoi</Link>
              </Vide>
            )}
          </>
        )
      }}
    </Lu>
  )
}
