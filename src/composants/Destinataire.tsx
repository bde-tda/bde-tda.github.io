import { MOT_MAX, rangerPour } from '../domaine/boutique/evenements.ts'
import type { PourSaisie, Produit } from '../domaine/types.ts'
import { useSite } from '../site.tsx'
import { Champ } from './Champs.tsx'
import { suivant } from './FormulaireEquipe.tsx'

export const pourVide = (p: Produit): PourSaisie => ({ prenom: '', initiale: '', classe: '', mot: '', signe: p.anonymeOk ? null : true })

interface Props { x: PourSaisie; changer: (x: PourSaisie) => void; p: Produit; /** « Camille D., TX », ou vide si l'élève ne l'a pas encore écrit. */ de: string }

/** À qui, avec quel mot, et signé ou non. L'aperçu montre exactement ce que lira la personne. */
export function ChampsPour({ x, changer, p, de }: Props) {
  const { reglages } = useSite()
  const propre = rangerPour(x, p)
  const reste = MOT_MAX - x.mot.length
  return (
    <div data-champs className="formulaire" onKeyDown={suivant}>
      <div className="deux">
        <Champ nom="Son prénom">{(id) => <input id={id} value={x.prenom} maxLength={40} autoComplete="off" autoCapitalize="words" enterKeyHint="next" onChange={(e) => changer({ ...x, prenom: e.target.value })} />}</Champ>
        <Champ nom="Initiale de son nom">{(id) => <input id={id} value={x.initiale} maxLength={4} autoComplete="off" autoCapitalize="words" enterKeyHint="next" onChange={(e) => changer({ ...x, initiale: e.target.value })} />}</Champ>
      </div>
      <p className="lieu">Deux Léa M. dans la classe&nbsp;? Écris Ma ou Mo.</p>
      <Champ nom="Sa classe">{(id) => <select id={id} value={x.classe} onChange={(e) => changer({ ...x, classe: e.target.value })}><option value="">Choisis</option>{reglages.classes.map((c) => <option key={c}>{c}</option>)}</select>}</Champ>
      {p.mot && (
        <Champ nom="Petit mot (facultatif)" aide={`${reste > 1 ? `${reste} signes restants` : reste === 1 ? '1 signe restant' : 'Plus de place'}. Le BDE lit chaque mot avant la livraison. Un mot blessant n'est pas livré.`}>
          {(id) => <textarea id={id} rows={3} value={x.mot} maxLength={MOT_MAX} onChange={(e) => changer({ ...x, mot: e.target.value })} />}
        </Champ>
      )}
      {p.anonymeOk && (
        <fieldset className="options">
          <legend>Qui envoie&nbsp;?</legend>
          <div className="libres-choix">
            <button type="button" aria-pressed={x.signe === false} onClick={() => changer({ ...x, signe: false })}><b>Anonyme</b><small>sans ton nom</small></button>
            <button type="button" aria-pressed={x.signe === true} onClick={() => changer({ ...x, signe: true })}><b>Signé</b><small>avec ton prénom</small></button>
          </div>
          <p className="lieu">Anonyme pour la personne qui reçoit. Le BDE, lui, sait qui envoie.</p>
        </fieldset>
      )}
      {propre.prenom && propre.signe !== null && (
        <figure className="apercu-carte">
          <figcaption>Ce que la personne lira</figcaption>
          <p className="carte-qui">{propre.prenom} {propre.initiale}{propre.initiale && '.'}</p>
          {propre.mot && <p className="carte-mot">{propre.mot}</p>}
          <p>{propre.signe ? `De la part de ${de || '… (ton prénom, plus bas)'}` : 'Envoi anonyme'}</p>
        </figure>
      )}
    </div>
  )
}
