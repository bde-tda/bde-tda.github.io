/** Réduit la photo. La redessiner enlève aussi le lieu et la date cachés dans le fichier. */
export async function reduire(f: File): Promise<Blob> {
  const image = await createImageBitmap(f)
  const echelle = Math.min(1, 1200 / Math.max(image.width, image.height))
  const toile = document.createElement('canvas')
  toile.width = Math.round(image.width * echelle)
  toile.height = Math.round(image.height * echelle)
  toile.getContext('2d')!.drawImage(image, 0, 0, toile.width, toile.height)
  return new Promise((oui, non) => toile.toBlob((b) => (b ? oui(b) : non(new Error('image'))), 'image/jpeg', 0.82))
}
