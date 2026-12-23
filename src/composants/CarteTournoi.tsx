import { Link } from 'react-router'
import { jourSansNom } from '../domaine/dates.ts'
import { etatTournoi, type EtatTournoi } from '../domaine/etats.ts'
import { useSite } from '../site.tsx'
import type { TournoiResume } from '../stockage/contrat.ts'
import { Ballon, Jauge, Trophee } from './Motifs.tsx'

export const NOMS_ETATS: Record<EtatTournoi, string> = {
  inscriptions: 'Inscriptions ouvertes', complet: 'Complet', bientot: 'Commence bientôt', 'en-cours': 'En cours', termine: 'Terminé',
}

export function Avancee({ t }: { t: TournoiResume }) {
  return (
    <div className="avancee">
      <p><b>{t.matchsJoues}</b> matchs joués sur {t.matchsTotal}</p>
      <Jauge valeur={t.matchsJoues} max={t.matchsTotal} />
    </div>
  )
}

export function Places({ t }: { t: TournoiResume }) {
  const libres = t.placesMax - t.placesPrises
  return (
    <div className="places">
      <p>
        <b>{libres === 0 ? 'Complet' : `${libres} place${libres > 1 ? 's' : ''} libre${libres > 1 ? 's' : ''}`}</b> sur {t.placesMax}
        {t.enAttente > 0 && `, ${t.enAttente} équipe${t.enAttente > 1 ? 's' : ''} en attente`}
      </p>
      <Jauge valeur={t.placesPrises} max={t.placesMax} />
    </div>
  )
}

export function CarteTournoi({ t }: { t: TournoiResume }) {
  const { aujourdhui } = useSite()
  const etat = etatTournoi(t, t.placesPrises, aujourdhui)
  const debut = t.jours[0]
  const fin = t.jours.at(-1)
  return (
    <article className={`carte-tournoi ${etat} sport-${t.sport}`}>
      <div className="carte-haut">
        <p className="etat">{NOMS_ETATS[etat]}</p>
        {etat === 'termine' ? <Trophee /> : <Ballon sport={t.sport} />}
      </div>
      <div className="carte-corps">
        <h3><Link to={`/tournois/${t.slug}`}>{t.nom}</Link></h3>
        {debut && fin && <p className="dates">Du {jourSansNom(debut)} au {jourSansNom(fin)}</p>}
        {(etat === 'inscriptions' || etat === 'complet') && <Places t={t} />}
        {etat === 'en-cours' && t.matchsTotal > 0 && <Avancee t={t} />}
        {t.champion && <p className="champion">Vainqueur&nbsp;: <b>{t.champion}</b></p>}
      </div>
    </article>
  )
}
