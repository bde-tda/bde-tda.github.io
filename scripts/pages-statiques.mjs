/*
 * GitHub Pages ne sait servir que des fichiers. On copie donc index.html à chaque adresse connue,
 * pour qu'un lien direct ou un rechargement réponde normalement. Toute autre adresse reçoit
 * 404.html, qui ouvre aussi le site et affiche la bonne page (ou « Page introuvable »).
 */
import { copyFile, mkdir } from 'node:fs/promises'

const adresses = [
  'matchs', 'tournois', 'boutique', 'pulls', 'commande', 'donnees', 'envois', 'presentation',
  'mon-equipe', 'bde', 'bde/tournois', 'bde/tournois/nouveau', 'bde/feuille', 'bde/ventes', 'bde/ventes/nouveau', 'bde/reglages',
  ...['', '/commandes', '/paiements', '/distribution', '/mails', '/reglages'].map((o) => `bde/ventes/pulls${o}`),
  ...['saint-valentin', 'noel'].flatMap((v) => ['', '/commandes', '/stand', '/mots', '/livraison', '/mails', '/reglages', '/imprimer/etiquettes', '/imprimer/liste'].map((o) => `bde/ventes/${v}${o}`)),
  // Pages des exemples de la démo
  'vente/saint-valentin-2027', 'tournois/basket-printemps/inscription',
  ...['foot-hiver', 'basket-printemps', 'foot-rentree'].flatMap((t) => ['', '/infos', '/matchs', '/arbre', '/stats', ...(t === 'foot-rentree' ? [] : ['/poules'])].map((o) => `tournois/${t}${o}`)),
  ...['foot-hiver', 'basket', 'foot-rentree'].flatMap((t) => ['', '/equipes', '/calendrier', '/reglages'].map((o) => `bde/tournois/${t}${o}`)),
]
for (const a of adresses) {
  await mkdir(`dist/${a}`, { recursive: true })
  await copyFile('dist/index.html', `dist/${a}/index.html`)
}
await copyFile('dist/index.html', 'dist/404.html')
console.log(`${adresses.length} adresses directes et 404.html créées`)
