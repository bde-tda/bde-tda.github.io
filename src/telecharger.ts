/** Enregistre un fichier fabriqué dans la page. Rien n'est envoyé nulle part. */
export function telecharger(nom: string, contenu: string, genre = 'text/csv;charset=utf-8') {
  const adresse = URL.createObjectURL(new Blob([contenu], { type: genre }))
  const lien = document.createElement('a')
  lien.href = adresse
  lien.download = nom
  document.body.append(lien)
  lien.click()
  lien.remove()
  setTimeout(() => URL.revokeObjectURL(adresse), 10_000)
}
