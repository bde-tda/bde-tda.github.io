import { useEffect } from 'react'
import { Link } from 'react-router'
import { BandeauVente } from '../composants/BandeauVente.tsx'
import { Logo } from '../composants/Cadre.tsx'
import { CarteTournoi } from '../composants/CarteTournoi.tsx'
import { Lu } from '../composants/Communs.tsx'
import { LigneMatch } from '../composants/LigneMatch.tsx'
import { jourLong } from '../domaine/dates.ts'
import { etatTournoi } from '../domaine/etats.ts'
import type { Jour } from '../domaine/types.ts'
import { useLecture, useSite } from '../site.tsx'
import type { MatchAffiche, TournoiResume } from '../stockage/contrat.ts'
import { stockage } from '../stockage/index.ts'

/** Le titre de l'accueil est une information, pas un slogan. */
function titreDuJour(matchs: MatchAffiche[], tournois: TournoiResume[], aujourdhui: Jour): { debut: string; fort: string } {
  if (matchs.some((m) => m.jour === aujourdhui && !m.score)) return { debut: 'Ce midi,', fort: 'on joue' }
  const prochain = matchs.find((m) => m.jour !== null && m.jour > aujourdhui)
  if (prochain?.jour) return { debut: 'Prochain match :', fort: jourLong(prochain.jour) }
  if (tournois.some((t) => etatTournoi(t, t.placesPrises, aujourdhui) === 'inscriptions')) return { debut: 'Inscris', fort: 'ton équipe' }
  return { debut: 'Bienvenue', fort: 'au BDE' }
}

function Affiche({ debut, fort, texte }: { debut: string; fort: string; texte: string }) {
  return (
    <section className="affiche">
      <div className="affiche-logo"><Logo taille={172} /></div>
      <h1>{debut} <em>{fort}</em></h1>
      <p>{texte}</p>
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

  const evenements = ventes.filter((v) => v.genre === 'evenement')
  const pulls = ventes.filter((v) => v.genre === 'pulls')

  return (
    <Lu de={matchs}>
      {(m) => (
        <Lu de={tournois}>
          {(t) => {
            const duJour = m.filter((x) => x.jour === aujourdhui && !x.annule && !x.sansJouer)
            const derniers = m.filter((x) => x.score && x.jour && x.jour < aujourdhui).slice(-2).toReversed()
            const aLaUne = t.filter((x) => !x.termine).toSorted((x) => (etatTournoi(x, x.placesPrises, aujourdhui) === 'inscriptions' ? -1 : 1))
            return (
              <>
                <Affiche {...titreDuJour(m, t, aujourdhui)} texte={reglages.accueil} />
                {evenements.map((v) => <BandeauVente key={v.id} v={v} />)}
                {duJour.length > 0 && (
                  <section>
                    <h2 className="filet"><span>{jourLong(aujourdhui)}</span></h2>
                    <ul className="liste-matchs">{duJour.map((x) => <LigneMatch key={x.id} match={x} />)}</ul>
                    <p className="lieu">{duJour[0]!.terrain}</p>
                    <Link className="bouton" to="/matchs">Tout le calendrier</Link>
                  </section>
                )}
                {aLaUne.length > 0 && (
                  <section>
                    <h2>Les tournois</h2>
                    <div className="grille">{aLaUne.map((x) => <CarteTournoi key={x.id} t={x} />)}</div>
                  </section>
                )}
                {derniers.length > 0 && (
                  <section>
                    <h2>Derniers scores</h2>
                    <ul className="liste-matchs">{derniers.map((x) => <LigneMatch key={x.id} match={x} avecDate />)}</ul>
                  </section>
                )}
                {pulls.length > 0 && <section>{pulls.map((v) => <BandeauVente key={v.id} v={v} />)}</section>}
              </>
            )
          }}
        </Lu>
      )}
    </Lu>
  )
}
