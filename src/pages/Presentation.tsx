import { useState, type ReactNode } from 'react'
import { Logo } from '../composants/Cadre.tsx'
import { Champ } from '../composants/Champs.tsx'
import { Titre } from '../composants/Communs.tsx'
import { useSite } from '../site.tsx'

/* Trois feuilles A4 : ce que fait le site, les données et le coût, puis la réponse du lycée. */

const ECRANS = [
  { image: 'accueil', texte: "L'accueil\u00a0: les pulls, puis les matchs du jour." },
  { image: 'arbre', texte: "L'arbre d'un tournoi, jusqu'au vainqueur." },
  { image: 'pulls', texte: 'Le pull\u00a0: couleur, taille, réservation.' },
]

const DONNEES: [quoi: string, pourquoi: string, qui: string, quand: string][] = [
  ['Joueurs\u00a0: prénom, initiale du nom, classe', 'Former les équipes', "Tout le monde, après validation du BDE. Un élève peut refuser\u00a0: le site écrit «\u00a0Joueur 4\u00a0».", '30 jours après la finale'],
  ["Pauses du midi où l'équipe est libre", 'Placer les matchs', 'Le BDE', '30 jours après la finale'],
  ['Réservation\u00a0: nom, prénom, classe, adresse mail', 'Préparer la commande et prévenir la famille', "Le BDE, et l'élève avec son lien personnel", '30 jours après la distribution'],
  ['Personne qui reçoit une rose (prénom, initiale, classe) et petit mot', 'Livrer en classe', 'Le BDE, qui relit chaque mot', '7 jours après la livraison'],
  ['Liste des paiements de la comptable\u00a0: nom, classe, montant', 'Savoir qui a payé son pull', 'Le BDE', '30 jours après la distribution'],
]

const Coche = ({ children }: { children: ReactNode }) => <span className="coche"><i aria-hidden="true" />{children}</span>
const Trait = ({ nom }: { nom: string }) => <span className="trait">{nom}<i aria-hidden="true" /></span>

function Question({ titre, children }: { titre: string; children: ReactNode }) {
  return <li><b>{titre}</b><div className="reponses">{children}</div></li>
}

export function Presentation() {
  const { reglages } = useSite()
  const [lycee, setLycee] = useState('')
  const pour = lycee.trim() && `Pour\u00a0: ${lycee.trim()}`
  return (
    <div className="papier dossier">
      <Titre onglet="Présentation pour le lycée">Présentation pour le lycée</Titre>
      <div className="dossier-outils">
        <p>Trois feuilles&nbsp;: ce que fait le site, les données et le coût, puis la réponse du lycée.</p>
        <Champ nom="Nom du lycée (facultatif)" aide="Il s'ajoute sur le papier. Il n'est ni enregistré, ni envoyé.">{(id) => <input id={id} value={lycee} maxLength={60} autoComplete="off" onChange={(e) => setLycee(e.target.value)} />}</Champ>
        <button type="button" className="bouton" onClick={() => window.print()}>Imprimer les 3 feuilles</button>
      </div>

      <article className="page-a4">
        <header>
          <Logo taille={88} />
          <div><h2>Le site du BDE {reglages.nomBde}</h2><p>Mandat {reglages.mandat}. {pour}</p></div>
        </header>
        <p className="page-intro">Le BDE propose un site pour organiser les tournois du midi et préparer ses ventes. Une démonstration est prête&nbsp;: <b>tous les élèves, toutes les équipes et toutes les commandes y sont inventés.</b> Le vrai site n'ouvrira qu'avec l'accord du lycée.</p>
        <ul className="ecrans">
          {ECRANS.map((e) => <li key={e.image}><img src={`${import.meta.env.BASE_URL}img/presentation/${e.image}.webp`} width={360} height={640} alt="" /><p>{e.texte}</p></li>)}
        </ul>
        <h3>Trois parties, à accepter séparément</h3>
        <dl className="parties">
          <div><dt>Les tournois du midi</dt><dd>Les équipes s'inscrivent, le BDE les valide. Le site fait le calendrier dans les pauses du midi, les classements et l'arbre.</dd></div>
          <div><dt>Les pulls du lycée</dt><dd>L'élève réserve sa taille et sa couleur. La famille paie sur École Directe, comme aujourd'hui. Le BDE compare ensuite avec la liste de la comptable.</dd></div>
          <div><dt>Les ventes d'événements</dt><dd>Pour la Saint-Valentin, par exemple. L'élève réserve sur le site, puis paie au stand du BDE. La vente s'ouvre et se ferme aux dates choisies.</dd></div>
        </dl>
        <p>Une partie refusée ou coupée disparaît du site. Les autres continuent.</p>
        <h3>Ce que le site ne fait pas</h3>
        <ul className="points">
          <li>Aucun paiement en ligne.</li>
          <li>Aucun lien avec École Directe, aucun identifiant demandé.</li>
          <li>Aucune photo d'élève.</li>
          <li>Aucun compte ni mot de passe pour les élèves.</li>
          <li>Aucune publicité, aucun outil de statistiques.</li>
        </ul>
        <h3>Après l'accord</h3>
        <p>Le BDE construit seulement les parties acceptées, fait relire les mentions légales au lycée, teste la sécurité, puis ouvre le site. Chaque partie peut être coupée en quelques secondes.</p>
      </article>

      <article className="page-a4">
        <h2>Les données et le coût</h2>
        <h3>Ce que le vrai site demandera</h3>
        <table className="donnees">
          <thead><tr><th scope="col">Donnée</th><th scope="col">Pourquoi</th><th scope="col">Qui la voit</th><th scope="col">Effacée</th></tr></thead>
          <tbody>{DONNEES.map(([quoi, pourquoi, qui, quand]) => <tr key={quoi}><th scope="row">{quoi}</th><td data-nom="Pourquoi">{pourquoi}</td><td data-nom="Qui la voit">{qui}</td><td data-nom="Effacée">{quand}</td></tr>)}</tbody>
        </table>
        <p>Ces durées sont une proposition. Le BDE efface les noms avec un bouton. Il reste seulement les scores, les noms des équipes et les totaux des ventes.</p>
        <p>Si le lycée refuse les deux ventes, le site ne demande aucun nom complet et aucune adresse mail d'élève.</p>
        <h3>Comment elles seront protégées</h3>
        <ul className="points">
          <li>Seuls les membres du BDE inscrits sur une liste ouvrent l'espace de gestion, avec un code reçu par mail.</li>
          <li>Rien ne s'affiche en public avant la validation du BDE.</li>
          <li>Le lien personnel d'un élève n'ouvre que sa réservation, et il ne peut pas être deviné.</li>
          <li>Un envoi anonyme reste anonyme pour la personne qui reçoit. Le BDE, lui, sait qui envoie.</li>
          <li>Les règles d'accès seront testées avant l'ouverture, en se faisant passer pour un visiteur.</li>
        </ul>
        <h3>Ce que ça coûte</h3>
        <table className="couts">
          <tbody>
            <tr><th scope="row">La démonstration</th><td>0 €</td></tr>
            <tr><th scope="row">Le vrai site, si le lycée prête une adresse internet</th><td>0 €</td></tr>
            <tr><th scope="row">Le vrai site, si le BDE achète une adresse</th><td>environ 6 € la première année, puis 8 à 10 € par an</td></tr>
          </tbody>
        </table>
        <p>Prix relevés le 23 décembre 2026, à vérifier avant tout achat. Le site utilise les offres gratuites de trois services&nbsp;: GitHub (les pages), Supabase (les données, dans l'Union européenne) et Brevo (les mails).</p>
      </article>

      <article className="page-a4">
        <h2>La réponse du lycée</h2>
        <p>À cocher pendant le rendez-vous, ou à nous rendre plus tard.</p>
        <ol className="questions">
          <Question titre="Quelles parties acceptez-vous&nbsp;?"><Coche>Les tournois</Coche><Coche>Les pulls</Coche><Coche>Les événements</Coche><Coche>Aucune pour l'instant</Coche></Question>
          <Question titre="Le prénom, l'initiale et la classe des joueurs peuvent-ils être visibles sur internet&nbsp;?"><Coche>Oui</Coche><Coche>Non, seulement les noms d'équipes</Coche></Question>
          <Question titre="Une ou deux personnes du BDE peuvent-elles utiliser un téléphone au bord du terrain, pour noter le score&nbsp;?"><Coche>Oui</Coche><Coche>Non, une feuille imprimée</Coche></Question>
          <Question titre="Le terrain est-il libre à midi&nbsp;?"><Trait nom="Jours" /><Trait nom="Qui surveille" /></Question>
          <Question titre="Les durées avant effacement vous conviennent-elles&nbsp;?"><Coche>Oui</Coche><Trait nom="À changer" /></Question>
          <Question titre="Acceptez-vous les envois anonymes, relus un par un par le BDE&nbsp;?"><Coche>Oui</Coche><Coche>Non, tout est signé</Coche><Trait nom="Qui prévenir si un mot est blessant" /></Question>
          <Question titre="Qui est officiellement responsable du site et de ses données&nbsp;?"><Trait nom="Nom et fonction" /></Question>
          <Question titre="Quel adulte peut ouvrir les comptes du vrai site (données et mails)&nbsp;?"><Trait nom="Nom" /></Question>
          <Question titre="Le lycée peut-il prêter une adresse internet pour le site et ses mails&nbsp;?"><Coche>Oui</Coche><Coche>Non</Coche></Question>
        </ol>
        <p><b>Remarques</b></p>
        <div className="lignes-vides" aria-hidden="true"><i /><i /><i /></div>
        <div className="signature"><Trait nom="Date" /><Trait nom="Nom et fonction" /><Trait nom="Signature" /></div>
      </article>
    </div>
  )
}
