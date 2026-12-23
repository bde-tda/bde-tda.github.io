import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { mesCodes, retenirCode } from '../brouillon.ts'
import { Champ, Confirmer, Copier, Probleme, useAction } from '../composants/Champs.tsx'
import { Lu, Titre, Vide } from '../composants/Communs.tsx'
import { ChampsJoueurs, ChampsLibres, resumeLibres } from '../composants/FormulaireEquipe.tsx'
import { LigneMatch } from '../composants/LigneMatch.tsx'
import { jourLong } from '../domaine/dates.ts'
import { lireCode, nomJoueur } from '../domaine/tournoi/inscription.ts'
import { useLecture, useSite } from '../site.tsx'
import type { MonEquipe as Donnees } from '../stockage/contrat.ts'
import { outilsDemo, stockage } from '../stockage/index.ts'
import { Fermee } from './Introuvable.tsx'

function Modifier({ x, fini }: { x: Donnees; fini: () => void }) {
  const [d, changer] = useState(x.dossier)
  const { erreur, occupe, lancer } = useAction()
  return (
    <form className="formulaire" noValidate onSubmit={(e) => { e.preventDefault(); void lancer(() => stockage.tournois.modifierDossier(x.code, d), fini) }}>
      <ChampsJoueurs d={d} changer={changer} t={x.tournoi} />
      <h2>Vos pauses libres</h2>
      <ChampsLibres d={d} changer={changer} t={x.tournoi} />
      <Probleme>{erreur}</Probleme>
      <div className="actions">
        <button type="button" className="bouton second" onClick={fini}>Annuler</button>
        <button type="submit" className="bouton" disabled={occupe}>Enregistrer</button>
      </div>
      <p className="lieu">Un nouveau nom ou un nouveau joueur s'affiche après validation du BDE. Les pauses changent tout de suite.</p>
    </form>
  )
}

function Dossier({ code, nouveau, quitter }: { code: string; nouveau: boolean; quitter: () => void }) {
  const lecture = useLecture(`dossier:${code}`, () => stockage.tournois.ouvrirDossier(code))
  const [modifie, setModifie] = useState(false)
  const { erreur, lancer } = useAction()
  return (
    <Lu de={lecture} refus={<Vide titre="Ce code n'ouvre aucune équipe."><p>Vérifie-le. Code perdu&nbsp;? Le BDE t'en donne un autre.</p><button type="button" className="bouton second" onClick={quitter}>Réessayer</button></Vide>}>
      {(x) => {
        const { tournoi: t, dossier: d } = x
        if (modifie && x.modifiable) return <Modifier x={x} fini={() => setModifie(false)} />
        return (
          <>
            <h2>{d.nom}</h2>
            <p className="lieu"><Link to={`/tournois/${t.slug}`}>{t.nom}</Link></p>
            <p className="statut">
              {x.etat === 'attente' && <><b>{nouveau ? "C'est envoyé." : 'En attente.'}</b> Le BDE doit valider ton équipe. Ta place est gardée.</>}
              {x.etat === 'validee' && (x.aRevalider ? <><b>Changement envoyé.</b> Le BDE doit le valider. En attendant, le site affiche l'ancienne version.</> : <><b>Équipe validée.</b> Vous êtes inscrits.</>)}
              {x.etat === 'refusee' && <><b>Équipe refusée.</b> {x.motif || 'Passe voir le BDE pour savoir pourquoi.'}{x.modifiable && ' Tu peux corriger et renvoyer.'}</>}
            </p>
            <div className="code">
              <p>Le code de ton équipe</p>
              <b>{x.code}</b>
              <p>Il sert à modifier l'équipe{x.modifiable && <> jusqu'au {jourLong(t.cloture)}</>}. Fais une capture d'écran.</p>
              <Copier texte={x.code} nom="Copier le code" />
            </div>
            {nouveau && outilsDemo && <p className="note-demo">Démo&nbsp;: pour valider cette équipe, ouvre l'<Link to={`/bde/tournois/${t.id}/equipes`}>espace BDE</Link> sur ce même téléphone. Un autre téléphone ne la verra pas.</p>}
            {x.matchs.length > 0 && <section><h2>Vos matchs</h2><ul className="liste-matchs">{x.matchs.map((m) => <LigneMatch key={m.id} match={m} avecTournoi={false} avecDate />)}</ul></section>}
            <section>
              <h2>L'équipe</h2>
              <ul className="joueurs">{d.joueurs.map((j, i) => <li key={i}><b>{nomJoueur(j)}</b><span>{j.classe}{i === 0 && ', capitaine'}{j.cache && ', nom caché'}</span></li>)}</ul>
              <p className="lieu">Libres&nbsp;: {resumeLibres(d.libres, t)}</p>
            </section>
            <Probleme>{erreur}</Probleme>
            {x.modifiable ? (
              <div className="pile">
                <button type="button" className="bouton" onClick={() => setModifie(true)}>Modifier l'équipe</button>
                <Confirmer nom="Retirer l'équipe" question={`${d.nom} ne sera plus inscrite et sa place sera libre pour une autre équipe.`} oui="Retirer l'équipe" faire={() => void lancer(() => stockage.tournois.retirerDossier(x.code), quitter)} />
              </div>
            ) : <p className="lieu">Les inscriptions sont closes. Un changement&nbsp;? Passe voir le BDE.</p>}
            <button type="button" className="lien-seul" onClick={quitter}>Ouvrir une autre équipe</button>
          </>
        )
      }}
    </Lu>
  )
}

export function MonEquipe() {
  const { reglages } = useSite()
  const recu = useLocation().state as { code?: string; nouveau?: boolean } | null
  const [code, setCode] = useState(recu?.code ?? '')
  const [tape, setTape] = useState('')
  if (!reglages.parties.tournois) return <Fermee />
  const connus = mesCodes()
  const ouvrir = (c: string) => {
    setCode(c)
    void stockage.tournois.ouvrirDossier(c).then((r) => r.ok && retenirCode(c))
  }
  return (
    <>
      <Titre onglet="Mon équipe">Mon <em>équipe</em></Titre>
      {code ? <Dossier key={code} code={code} nouveau={recu?.nouveau === true && recu.code === code} quitter={() => { setCode(''); setTape('') }} /> : (
        <form className="formulaire" noValidate onSubmit={(e) => { e.preventDefault(); if (tape.trim()) ouvrir(lireCode(tape)) }}>
          <Champ nom="Le code de ton équipe" aide="8 lettres et chiffres, donnés à la fin de l'inscription.">
            {(id) => <input id={id} className="grand-code" value={tape} maxLength={11} autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} placeholder="K7PM-3XRT" onChange={(e) => setTape(e.target.value.toUpperCase())} />}
          </Champ>
          <button type="submit" className="bouton">Ouvrir mon équipe</button>
          {connus.length > 0 && <><h2>Déjà ouvertes ici</h2><div className="pile">{connus.map((c) => <button key={c} type="button" className="bouton second" onClick={() => ouvrir(c)}>{c}</button>)}</div></>}
          {outilsDemo && <p className="note-demo">Démo&nbsp;: essaie le code <button type="button" className="lien" onClick={() => ouvrir('DEMO-DUNK')}>DEMO-DUNK</button>, une équipe qui attend la validation.</p>}
        </form>
      )}
    </>
  )
}
