import { useParams } from 'react-router'
import { Avancee, NOMS_ETATS, Places } from '../composants/CarteTournoi.tsx'
import { Chantier, Lu, Titre } from '../composants/Communs.tsx'
import { LigneMatch, parJour } from '../composants/LigneMatch.tsx'
import { jourLong, jourSansNom } from '../domaine/dates.ts'
import { etatTournoi } from '../domaine/etats.ts'
import { useLecture, useSite } from '../site.tsx'
import { stockage } from '../stockage/index.ts'
import { Fermee, Introuvable } from './Introuvable.tsx'

export function PageTournoi() {
  const { slug = '' } = useParams()
  const { reglages, aujourdhui } = useSite()
  const lecture = useLecture(`tournoi:${slug}`, () => stockage.tournois.lire(slug))
  if (!reglages.parties.tournois) return <Fermee />
  return (
    <Lu de={lecture} refus={<Introuvable />}>
      {({ tournoi: t, equipes, matchs }) => {
        const etat = etatTournoi(t, t.placesPrises, aujourdhui)
        const poules = [...new Set(equipes.map((e) => e.poule))].filter((p) => p !== null)
        return (
          <>
            <Titre onglet={t.nom}>{t.nom}</Titre>
            <p className="etat">{NOMS_ETATS[etat]}</p>
            <dl className="fiche">
              <div><dt>Sport</dt><dd>{t.sport === 'foot' ? 'Foot' : 'Basket'}</dd></div>
              <div><dt>Format</dt><dd>{t.format === 'poules' ? 'Poules, puis phases finales' : 'Élimination directe'}</dd></div>
              <div><dt>Équipe</dt><dd>{t.joueursParEquipe} joueurs, et jusqu'à {t.remplacantsMax} remplaçants</dd></div>
              <div><dt>Dates</dt><dd>Du {jourSansNom(t.jours[0]!)} au {jourSansNom(t.jours.at(-1)!)}</dd></div>
              {etat === 'inscriptions' && <div><dt>Inscriptions</dt><dd>Jusqu'au {jourLong(t.cloture)} inclus</dd></div>}
            </dl>
            {etat === 'inscriptions' || etat === 'complet' ? <Places t={t} /> : <Avancee t={t} />}
            {t.champion && <p className="champion">Vainqueur : <b>{t.champion}</b></p>}
            <Chantier etape={3}>L'inscription d'une équipe, les classements, l'arbre et les statistiques arrivent sur cette page.</Chantier>
            <section>
              <h2>Les équipes</h2>
              {(poules.length > 0 ? poules : [null]).map((p) => (
                <div key={p ?? 'toutes'}>
                  {p && <h3>Poule {p}</h3>}
                  <ul className="equipes">{equipes.filter((e) => e.poule === p).map((e) => <li key={e.id} className="etiquette"><span>{e.nom}</span></li>)}</ul>
                </div>
              ))}
            </section>
            {matchs.length > 0 && (
              <section>
                <h2>Les matchs</h2>
                {parJour(matchs).map(([jour, liste]) => (
                  <div key={jour}>
                    <h3 className="filet"><span>{jourLong(jour)}</span></h3>
                    <ul className="liste-matchs">{liste.map((m) => <LigneMatch key={m.id} match={m} avecTournoi={false} />)}</ul>
                  </div>
                ))}
              </section>
            )}
          </>
        )
      }}
    </Lu>
  )
}
