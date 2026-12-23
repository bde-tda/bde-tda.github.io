import type { KeyboardEvent } from 'react'
import { heureLisible, nomDuJour } from '../domaine/dates.ts'
import { JOURS_SEMAINE, NOM_MAX } from '../domaine/tournoi/inscription.ts'
import type { Dossier, JourDeSemaine, JoueurSaisi, Libre, Libres, Tournoi } from '../domaine/types.ts'
import { useSite } from '../site.tsx'
import { Case, Champ } from './Champs.tsx'

const VIDE: JoueurSaisi = { prenom: '', initiale: '', classe: '', cache: false }

const joursDe = (t: Pick<Tournoi, 'jours'>) => JOURS_SEMAINE.filter((j) => t.jours.some((x) => nomDuJour(x) === j))

/** Les jours où le tournoi ne joue pas ne sont pas demandés : ils restent libres. */
export function dossierVide(t: Tournoi): Dossier {
  const demandes = joursDe(t)
  const libres = Object.fromEntries(JOURS_SEMAINE.map((j) => [j, demandes.includes(j) ? 0 : 3])) as unknown as Libres
  return { nom: '', joueurs: Array.from({ length: t.joueursParEquipe }, () => ({ ...VIDE })), libres }
}

/** La touche « Suivant » du clavier passe à la case d'après au lieu d'envoyer. */
export function suivant(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement) || e.target.type === 'checkbox') return
  e.preventDefault()
  allerApres(e.target)
}
function allerApres(champ: HTMLElement) {
  const champs = [...(champ.closest('[data-champs]')?.querySelectorAll<HTMLElement>('input:not([type=checkbox]), select') ?? [])]
  champs[champs.indexOf(champ) + 1]?.focus()
}

interface Props { d: Dossier; changer: (d: Dossier) => void; t: Tournoi }

export function ChampsJoueurs({ d, changer, t }: Props) {
  const { reglages } = useSite()
  const maximum = t.joueursParEquipe + t.remplacantsMax
  const modifier = (i: number, j: Partial<JoueurSaisi>) => changer({ ...d, joueurs: d.joueurs.map((x, k) => (k === i ? { ...x, ...j } : x)) })
  /** La classe se recopie sur les lignes suivantes encore vides : une équipe est souvent d'une même classe. */
  const choisirClasse = (i: number, classe: string) =>
    changer({ ...d, joueurs: d.joueurs.map((x, k) => (k === i || (k > i && !x.prenom) ? { ...x, classe } : x)) })
  return (
    <div data-champs onKeyDown={suivant}>
      <Champ nom="Nom de l'équipe">
        {(id) => <input id={id} value={d.nom} maxLength={NOM_MAX} autoComplete="off" enterKeyHint="next" placeholder="Les Arcs-Boutants" onChange={(e) => changer({ ...d, nom: e.target.value })} />}
      </Champ>
      <div className="saisie-tete" aria-hidden="true"><span>Prénom</span><span>1re lettre du nom</span><span>Classe</span></div>
      <ol className="saisie-joueurs">
        {d.joueurs.map((j, i) => {
          const qui = i === 0 ? 'capitaine' : i < t.joueursParEquipe ? `joueur ${i + 1}` : `remplaçant ${i + 1 - t.joueursParEquipe}`
          return (
            <li key={i}>
              {(i === 0 || i === t.joueursParEquipe) && <p className="saisie-qui">{i === 0 ? 'Capitaine' : 'Remplaçants'}</p>}
              {i === 1 && <p className="saisie-qui">Joueurs</p>}
              <div className="saisie-ligne">
                <input aria-label={`Prénom, ${qui}`} value={j.prenom} maxLength={20} autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="words" enterKeyHint="next" onChange={(e) => modifier(i, { prenom: e.target.value })} />
                <input
                  aria-label={`Première lettre du nom, ${qui}`} value={j.initiale} maxLength={1} autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="characters" enterKeyHint="next" className="lettre"
                  onChange={(e) => {
                    modifier(i, { initiale: e.target.value.toUpperCase() })
                    // Une seule lettre : on passe tout seul à la suite, ou à la classe si elle manque.
                    if (e.target.value) (j.classe ? [...e.target.closest('ol')!.querySelectorAll<HTMLElement>('li')][i + 1]?.querySelector('input') : e.target.closest('div')!.querySelector('select'))?.focus()
                  }}
                />
                <select aria-label={`Classe, ${qui}`} value={j.classe} onChange={(e) => choisirClasse(i, e.target.value)}>
                  <option value="">…</option>
                  {reglages.classes.map((c) => <option key={c}>{c}</option>)}
                </select>
                {i >= t.joueursParEquipe && <button type="button" className="croix" aria-label={`Retirer le ${qui}`} onClick={() => changer({ ...d, joueurs: d.joueurs.filter((_, k) => k !== i) })}>×</button>}
              </div>
            </li>
          )
        })}
      </ol>
      {d.joueurs.length < maximum && (
        <button type="button" className="bouton second" onClick={() => changer({ ...d, joueurs: [...d.joueurs, { ...VIDE, classe: d.joueurs.at(-1)?.classe ?? '' }] })}>
          Ajouter un remplaçant <small>{maximum - d.joueurs.length} au maximum</small>
        </button>
      )}
      <details className="plus">
        <summary>Un joueur ne veut pas que son nom s'affiche&nbsp;?</summary>
        <p>Coche-le. Le site écrira «&nbsp;Joueur 4&nbsp;» à la place. Seul le BDE verra son nom.</p>
        {d.joueurs.map((j, i) => (j.prenom || j.cache) && <Case key={i} coche={j.cache} changer={(cache) => modifier(i, { cache })}>{j.prenom || `Joueur ${i + 1}`} {j.initiale && `${j.initiale}.`}</Case>)}
      </details>
    </div>
  )
}

export const direLibre = (n: Libre) => ['aucune pause', '1re pause', '2e pause', 'les deux pauses'][n]!

export function resumeLibres(l: Libres, t: Tournoi): string {
  const deux = t.pauses.etatDeuxieme !== 'jamais'
  return joursDe(t).map((j) => `${j}\u00a0: ${deux ? direLibre(l[j]) : l[j] & 1 ? 'libre' : 'pas libre'}`).join(', ')
}

export function ChampsLibres({ d, changer, t }: Props) {
  const jours = joursDe(t)
  const deux = t.pauses.etatDeuxieme !== 'jamais'
  const mettre = (j: JourDeSemaine, n: number) => changer({ ...d, libres: { ...d.libres, [j]: n as Libre } })
  const pauses = [
    { bit: 1, nom: deux ? '1re pause' : 'Libre', h: t.pauses.premiere },
    ...(deux ? [{ bit: 2, nom: '2e pause', h: t.pauses.deuxieme }] : []),
  ]
  const tout = deux ? 3 : 1
  return (
    <div className="libres">
      <button type="button" className="bouton second" onClick={() => changer({ ...d, libres: { ...d.libres, ...Object.fromEntries(jours.map((j) => [j, tout])) } })}>On est toujours libres</button>
      {jours.map((j) => (
        <fieldset key={j}>
          <legend>Le {j}</legend>
          <div className="libres-choix">
            {pauses.map((p) => (
              <button key={p.bit} type="button" aria-pressed={(d.libres[j] & p.bit) > 0} onClick={() => mettre(j, d.libres[j] ^ p.bit)}>
                <b>{p.nom}</b><small>{heureLisible(p.h.debut)} à {heureLisible(p.h.fin)}</small>
              </button>
            ))}
          </div>
          {(d.libres[j] & tout) === 0 && <small>Pas de match pour vous le {j}.</small>}
        </fieldset>
      ))}
    </div>
  )
}
