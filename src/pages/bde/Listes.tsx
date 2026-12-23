import { Link } from 'react-router'
import { NOMS_ETATS } from '../../composants/CarteTournoi.tsx'
import { Lu, Titre } from '../../composants/Communs.tsx'
import { etatTournoi, pluriel, prixLisible } from '../../domaine/etats.ts'
import { useLecture, useSite } from '../../site.tsx'
import type { Reponse, VenteBde } from '../../stockage/contrat.ts'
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
        <p className="alerte">Les tournois sont coupés&nbsp;: les élèves ne les voient pas. Tu peux les rallumer dans Réglages.</p>
      )}
      <Link className="bouton" to="/bde/tournois/nouveau">Créer un tournoi</Link>
    </>
  )
}

async function lireEvenements(): Promise<Reponse<VenteBde[]>> {
  const r = await stockage.bde.listerVentes()
  if (!r.ok) return r
  const lues = await Promise.all(r.valeur.filter((v) => v.genre === 'evenement').map((v) => stockage.bde.ventes.lire(v.id)))
  return { ok: true, valeur: lues.flatMap((x) => (x.ok ? [x.valeur] : [])).toSorted((a, b) => b.vente.debut.localeCompare(a.vente.debut)) }
}

export function VentesBde() {
  const pulls = useLecture('vente-bde:pulls', () => stockage.bde.ventes.lire('pulls'))
  const evenements = useLecture('evenements-bde', lireEvenements)
  return (
    <>
      <Titre onglet="Ventes, espace BDE">Ventes</Titre>
      <Lu de={pulls}>
        {(d) => (
          <section className="priorite">
            <h2>{d.vente.nom}</h2>
            <p>{pluriel(d.resume.commandes, 'commande')}, {prixLisible(d.resume.paye)} payés sur {prixLisible(d.resume.attendu)}.</p>
            <Link className="bouton" to={`/bde/ventes/${d.vente.id}`}>Gérer les pulls</Link>
          </section>
        )}
      </Lu>
      <section>
        <h2>Événements</h2>
        <Lu de={evenements}>
          {(liste) => (
            <ul className="lignes">
              {liste.map(({ vente: v, resume, bilan }) => (
                <li key={v.id} className="ligne-lien">
                  <Link to={`/bde/ventes/${v.id}`}>{v.nom}</Link>
                  <span>{resume.commandes > 0 ? `${pluriel(resume.commandes, 'commande')}, ${prixLisible(resume.paye)} payés sur ${prixLisible(resume.attendu)}` : bilan ? `Terminé. ${pluriel(bilan.commandes, 'commande')}, ${prixLisible(bilan.paye)}` : 'Aucune commande'}</span>
                </li>
              ))}
            </ul>
          )}
        </Lu>
        <Link className="bouton" to="/bde/ventes/nouveau">Créer un événement</Link>
      </section>
      <section>
        <h2>Montrer ou couper</h2>
        <InterrupteursVentes />
      </section>
    </>
  )
}
