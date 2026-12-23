/*
 * Photos et modèle 3D ajoutés pendant la démo. Trop lourds pour localStorage : ils vont dans IndexedDB,
 * toujours dans ce navigateur. Sur le vrai site, ils iront dans l'espace de fichiers de Supabase.
 */

const adresses = new Map<string, string>()

function casier(): Promise<IDBObjectStore> {
  return new Promise((oui, non) => {
    const r = indexedDB.open('site-bde', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('fichiers')
    r.onsuccess = () => oui(r.result.transaction('fichiers', 'readwrite').objectStore('fichiers'))
    r.onerror = () => non(r.error)
  })
}
const attendre = <T>(r: IDBRequest<T>) => new Promise<T>((oui, non) => { r.onsuccess = () => oui(r.result); r.onerror = () => non(r.error) })

export async function rangerFichier(f: Blob): Promise<string> {
  const id = crypto.randomUUID()
  await attendre((await casier()).put(f, id))
  return id
}

export async function adresseDuFichier(id: string): Promise<string | null> {
  const connue = adresses.get(id)
  if (connue) return connue
  try {
    const f = await attendre((await casier()).get(id) as IDBRequest<Blob | undefined>)
    if (!f) return null
    const adresse = URL.createObjectURL(f)
    adresses.set(id, adresse)
    return adresse
  } catch {
    return null
  }
}

export async function viderFichiers(): Promise<void> {
  try {
    if (typeof indexedDB !== 'undefined') await attendre((await casier()).clear())
  } catch {
    /* rien à effacer */
  }
}
