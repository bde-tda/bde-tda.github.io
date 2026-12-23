import { Link } from 'react-router'
import { NOMS_ETATS } from '../../composants/CarteTournoi.tsx'
import { Chantier, Lu, Titre } from '../../composants/Communs.tsx'
import { etatTournoi, prixLisible } from '../../domaine/etats.ts'
import { useLecture, useSite } from '../../site.tsx'
import { stockage } from '../../stockage/index.ts'
import { InterrupteursVentes } from './Interrupteurs.tsx'

export function TournoisBde() {
  const { reglages, aujourdhui } = useSite()
  const tournois = useLecture('tournois-bde', () => stockage.bde.tournois.lister())
  return (
    <>
      <Titre onglet="Tournois, espace BDE">Tournois</Titre>
      {reglages.parties.tournois ? (
        <Lu de={tournois}>
          {(liste) => (
            <ul className="lignes">
              {liste.map((t) => (
                <li key={t.id} className="ligne-lien"><Link to={`/bde/tournois/${t.id}`}>{t.nom}</Link><span>{t.publie ? NOMS_ETATS[etatTournoi(t, t.placesPrises, aujourdhui)] : 'Invisible pour les élèves'}, {t.placesPrises} équipes sur {t.placesMax}{t.enAttente > 0 && `, ${t.enAttente} à valider`}</span></li>
              ))}
            </ul>
          )}
        </Lu>
      ) : (
        <p className="alerte">Les tournois sont coupés : les élèves ne les voient pas. Tu peux les rallumer dans Réglages.</p>
      )}
      <Link className="bouton" to="/bde/tournois/nouveau">Créer un tournoi</Link>
    </>
  )
}

export function VentesBde() {
  const pulls = useLecture('vente-bde:pulls', () => stockage.bde.ventes.lire('pulls'))
  return (
    <>
      <Titre onglet="Ventes, espace BDE">Ventes</Titre>
      <Lu de={pulls}>
        {(d) => (
          <section className="priorite">
            <h2>{d.vente.nom}</h2>
            <p>{d.resume.commandes} commandes, {prixLisible(d.resume.paye)} payés sur {prixLisible(d.resume.attendu)}.</p>
            <Link className="bouton" to={`/bde/ventes/${d.vente.id}`}>Gérer les pulls</Link>
          </section>
        )}
      </Lu>
      <section>
        <h2>Montrer ou couper</h2>
        <InterrupteursVentes />
      </section>
      <Chantier etape={5}>La création d'événements, les petits mots et les étiquettes se géreront ici.</Chantier>
    </>
  )
}
