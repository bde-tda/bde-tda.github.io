import { Link } from 'react-router'
import { jourSansNom } from '../domaine/dates.ts'
import { etatTournoi, type EtatTournoi } from '../domaine/etats.ts'
import { useSite } from '../site.tsx'
import type { TournoiResume } from '../stockage/contrat.ts'
import { ArcPortail, ArcsPlaces, Ballon, Rosace, Trophee } from './Motifs.tsx'

export const NOMS_ETATS: Record<EtatTournoi, string> = {
  inscriptions: 'Inscriptions ouvertes', complet: 'Complet', bientot: 'Commence bientôt', 'en-cours': 'En cours', termine: 'Terminé',
}

export function Avancee({ t }: { t: TournoiResume }) {
  return (
    <div className="avancee">
      <Rosace allumes={t.matchsTotal ? Math.floor((8 * t.matchsJoues) / t.matchsTotal) : 0} />
      <p><b>{t.matchsJoues}</b> matchs joués sur {t.matchsTotal}</p>
    </div>
  )
}

export function Places({ t }: { t: TournoiResume }) {
  const libres = t.placesMax - t.placesPrises
  return (
    <div className="places">
      <ArcsPlaces prises={t.placesPrises} total={t.placesMax} />
      <p>
        <b>{libres === 0 ? 'Complet' : `${libres} place${libres > 1 ? 's' : ''} libre${libres > 1 ? 's' : ''}`}</b> sur {t.placesMax}
        {t.enAttente > 0 && `, ${t.enAttente} équipe${t.enAttente > 1 ? 's' : ''} en attente`}
      </p>
    </div>
  )
}

/** La carte est un portail du cloître. */
export function CarteTournoi({ t }: { t: TournoiResume }) {
  const { aujourdhui } = useSite()
  const etat = etatTournoi(t, t.placesPrises, aujourdhui)
  const debut = t.jours[0]
  const fin = t.jours.at(-1)
  return (
    <article className={`portail ${etat}`}>
      <div className="portail-arc" aria-hidden="true">
        <ArcPortail />
        {etat === 'termine' ? <Trophee /> : <Ballon sport={t.sport} />}
      </div>
      <div className="portail-corps">
        <p className="etat">{NOMS_ETATS[etat]}</p>
        <h3><Link to={`/tournois/${t.slug}`}>{t.nom}</Link></h3>
        {debut && fin && <p className="dates">Du {jourSansNom(debut)} au {jourSansNom(fin)}</p>}
        {(etat === 'inscriptions' || etat === 'complet') && <Places t={t} />}
        {etat === 'en-cours' && t.matchsTotal > 0 && <Avancee t={t} />}
        {t.champion && <p className="champion">Vainqueur : <b>{t.champion}</b></p>}
      </div>
    </article>
  )
}
