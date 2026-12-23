import type { CommandeSaisie, Produit } from '../domaine/types.ts'
import { useSite } from '../site.tsx'
import { Champ, Nombre } from './Champs.tsx'
import { suivant } from './FormulaireEquipe.tsx'
import { ChoixPull, GuideTailles } from './Pull.tsx'

export const saisieVide = (p: Produit): CommandeSaisie => ({ prenom: '', nom: '', classe: '', mail: '', taille: p.tailles.length === 1 ? p.tailles[0]! : '', couleur: p.couleurs.length === 1 ? p.couleurs[0]!.nom : '', quantite: 1 })

interface Props { s: CommandeSaisie; changer: (s: CommandeSaisie) => void; p: Produit }

export const ChampsProduit = ({ s, changer, p }: Props) => (
  <>
    <ChoixPull p={p} couleur={s.couleur} taille={s.taille} changer={(x) => changer({ ...s, ...x })} />
    <GuideTailles p={p} />
    <Nombre nom="Quantité" valeur={s.quantite} min={1} max={p.quantiteMax} changer={(quantite) => changer({ ...s, quantite })} />
  </>
)

export function ChampsEleve({ s, changer, mailFacultatif = false, place = false }: Omit<Props, 'p'> & { mailFacultatif?: boolean; /** Payé au stand : c'est l'élève qui parle, pas sa famille. */ place?: boolean }) {
  const { reglages } = useSite()
  return (
    <div data-champs className="formulaire" onKeyDown={suivant}>
      <div className="deux">
        <Champ nom={place ? 'Ton prénom' : "Prénom de l'élève"}>{(id) => <input id={id} value={s.prenom} maxLength={40} autoComplete="off" autoCapitalize="words" enterKeyHint="next" onChange={(e) => changer({ ...s, prenom: e.target.value })} />}</Champ>
        <Champ nom={place ? 'Ton nom' : "Nom de l'élève"}>{(id) => <input id={id} value={s.nom} maxLength={40} autoComplete="off" autoCapitalize="words" enterKeyHint="next" onChange={(e) => changer({ ...s, nom: e.target.value })} />}</Champ>
      </div>
      <p className="lieu">{place ? "Le BDE s'en sert pour te retrouver au moment de payer." : "Écris-les comme sur École Directe\u00a0: le BDE s'en sert pour retrouver ton paiement."}</p>
      <Champ nom={place ? 'Ta classe' : 'Classe'}>{(id) => <select id={id} value={s.classe} onChange={(e) => changer({ ...s, classe: e.target.value })}><option value="">Choisis</option>{reglages.classes.map((c) => <option key={c}>{c}</option>)}</select>}</Champ>
      <Champ nom={mailFacultatif ? 'Adresse mail (facultatif)' : 'Adresse mail'} aide={mailFacultatif ? 'Sans adresse, aucun mail ne part.' : place ? 'Ton numéro et ton lien y arrivent. Le mail ne dit jamais pour qui tu réserves.' : "La tienne ou celle d'un parent. Ton numéro et ton lien y arrivent."}>
        {(id) => <input id={id} type="email" inputMode="email" value={s.mail} maxLength={100} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="done" placeholder="camille@exemple.fr" onChange={(e) => changer({ ...s, mail: e.target.value })} />}
      </Champ>
    </div>
  )
}
