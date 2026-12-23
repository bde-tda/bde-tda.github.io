import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { CartesVentes, Vedette } from '../composants/BandeauVente.tsx'
import { CarteTournoi } from '../composants/CarteTournoi.tsx'
import { Lu } from '../composants/Communs.tsx'
import { LigneMatch } from '../composants/LigneMatch.tsx'
import { Ballon } from '../composants/Motifs.tsx'
import { jourLong } from '../domaine/dates.ts'
import { etatTournoi, etatVente } from '../domaine/etats.ts'
import type { Jour, Sport } from '../domaine/types.ts'
import { useLecture, useSite } from '../site.tsx'
import type { MatchAffiche, TournoiResume } from '../stockage/contrat.ts'
import { stockage } from '../stockage/index.ts'

/** Le titre de l'accueil est une information, pas un slogan. */
function titreDuJour(matchs: MatchAffiche[], tournois: TournoiResume[], aujourdhui: Jour): { debut: string; fort: string } {
  if (matchs.some((m) => m.jour === aujourdhui && !m.score)) return { debut: 'Ce midi,', fort: 'on joue' }
  const prochain = matchs.find((m) => m.jour !== null && m.jour > aujourdhui)
  if (prochain?.jour) return { debut: 'Prochain match\u00a0:', fort: jourLong(prochain.jour) }
  if (tournois.some((t) => etatTournoi(t, t.placesPrises, aujourdhui) === 'inscriptions')) return { debut: 'Inscris', fort: 'ton équipe' }
  return { debut: 'Bienvenue', fort: 'au BDE' }
}

/** Les matchs du jour ou du prochain jour, équipe contre équipe. C'est le haut de l'accueil quand aucun pull n'est en vente. */
function Affiche({ debut, fort, texte, matchs, sport, premier, children }: { debut: string; fort: string; texte: string; matchs: MatchAffiche[]; sport: Sport; premier: boolean; children: ReactNode }) {
  const T = premier ? 'h1' : 'h2'
  return (
    <section className={premier ? 'affiche premier' : 'affiche'}>
      <div className="affiche-tete">
        <Ballon sport={sport} />
        <div>
          <T>{debut} <em>{fort}</em></T>
          {texte && <p>{texte}</p>}
        </div>
      </div>
      {matchs.length > 0 && <ul className="liste-matchs duels">{matchs.map((x) => <LigneMatch key={x.id} match={x} />)}</ul>}
      {children}
    </section>
  )
}

export function Accueil() {
  const { reglages, aujourdhui, ventes } = useSite()
  const matchs = useLecture('matchs', () => stockage.tournois.listerMatchs())
  const tournois = useLecture('tournois', () => stockage.tournois.lister())
  useEffect(() => {
    document.title = `BDE ${reglages.nomBde}`
  }, [reglages.nomBde])

  // Une vente d'événement ne dure que quelques jours : elle passe devant les tournois.
  const evenement = ventes.some((v) => v.genre === 'evenement')
  // Tant que les pulls sont en vente, ils ouvrent la page.
  const vedette = ventes.find((v) => v.genre === 'pulls' && etatVente(v, aujourdhui) === 'ouverte')
  const autres = ventes.filter((v) => v !== vedette).toSorted((v) => (v.genre === 'evenement' ? -1 : 1))
  const boutique = autres.length > 0 && <section><h2>{vedette ? <>En ce <em>moment</em></> : <>La <em>boutique</em></>}</h2><CartesVentes ventes={autres} /></section>

  return (
    <Lu de={matchs}>
      {(m) => (
        <Lu de={tournois}>
          {(t) => {
            const aJouer = m.filter((x) => x.jour && x.jour >= aujourdhui && !x.annule && !x.sansJouer)
            // Aujourd'hui tant qu'il reste un score à venir, sinon le prochain jour de match.
            const jour = aJouer.find((x) => x.jour! > aujourdhui || !x.score)?.jour
            const affiches = aJouer.filter((x) => x.jour === jour)
            const lieu = affiches[0]?.terrain.toLowerCase()
            const derniers = m.filter((x) => x.score && x.jour && x.jour <= aujourdhui && x.jour !== jour).slice(-3).toReversed()
            const aLaUne = t.filter((x) => !x.termine).toSorted((x) => (etatTournoi(x, x.placesPrises, aujourdhui) === 'inscriptions' ? -1 : 1))
            const ouvert = aLaUne.find((x) => etatTournoi(x, x.placesPrises, aujourdhui) === 'inscriptions')
            return (
              <>
                {vedette && <Vedette v={vedette} />}
                <Affiche premier={!vedette} {...titreDuJour(m, t, aujourdhui)} texte={reglages.accueil || (jour === aujourdhui ? `${jourLong(jour)}, ${lieu}` : lieu ?? '')} matchs={affiches} sport={(t.find((x) => x.slug === affiches[0]?.tournoiSlug) ?? aLaUne[0])?.sport ?? 'foot'}>
                  {reglages.parties.tournois && <Link className={vedette ? 'bouton second fleche' : 'bouton fleche'} to={jour ? '/matchs' : '/tournois'}>{jour ? 'Tout le calendrier' : 'Voir les tournois'}</Link>}
                </Affiche>
                {evenement && boutique}
                {aLaUne.length > 0 && (
                  <section>
                    <h2>Les <em>tournois</em></h2>
                    <div className="grille">{aLaUne.map((x) => <CarteTournoi key={x.id} t={x} />)}</div>
                  </section>
                )}
                {derniers.length > 0 && (
                  <section>
                    <h2>Derniers <em>scores</em></h2>
                    <ul className="liste-matchs">{derniers.map((x) => <LigneMatch key={x.id} match={x} avecDate />)}</ul>
                  </section>
                )}
                {!evenement && boutique}
                {ouvert && (
                  <section className="invitation">
                    <Ballon sport={ouvert.sport} />
                    <h2>Et toi, <em>tu joues&nbsp;?</em></h2>
                    <p>{ouvert.nom} : les inscriptions sont ouvertes.</p>
                    <Link className="bouton fleche" to={`/tournois/${ouvert.slug}/inscription`}>Inscrire mon équipe</Link>
                  </section>
                )}
              </>
            )
          }}
        </Lu>
      )}
    </Lu>
  )
}
