import { Titre } from '../composants/Communs.tsx'
import { useSite } from '../site.tsx'

export function Donnees() {
  const { reglages } = useSite()
  return (
    <div className="texte">
      <Titre onglet="Mentions légales et données">Mentions légales et données</Titre>
      <p className="alerte">Brouillon à faire relire par le lycée. Les passages «&nbsp;à compléter&nbsp;» attendent sa réponse.</p>

      <h2>Cette version est une démo</h2>
      <p>Les équipes, les scores et les prix sont inventés. Ce que tu changes reste dans ton navigateur&nbsp;: personne d'autre ne le voit, et rien n'est envoyé au BDE. N'écris aucun vrai nom et aucune vraie adresse mail.</p>

      <h2>Qui s'occupe du site</h2>
      <p>Le site est fait par le BDE {reglages.nomBde}. Responsable de la publication et des données&nbsp;: à compléter avec le lycée.</p>

      <h2>Hébergement</h2>
      <p>Le site est hébergé par GitHub Pages, un service de GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis. GitHub enregistre l'adresse internet (IP) des visiteurs pour la sécurité de son service.</p>

      <h2>Cookies</h2>
      <p>Aucun cookie publicitaire et aucun outil de statistiques. La démo utilise la mémoire du navigateur, seulement pour garder tes changements.</p>

      <h2>Sur le futur vrai site</h2>
      <p>Il n'ouvrira qu'avec l'accord du lycée. Voici ce qui est prévu&nbsp;:</p>
      <ul>
        <li><b>Visible par tous&nbsp;:</b> le prénom, l'initiale et la classe des joueurs, après validation du BDE.</li>
        <li><b>Privé&nbsp;:</b> le nom complet et l'adresse mail, demandés seulement pour une réservation. Pour une rose ou un chocolat&nbsp;: le prénom, l'initiale et la classe de la personne qui reçoit, et le petit mot. La liste des paiements envoyée par le lycée. Seuls les membres du BDE autorisés les voient.</li>
        <li><b>«&nbsp;Anonyme&nbsp;»&nbsp;:</b> la personne qui reçoit ne sait pas qui envoie. Le BDE le sait, et il relit chaque petit mot avant la livraison.</li>
        <li><b>Jamais demandé&nbsp;:</b> une photo d'élève, un numéro de téléphone, un identifiant École Directe.</li>
        <li><b>Effacé&nbsp;:</b> les joueurs 30 jours après la finale, les petits mots 7 jours après la livraison, les commandes 30 jours après la distribution. Ces durées restent à valider par le lycée.</li>
      </ul>

      <h2>Tes droits</h2>
      <p>Tu pourras demander à voir, corriger ou effacer ce qui te concerne. Contact&nbsp;: à compléter avec le lycée. En cas de problème, tu peux écrire à la <a href="https://www.cnil.fr/fr/plaintes" rel="noreferrer">CNIL</a>.</p>
    </div>
  )
}
