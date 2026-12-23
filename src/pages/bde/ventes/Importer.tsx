import { useState } from 'react'
import { Champ, Choix, Copier, Probleme, useAction } from '../../../composants/Champs.tsx'
import type { FeuilleExcel } from '../../../domaine/boutique/excel.ts'
import { decoder, dernierJour, devinerColonnes, interpreter, lireTexte, NOMS_ROLES, semblesComplete, type Colonnes, type Role } from '../../../domaine/boutique/liste.ts'
import { lireDate } from '../../../domaine/boutique/noms.ts'
import { prixLisible } from '../../../domaine/etats.ts'
import { useSite } from '../../../site.tsx'
import type { VenteBde } from '../../../stockage/contrat.ts'
import { outilsDemo, stockage } from '../../../stockage/index.ts'
import { telecharger } from '../../../telecharger.ts'

/** Deuxième écran : dire où sont les infos, vérifier la lecture, puis comparer. */
function Verifier({ d, feuilles, retour, fini }: { d: VenteBde; feuilles: FeuilleExcel[]; retour: () => void; fini: () => void }) {
  const { reglages, aujourdhui } = useSite()
  const [feuille, setFeuille] = useState(0)
  const tableau = feuilles[feuille]!.lignes
  const [colonnes, setColonnes] = useState<Colonnes>(() => devinerColonnes(tableau, reglages.classes))
  const lu = interpreter(tableau, colonnes)
  const avant = d.liste?.lignes ?? []
  const propose = semblesComplete(avant, lu.lignes)
  const [choisi, setChoisi] = useState<'tout' | 'nouveaux' | null>(null)
  const complete = choisi ?? (propose === null ? null : propose ? 'tout' : 'nouveaux')
  const [arretee, setArretee] = useState(aujourdhui)
  const { erreur, setErreur, occupe, lancer } = useAction()
  const illisibles = lu.lignes.filter((l) => l.montant === null)
  const debut = Math.max(0, colonnes.titres)
  const zeros = lu.ignorees.filter((i) => i.raison === 'montant à 0 €').length
  const nomLu = colonnes.roles.some((r) => r === 'complet' || r === 'nom')
  const dernier = dernierJour(lu.lignes)

  function choisirRole(i: number, role: Role) {
    setColonnes({ ...colonnes, roles: colonnes.roles.map((r, j) => (j === i ? role : r === role && role !== 'rien' ? 'rien' : r)) })
  }
  function changerFeuille(n: number) {
    setFeuille(n)
    setColonnes(devinerColonnes(feuilles[n]!.lignes, reglages.classes))
  }
  function comparer() {
    if (!nomLu) return setErreur('Indique la colonne qui contient le nom.')
    if (complete === null) return setErreur('Dis si la liste reprend tout ou seulement les nouveaux paiements.')
    void lancer(() => stockage.bde.ventes.importer(d.vente.id, lu.lignes, { arreteeAu: arretee, complete: complete === 'tout' }), fini)
  }
  return (
    <div className="formulaire">
      {feuilles.length > 1 && <Champ nom="Feuille du fichier">{(id) => <select id={id} value={feuille} onChange={(e) => changerFeuille(Number(e.target.value))}>{feuilles.map((f, i) => <option key={i} value={i}>{f.nom}</option>)}</select>}</Champ>}
      <div>
        <h3>Où sont les infos&nbsp;?</h3>
        <p>Vérifie le choix au-dessus de chaque colonne. Il faut le nom, la classe et le montant payé.</p>
      </div>
      <div className="tableau-liste" tabIndex={0} role="region" aria-label="Début de la liste">
        <table>
          <thead><tr>{colonnes.roles.map((r, i) => <th key={i}><select aria-label={`Colonne ${i + 1}`} value={r} className={r === 'rien' ? 'rien' : undefined} onChange={(e) => choisirRole(i, e.target.value as Role)}>{Object.entries(NOMS_ROLES).map(([v, nom]) => <option key={v} value={v}>{nom}</option>)}</select></th>)}</tr></thead>
          <tbody>{tableau.slice(debut, debut + 6).map((l, i) => <tr key={i} className={i === 0 && colonnes.titres >= 0 ? 'titres' : undefined}>{colonnes.roles.map((r, j) => <td key={j}>{r === 'date' ? (lireDate(l[j] ?? '')?.split('-').reverse().join('/') ?? l[j]) : l[j]}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <div className="verdict oui">
        <p><b>{lu.lignes.length} paiement{lu.lignes.length > 1 && 's'} lu{lu.lignes.length > 1 && 's'}, {prixLisible(lu.total)}.</b></p>
        {lu.annonce !== null && lu.annonce !== lu.total && <p>La liste annonce {prixLisible(lu.annonce)} : il y a {prixLisible(Math.abs(lu.annonce - lu.total))} d'écart.</p>}
        {illisibles.length > 0 && <p>{illisibles.length} montant{illisibles.length > 1 ? 's' : ''} illisible{illisibles.length > 1 ? 's' : ''} : {illisibles.slice(0, 3).map((l) => `${l.nom} («\u00a0${l.brut || 'vide'}\u00a0»)`).join(', ')}.</p>}
        {lu.ignorees.length > 0 && <p>{lu.ignorees.length} ligne{lu.ignorees.length > 1 ? 's' : ''} ignorée{lu.ignorees.length > 1 ? 's' : ''} : {[...new Set(lu.ignorees.map((i) => i.raison))].join(', ')}.</p>}
        {zeros > 3 && <p><b>Beaucoup de lignes à 0 €.</b> Vérifie que la colonne dit «&nbsp;payé&nbsp;» et pas «&nbsp;reste à payer&nbsp;».</p>}
      </div>
      {avant.length > 0 && (
        <Choix nom="Cette liste contient" valeur={complete ?? ('' as 'tout')} options={[['tout', 'Tout depuis le début'], ['nouveaux', 'Seulement les nouveaux']]} changer={setChoisi} />
      )}
      {avant.length > 0 && <p className="lieu">{propose === null ? "Le site n'est pas sûr. Demande à la comptable\u00a0: une erreur ici compte l'argent deux fois." : propose ? "Les anciens paiements sont dedans\u00a0: le site pense qu'elle reprend tout." : "Aucun ancien paiement n'est dedans\u00a0: le site pense que ce sont les nouveaux."}</p>}
      <Champ nom="La liste va jusqu'au" aide={dernier ? `Dernier paiement lu\u00a0: ${dernier.split('-').reverse().join('/')}.` : 'La liste ne donne pas de dates.'}>{(id) => <input id={id} type="date" value={arretee} max={aujourdhui} onChange={(e) => e.target.value && setArretee(e.target.value)} />}</Champ>
      <Probleme>{erreur}</Probleme>
      <div className="actions"><button type="button" className="bouton second" onClick={retour}>Retour</button><button type="button" className="bouton" disabled={occupe || lu.lignes.length === 0} onClick={comparer}>Comparer</button></div>
      <p className="lieu">Rien ne passe en «&nbsp;payé&nbsp;» à cette étape.</p>
    </div>
  )
}

export function Importer({ d, fini, annuler }: { d: VenteBde; fini: () => void; annuler?: () => void }) {
  const { reglages } = useSite()
  const [texte, setTexte] = useState('')
  const [feuilles, setFeuilles] = useState<FeuilleExcel[] | null>(null)
  const [erreur, setErreur] = useState('')

  function lire(t: string) {
    const lignes = lireTexte(t, reglages.classes)
    if (lignes.length === 0) return setErreur('Colle la liste dans la case, ou choisis un fichier.')
    setErreur('')
    setFeuilles([{ nom: 'Liste', lignes }])
  }
  async function ouvrir(f: File | undefined) {
    if (!f) return
    setErreur('')
    if (f.size > 5_000_000) return setErreur('Ce fichier est trop gros pour être une liste.')
    const octets = new Uint8Array(await f.arrayBuffer())
    // Un .xlsx commence par « PK ». Un vieux .xls commence par D0 CF.
    if (octets[0] === 0xd0 && octets[1] === 0xcf) return setErreur('Ce vieux fichier .xls ne peut pas être lu. Ouvre-le dans Excel, copie les cases et colle-les ici.')
    if (octets[0] !== 0x50 || octets[1] !== 0x4b) return lire(decoder(octets))
    try {
      const { lireExcel } = await import('../../../domaine/boutique/excel.ts')
      const lues = await lireExcel(octets)
      if (lues.length === 0) setErreur('Ce fichier est vide.')
      else setFeuilles(lues)
    } catch {
      setErreur("Ce fichier Excel n'a pas pu être lu. Copie les cases et colle-les ici.")
    }
  }
  if (feuilles) return <Verifier d={d} feuilles={feuilles} retour={() => setFeuilles(null)} fini={fini} />
  return (
    <div className="formulaire">
      {outilsDemo && (
        <div className="note-demo">
          <p><b>N'importe jamais une vraie liste dans la démo.</b> Prends la fausse&nbsp;: {d.vente.genre === 'pulls' ? 'elle contient tous les pièges, plus une ligne' : 'elle contient une ligne'} pour chaque réservation que tu viens de faire, comme si la famille avait payé.</p>
          <button type="button" className="bouton" onClick={() => lire(outilsDemo!.fausseListe(d.vente.id))}>Charger la fausse liste</button>
          <details className="plus">
            <summary>Essayer avec un fichier ou un copier-coller</summary>
            <div className="pile">
              <Copier texte={outilsDemo.fausseListe(d.vente.id)} nom="Copier la fausse liste" />
              <button type="button" className="bouton second" onClick={() => telecharger('fausse-liste.csv', outilsDemo!.fausseListe(d.vente.id))}>Télécharger en CSV</button>
              <a className="bouton second" href={`${import.meta.env.BASE_URL}exemples/fausse-liste.xlsx`} download>Télécharger en Excel<small>sans tes réservations</small></a>
            </div>
          </details>
        </div>
      )}
      <Champ nom="Choisir le fichier de la comptable" aide="Excel (.xlsx) ou CSV. Il est lu sur ton appareil et n'est pas gardé.">{(id) => <input id={id} type="file" accept=".xlsx,.xls,.csv,.txt,text/csv" onChange={(e) => { void ouvrir(e.target.files?.[0]); e.target.value = '' }} />}</Champ>
      <Champ nom="Ou coller la liste">{(id) => <textarea id={id} rows={5} value={texte} spellCheck={false} placeholder={'NOM Prénom   Classe   Montant'} onChange={(e) => setTexte(e.target.value)} />}</Champ>
      <Probleme>{erreur}</Probleme>
      <div className="actions">{annuler && <button type="button" className="bouton second" onClick={annuler}>Annuler</button>}<button type="button" className="bouton" disabled={!texte.trim()} onClick={() => lire(texte)}>Lire la liste collée</button></div>
    </div>
  )
}
