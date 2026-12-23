import { useState } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router'
import { useBrouillon } from '../../brouillon.ts'
import { Champ, Confirmer, Probleme, useAction } from '../../composants/Champs.tsx'
import { NOMS_ETATS } from '../../composants/CarteTournoi.tsx'
import { Lu, Titre } from '../../composants/Communs.tsx'
import { ChampsJoueurs, ChampsLibres, dossierVide, resumeLibres } from '../../composants/FormulaireEquipe.tsx'
import { parJour, TitreJour } from '../../composants/LigneMatch.tsx'
import { jourLong } from '../../domaine/dates.ts'
import { etatTournoi } from '../../domaine/etats.ts'
import type { Changement } from '../../domaine/tournoi/calendrier.ts'
import { nomJoueur, simplifier } from '../../domaine/tournoi/inscription.ts'
import type { Dossier, Inscription } from '../../domaine/types.ts'
import { useLecture, useSite } from '../../site.tsx'
import type { TournoiBde as Donnees } from '../../stockage/contrat.ts'
import { outilsDemo, stockage } from '../../stockage/index.ts'
import { Introuvable } from '../Introuvable.tsx'
import { ApercuCalendrier } from './ApercuCalendrier.tsx'
import { Alertes, MatchBde } from './Aujourdhui.tsx'
import { ChampsDurees, ChampsJeu, ChampsJours, ChampsPauses, ChampsPoints, lesReglages, reglagesNeufs, Verdict } from './Reglement.tsx'

const g = stockage.bde.tournois

/* ---------- Équipes ---------- */

function EditerEquipe({ c, depart, envoyer, fini, bouton }: { c: Donnees; depart: Dossier; envoyer: (d: Dossier) => ReturnType<typeof g.modifierEquipe> | ReturnType<typeof g.ajouterEquipe>; fini: () => void; bouton: string }) {
  const [d, changer] = useState(depart)
  const { erreur, occupe, lancer } = useAction()
  return (
    <form className="formulaire" noValidate onSubmit={(e) => { e.preventDefault(); void lancer<string | null>(() => envoyer(d), fini) }}>
      {outilsDemo && !depart.nom && <div className="note-demo"><p>C'est une démo&nbsp;: n'écris pas de vrais noms.</p><button type="button" className="bouton second" onClick={() => changer(outilsDemo!.exempleDossier(c.tournoi))}>Remplir avec un exemple</button></div>}
      <ChampsJoueurs d={d} changer={changer} t={c.tournoi} />
      <h3>Pauses libres</h3>
      <ChampsLibres d={d} changer={changer} t={c.tournoi} />
      <Probleme>{erreur}</Probleme>
      <div className="actions"><button type="button" className="bouton second" onClick={fini}>Annuler</button><button type="submit" className="bouton" disabled={occupe}>{bouton}</button></div>
    </form>
  )
}

function FicheEquipe({ c, i, doubles }: { c: Donnees; i: Inscription; doubles: string[] }) {
  const { tournoi: t } = c
  const { erreur, occupe, lancer } = useAction()
  const [modifie, setModifie] = useState(false)
  const [refuse, setRefuse] = useState(false)
  const [motif, setMotif] = useState('')
  const publique = c.equipes.find((e) => e.id === i.equipeId)
  const aVoir = i.etat === 'attente' || i.aRevalider
  if (modifie) return <li><EditerEquipe c={c} depart={i.dossier} envoyer={(d) => g.modifierEquipe(i.id, d)} fini={() => setModifie(false)} bouton="Enregistrer" /></li>
  return (
    <li>
      <details open={aVoir}>
        <summary><b>{i.dossier.nom}</b><small>{publique?.abandon ? 'Abandon' : i.etat === 'attente' ? 'À valider' : i.etat === 'refusee' ? 'Refusée' : i.aRevalider ? 'Changement à valider' : 'Validée'}{publique?.poule && `, poule ${publique.poule}`}</small></summary>
        {i.dossier.joueurs.length > 0 ? <ul className="joueurs">{i.dossier.joueurs.map((j, n) => <li key={n}><b>{nomJoueur(j)}</b><span>{j.classe}{n === 0 && ', capitaine'}{j.cache && ', nom caché aux élèves'}</span></li>)}</ul> : <p>Les noms ont été effacés.</p>}
        <p>Libres&nbsp;: {resumeLibres(i.dossier.libres, t)}</p>
        {doubles.map((d) => <p key={d} className="alerte">{d}</p>)}
        {i.motif && <p>Raison du refus&nbsp;: {i.motif}</p>}
        {i.code && <p>Code du capitaine&nbsp;: <b className="petit-code">{i.code}</b></p>}
        <Probleme>{erreur}</Probleme>
        {refuse ? (
          <div className="pile">
            <Champ nom="Pourquoi&nbsp;?" aide="Le capitaine lira cette phrase.">{(id) => <input id={id} value={motif} maxLength={140} placeholder="Change le nom de l'équipe." onChange={(e) => setMotif(e.target.value)} />}</Champ>
            <button type="button" className="bouton" disabled={occupe} onClick={() => void lancer(() => g.deciderEquipe(i.id, 'refusee', motif), () => setRefuse(false))}>Refuser l'équipe</button>
            <button type="button" className="bouton second" onClick={() => setRefuse(false)}>Annuler</button>
          </div>
        ) : (
          <div className="pile">
            {(aVoir || i.etat === 'refusee') && <button type="button" className="bouton" disabled={occupe} onClick={() => void lancer(() => g.deciderEquipe(i.id, 'validee'))}>{i.aRevalider ? 'Valider le changement' : "Valider l'équipe"}</button>}
            {!t.nomsEffaces && <button type="button" className="bouton second" onClick={() => setModifie(true)}>Modifier</button>}
            {t.calendrier === 'aucun' && i.etat !== 'refusee' && <button type="button" className="bouton second" onClick={() => setRefuse(true)}>Refuser</button>}
            {i.code && <Confirmer nom="Donner un nouveau code" question="L'ancien code ne marchera plus." oui="Créer un nouveau code" faire={() => void lancer(() => g.nouveauCode(i.id))} />}
            {t.calendrier !== 'aucun' && !t.termine && publique && !publique.abandon && <Confirmer nom="Déclarer un abandon" question="Ses matchs de poule restants sont annulés. En phase finale, l'adversaire passe sans jouer." oui="Confirmer l'abandon" faire={() => void lancer(() => g.abandonner(publique.id))} />}
          </div>
        )}
      </details>
    </li>
  )
}

function Equipes({ c }: { c: Donnees }) {
  const { tournoi: t, inscriptions } = c
  const [ajoute, setAjoute] = useState(false)
  const rang = (i: Inscription) => (i.etat === 'attente' || i.aRevalider ? 0 : i.etat === 'validee' ? 1 : 2)
  const actives = inscriptions.filter((i) => i.etat !== 'refusee')
  /** Un même élève dans deux équipes. */
  const doubles = (i: Inscription) => i.dossier.joueurs.flatMap((j) => {
    const cle = simplifier(`${j.prenom} ${j.initiale} ${j.classe}`)
    return actives.filter((x) => x.id !== i.id && x.dossier.joueurs.some((y) => simplifier(`${y.prenom} ${y.initiale} ${y.classe}`) === cle)).map((x) => `${nomJoueur(j)} est aussi dans ${x.dossier.nom}.`)
  })
  return (
    <>
      <p>{actives.length} équipe{actives.length > 1 ? 's' : ''} sur {t.placesMax}{t.enAttente > 0 && `, dont ${t.enAttente} à valider`}.</p>
      {inscriptions.length > 0 && <ul className="lignes">{inscriptions.toSorted((x, y) => rang(x) - rang(y)).map((i) => <FicheEquipe key={i.id} c={c} i={i} doubles={i.etat === 'refusee' ? [] : doubles(i)} />)}</ul>}
      {t.calendrier === 'aucun' && actives.length < t.placesMax && (ajoute
        ? <section><h2>Ajouter une équipe</h2><EditerEquipe c={c} depart={dossierVide(t)} envoyer={(d) => g.ajouterEquipe(t.id, d)} fini={() => setAjoute(false)} bouton="Ajouter l'équipe" /></section>
        : <button type="button" className="bouton second" onClick={() => setAjoute(true)}>Ajouter une équipe à la main</button>)}
    </>
  )
}

/* ---------- Calendrier ---------- */

function Calendrier({ c }: { c: Donnees }) {
  const { tournoi: t, matchs, equipes } = c
  const { erreur, occupe, lancer } = useAction()
  const [replace, setReplace] = useState(false)
  if (replace) return <ApercuCalendrier t={t} changement={{}} fermer={() => setReplace(false)} />
  const generer = () => void lancer(() => g.genererCalendrier(t.id))
  if (t.calendrier === 'aucun') return (
    <>
      <p>{equipes.length} équipe{equipes.length > 1 ? 's' : ''} validée{equipes.length > 1 ? 's' : ''}. Le site tire au sort {t.format === 'poules' ? 'les poules' : "l'arbre"} et place chaque match selon les pauses libres.</p>
      <Verdict r={lesReglages(t)} equipes={Math.max(3, equipes.length)} />
      <Probleme>{erreur}</Probleme>
      <Confirmer nom="Tout générer" question="Les inscriptions seront closes. Les élèves ne verront rien avant que tu publies." oui="Clore et générer" faire={generer} />
    </>
  )
  return (
    <>
      <Probleme>{erreur}</Probleme>
      {t.calendrier === 'brouillon' && (
        <div className="verdict juste">
          <p><b>Brouillon.</b> Les élèves ne voient pas encore ce calendrier. Regarde-le, déplace un match si besoin, puis publie.</p>
          <div className="pile">
            <button type="button" className="bouton" disabled={occupe} onClick={() => void lancer(() => g.publierCalendrier(t.id))}>Publier le calendrier</button>
            <Confirmer nom="Refaire le tirage" question="Les poules et les dates seront retirées au sort." oui="Refaire le tirage" faire={generer} />
          </div>
        </div>
      )}
      {c.annulable && <Confirmer nom="Annuler le dernier changement" question="Les horaires d'avant reviennent." oui="Revenir aux horaires d'avant" faire={() => void lancer(() => g.annulerChangement(t.id))} />}
      <Alertes liste={c.alertes} />
      {parJour(matchs).map(([jour, liste]) => (
        <section key={jour}>
          <TitreJour jour={jour} niveau={2} />
          <ul className="liste-matchs">{liste.map((m) => <MatchBde key={m.id} m={m} avecTournoi={false} />)}</ul>
        </section>
      ))}
      {!t.termine && <button type="button" className="bouton second" onClick={() => setReplace(true)}>Replacer les matchs sans date ou impossibles</button>}
    </>
  )
}

/* ---------- Réglages ---------- */

function Reglages({ c }: { c: Donnees }) {
  const { tournoi: t } = c
  const { aujourdhui } = useSite()
  const [r, changer] = useState(() => lesReglages(t))
  const [apercu, setApercu] = useState<Changement | null>(null)
  const [fait, setFait] = useState('')
  const { erreur, occupe, lancer } = useAction()
  const aller = useNavigate()
  const fige = t.calendrier !== 'aucun'
  const actuels = lesReglages(t)
  if (apercu) return <ApercuCalendrier t={t} changement={apercu} fermer={() => { setApercu(null); void aller(`/bde/tournois/${t.id}/calendrier`) }} />
  const enregistrer = () => {
    setFait('')
    void lancer(() => g.modifier(t.id, fige ? { ...r, jours: t.jours, pauses: t.pauses, durees: t.durees } : r), () => setFait('Réglages enregistrés.'))
  }
  const equipes = Math.max(3, fige ? c.equipes.length : r.placesMax)
  const change = JSON.stringify([r.jours, r.pauses, r.durees]) !== JSON.stringify([actuels.jours, actuels.pauses, actuels.durees])
  const horaires = <><h3>Durées</h3><ChampsDurees r={r} changer={changer} /><h3>Jours</h3><ChampsJours r={r} changer={changer} aujourdhui={aujourdhui} /><h3>Pauses</h3><ChampsPauses r={r} changer={changer} /></>
  return (
    <div className="formulaire">
      {fige && !t.termine && (
        <section>
          <h2>Horaires et durées</h2>
          <p>Les matchs déjà joués ne bougent jamais. Tu verras ce qui change avant de confirmer.</p>
          {horaires}
          <Verdict r={r} equipes={equipes} />
          <div className="collant"><Verdict r={r} equipes={equipes} court /></div>
          <button type="button" className="bouton" disabled={!change} onClick={() => { setApercu({ jours: r.jours, pauses: r.pauses, durees: r.durees }); window.scrollTo(0, 0) }}>Voir ce qui change</button>
        </section>
      )}
      <section>
        <h2>{fige ? 'Nom et points' : 'Le tournoi'}</h2>
        <ChampsJeu r={r} changer={changer} fige={fige} />
        {!fige && horaires}
        <h3>Points</h3>
        <ChampsPoints r={r} changer={changer} />
        {!fige && <><Verdict r={r} equipes={equipes} /><div className="collant"><Verdict r={r} equipes={equipes} court /></div></>}
        <Probleme>{erreur}</Probleme>
        <button type="button" className={fige ? 'bouton second' : 'bouton'} disabled={occupe} onClick={enregistrer}>Enregistrer</button>
        <p role="status" className="petit-message">{fait}</p>
      </section>
      <section>
        <h2>Données</h2>
        <div className="pile">
          {t.termine && !t.nomsEffaces && <Confirmer nom="Effacer les noms des élèves" question="Les prénoms, les classes, les buteurs et les codes sont effacés pour toujours. Les équipes et les scores restent." oui="Effacer les noms" faire={() => void lancer(() => g.effacerNoms(t.id))} />}
          {t.nomsEffaces && <p>Les noms des élèves de ce tournoi sont effacés.</p>}
          {!t.termine && t.placesPrises > 0 && <p>Quand le tournoi sera terminé, tu pourras effacer ici les noms des élèves.</p>}
          {t.placesPrises === 0 && <Confirmer nom="Supprimer ce tournoi" question={`«\u00a0${t.nom}\u00a0» disparaît pour toujours.`} oui="Supprimer" faire={() => void lancer(() => g.supprimer(t.id), () => void aller('/bde/tournois'))} />}
        </div>
      </section>
    </div>
  )
}

/* ---------- Pages ---------- */

const ONGLETS = { equipes: 'Équipes', calendrier: 'Calendrier', reglages: 'Réglages' }

export function TournoiBde() {
  const { id = '', onglet } = useParams()
  const { aujourdhui } = useSite()
  const lecture = useLecture(`tournoi-bde:${id}`, () => g.lire(id))
  const { erreur, lancer } = useAction()
  if (onglet && !(onglet in ONGLETS)) return <Introuvable />
  return (
    <Lu de={lecture} refus={<Introuvable />}>
      {(c) => {
        const { tournoi: t } = c
        const actuel = (onglet ?? (t.calendrier === 'aucun' ? 'equipes' : 'calendrier')) as keyof typeof ONGLETS
        return (
          <>
            <p className="retour"><Link to="/bde/tournois">Tournois</Link></p>
            <Titre onglet={`${ONGLETS[actuel]}, ${t.nom}`}>{t.nom}</Titre>
            {t.publie ? <p className="lieu">{NOMS_ETATS[etatTournoi(t, t.placesPrises, aujourdhui)]}. <Link to={`/tournois/${t.slug}`}>Voir comme un élève</Link></p> : (
              <div className="verdict juste">
                <p><b>Invisible pour les élèves.</b> Vérifie les réglages, puis ouvre les inscriptions jusqu'au {jourLong(t.cloture)}.</p>
                <button type="button" className="bouton" onClick={() => void lancer(() => g.publier(t.id))}>Ouvrir les inscriptions</button>
              </div>
            )}
            <Probleme>{erreur}</Probleme>
            <nav className="onglets" aria-label="Parties du tournoi">
              {(Object.keys(ONGLETS) as (keyof typeof ONGLETS)[]).map((o) => <NavLink key={o} to={`/bde/tournois/${id}/${o}`} replace preventScrollReset className={() => (o === actuel ? 'active' : '')} aria-current={o === actuel ? 'page' : undefined}>{ONGLETS[o]}</NavLink>)}
            </nav>
            {actuel === 'equipes' && <Equipes c={c} />}
            {actuel === 'calendrier' && <Calendrier c={c} />}
            {actuel === 'reglages' && <Reglages c={c} />}
          </>
        )
      }}
    </Lu>
  )
}

export function NouveauTournoi() {
  const { aujourdhui } = useSite()
  const [r, changer, vider] = useBrouillon('nouveau-tournoi', reglagesNeufs(aujourdhui))
  const { erreur, occupe, lancer } = useAction()
  const aller = useNavigate()
  const p = { r, changer }
  return (
    <>
      <p className="retour"><Link to="/bde/tournois">Tournois</Link></p>
      <Titre onglet="Nouveau tournoi">Nouveau tournoi</Titre>
      <form className="formulaire" noValidate onSubmit={(e) => { e.preventDefault(); void lancer(() => g.creer(r), (id) => { vider(); void aller(`/bde/tournois/${id}/reglages`) }) }}>
        <p>Tout est déjà rempli. Change seulement ce qu'il faut.</p>
        <ChampsJeu {...p} fige={false} />
        <h2>Durées</h2><ChampsDurees {...p} />
        <h2>Jours</h2><ChampsJours {...p} aujourdhui={aujourdhui} />
        <h2>Pauses</h2><ChampsPauses {...p} />
        <h2>Points</h2><ChampsPoints {...p} />
        <Verdict r={r} equipes={r.placesMax} />
        <div className="collant"><Verdict r={r} equipes={r.placesMax} court /></div>
        <Probleme>{erreur}</Probleme>
        <button type="submit" className="bouton" disabled={occupe}>Créer le tournoi</button>
        <p className="lieu">Les élèves ne le voient pas encore&nbsp;: tu ouvriras les inscriptions juste après.</p>
      </form>
    </>
  )
}
