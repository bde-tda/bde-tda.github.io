/*
 * Lire un fichier Excel (.xlsx) sans bibliothèque : c'est un zip de fichiers XML.
 * On ne prend que le texte des cases de chaque feuille.
 */

const fin = new TextDecoder()

async function decompresser(octets: Uint8Array, methode: number): Promise<string> {
  if (methode === 0) return fin.decode(octets)
  const flux = new Blob([octets as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Response(flux).text()
}

async function dezipper(octets: Uint8Array): Promise<Map<string, () => Promise<string>>> {
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength)
  let i = octets.length - 22
  while (i >= 0 && vue.getUint32(i, true) !== 0x06054b50) i -= 1
  if (i < 0) throw new Error('pas un zip')
  const fichiers = new Map<string, () => Promise<string>>()
  let p = vue.getUint32(i + 16, true)
  for (let n = vue.getUint16(i + 10, true); n > 0; n -= 1) {
    const [methode, taille, nom, extra, note, debut] = [vue.getUint16(p + 10, true), vue.getUint32(p + 20, true), vue.getUint16(p + 28, true), vue.getUint16(p + 30, true), vue.getUint16(p + 32, true), vue.getUint32(p + 42, true)]
    fichiers.set(fin.decode(octets.subarray(p + 46, p + 46 + nom)), () => {
      const depart = debut + 30 + vue.getUint16(debut + 26, true) + vue.getUint16(debut + 28, true)
      return decompresser(octets.subarray(depart, depart + taille), methode)
    })
    p += 46 + nom + extra + note
  }
  return fichiers
}

const SIGNES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const lisible = (s: string) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (tout, hexa: string, nombre: string, nom: string) => (hexa ? String.fromCodePoint(parseInt(hexa, 16)) : nombre ? String.fromCodePoint(Number(nombre)) : (SIGNES[nom] ?? tout)))
/** Tout le texte d'une case, même coupé en morceaux de styles différents. */
const texteDe = (xml: string) => lisible([...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''))
const attribut = (balise: string, nom: string) => new RegExp(`\\b${nom}="([^"]*)"`).exec(balise)?.[1]

/** « C » → 2, « AA » → 26 */
const colonne = (ref: string) => [...ref.replace(/\d/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1

export interface FeuilleExcel { nom: string; lignes: string[][] }

export async function lireExcel(octets: Uint8Array): Promise<FeuilleExcel[]> {
  const fichiers = await dezipper(octets)
  const lire = async (nom: string) => (await fichiers.get(nom)?.()) ?? ''
  const partages = [...(await lire('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texteDe(m[1]!))
  const liens = new Map([...(await lire('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\b[^>]*>/g)].map((m) => [attribut(m[0], 'Id'), attribut(m[0], 'Target') ?? '']))
  const feuilles: FeuilleExcel[] = []
  for (const [balise] of (await lire('xl/workbook.xml')).matchAll(/<sheet\b[^>]*>/g)) {
    const cible = (liens.get(attribut(balise, 'r:id')) ?? '').replace(/^\/?(xl\/)?/, 'xl/')
    const lignes: string[][] = []
    for (const [, contenu = ''] of (await lire(cible)).matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const ligne: string[] = []
      for (const [, tete = '', corps = ''] of contenu.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const genre = attribut(tete, 't')
        const v = lisible(/<v>([\s\S]*?)<\/v>/.exec(corps)?.[1] ?? '')
        const i = colonne(attribut(tete, 'r') ?? '')
        ligne[i < 0 ? ligne.length : i] = (genre === 's' ? (partages[Number(v)] ?? '') : genre === 'inlineStr' ? texteDe(corps) : v).trim()
      }
      const pleine = Array.from(ligne, (c) => c ?? '')
      if (pleine.some((c) => c !== '')) lignes.push(pleine)
    }
    if (lignes.length > 0) feuilles.push({ nom: lisible(attribut(balise, 'name') ?? 'Feuille'), lignes })
  }
  return feuilles
}
