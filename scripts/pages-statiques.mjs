/*
 * GitHub Pages ne sait servir que des fichiers. On copie donc index.html à chaque adresse connue,
 * pour qu'un lien direct ou un rechargement réponde normalement. Toute autre adresse reçoit
 * 404.html, qui ouvre aussi le site et affiche la bonne page (ou « Page introuvable »).
 */
import { copyFile, mkdir } from 'node:fs/promises'

const adresses = [
  'matchs', 'tournois', 'boutique', 'pulls', 'donnees', 'envois', 'presentation',
  'bde', 'bde/tournois', 'bde/ventes', 'bde/reglages',
  // Pages des exemples de la démo
  'tournois/foot-hiver', 'tournois/basket-printemps', 'tournois/foot-rentree', 'vente/saint-valentin-2027',
]
for (const a of adresses) {
  await mkdir(`dist/${a}`, { recursive: true })
  await copyFile('dist/index.html', `dist/${a}/index.html`)
}
await copyFile('dist/index.html', 'dist/404.html')
console.log(`${adresses.length} adresses directes et 404.html créées`)
