import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { Champ, Confirmer, Probleme, useAction } from '../../../composants/Champs.tsx'
import { motsDe, motsInconnus, motsPermis, NOMS_MAILS, remplir, TEXTES } from '../../../domaine/boutique/mails.ts'
import type { Commande, NomMail, TexteMail } from '../../../domaine/types.ts'
import { useSite } from '../../../site.tsx'
import type { VenteBde } from '../../../stockage/contrat.ts'
import { outilsDemo, stockage } from '../../../stockage/index.ts'
import { CorpsMail } from '../../Envois.tsx'

/** Une commande inventée, pour l'aperçu : jamais celle d'un élève. */
const EXEMPLE = (p: VenteBde['vente']['produits'][0]) => ({ prenom: 'Camille', numero: 'P-000', quantite: 1, couleur: p?.couleurs[0]?.nom ?? '', taille: p?.tailles[1] ?? p?.tailles[0] ?? '', prix: p?.prix ?? 3500, acceptee: false, raison: "tu l'as demandé" }) as Commande

function Editeur({ d, m }: { d: VenteBde; m: NomMail }) {
  const [t, setT] = useState<TexteMail>(d.textes[m])
  const { aujourdhui } = useSite()
  const { erreur, occupe, lancer } = useAction()
  const [enregistre, setEnregistre] = useState(false)
  const zone = useRef<HTMLTextAreaElement>(null)
  const garde = d.textes[m]
  const change = t.objet !== garde.objet || t.texte !== garde.texte
  const origine = garde.objet === TEXTES[m].objet && garde.texte === TEXTES[m].texte
  const inconnus = motsInconnus(t, m)
  const apercu = remplir(t, motsDe(EXEMPLE(d.vente.produits[0]!), d.vente, [], { lien: `${location.origin}${import.meta.env.BASE_URL}commande/#exemple`, aujourdhui, lieu: 'au local du BDE', quand: 'mardi 16 mars, de 12 h à 13 h 30' }))
  const changer = (x: Partial<TexteMail>) => { setEnregistre(false); setT({ ...t, ...x }) }
  function inserer(mot: string) {
    const z = zone.current
    const [a, b] = z ? [z.selectionStart, z.selectionEnd] : [t.texte.length, t.texte.length]
    changer({ texte: `${t.texte.slice(0, a)}{${mot}}${t.texte.slice(b)}` })
    requestAnimationFrame(() => { z?.focus(); z?.setSelectionRange(a + mot.length + 2, a + mot.length + 2) })
  }
  return (
    <form className="formulaire" onSubmit={(e) => { e.preventDefault(); void lancer(() => stockage.bde.ventes.ecrireMail(d.vente.id, m, t), () => setEnregistre(true)) }}>
      <Champ nom="Objet">{(id) => <input id={id} value={t.objet} maxLength={120} onChange={(e) => changer({ objet: e.target.value })} />}</Champ>
      <Champ nom="Texte">{(id) => <textarea id={id} ref={zone} rows={11} value={t.texte} maxLength={3000} onChange={(e) => changer({ texte: e.target.value })} />}</Champ>
      <div>
        <p className="champ-nom">Ajouter un mot qui se remplit tout seul</p>
        <div className="mots">{motsPermis(m).map((mot) => <button key={mot} type="button" onClick={() => inserer(mot)}>{mot}</button>)}</div>
      </div>
      {inconnus.length > 0 && <p className="alerte">Le site ne connaît pas {inconnus.map((x) => `{${x}}`).join(', ')}.</p>}
      <div className="apercu-mail">
        <p className="champ-nom">Aperçu, avec un exemple</p>
        <p className="mail-a"><b>{apercu.objet}</b></p>
        <CorpsMail m={apercu} />
      </div>
      <Probleme>{erreur}</Probleme>
      {enregistre && !change && <p role="status" className="petit-message">Enregistré. Les prochains mails utiliseront ce texte.</p>}
      <button type="submit" className="bouton" disabled={occupe || !change}>Enregistrer</button>
      {!origine && <Confirmer nom="Revenir au texte d'origine" question="Ton texte sera perdu." oui="Revenir au texte d'origine" faire={() => void lancer(() => stockage.bde.ventes.ecrireMail(d.vente.id, m, null), () => setT(TEXTES[m]))} />}
    </form>
  )
}

export function MailsVente({ d }: { d: VenteBde }) {
  const [ouvert, setOuvert] = useState<NomMail | null>(null)
  return (
    <>
      <p>Les mots entre accolades se remplissent tout seuls pour chaque élève.</p>
      <ul className="lignes">
        {(Object.keys(NOMS_MAILS) as NomMail[]).map((m) => (
          <li key={m}>
            <b>{NOMS_MAILS[m].nom}</b><small>{NOMS_MAILS[m].quand}</small>
            {ouvert === m ? <Editeur d={d} m={m} /> : <button type="button" className="bouton second" onClick={() => setOuvert(m)}>Lire et modifier</button>}
          </li>
        ))}
      </ul>
      {outilsDemo && <Link className="bouton second suite" to="/envois">Boîte d'envoi (démo)</Link>}
    </>
  )
}
