import { useState } from 'react'

const prefixe = 'site-bde:brouillon:'

function lire<T>(cle: string, defaut: T): T {
  try {
    const brut = localStorage.getItem(prefixe + cle)
    return brut ? (JSON.parse(brut) as T) : defaut
  } catch {
    return defaut
  }
}

/** Garde ce qui est tapé sur le téléphone : on peut quitter la page, demander une info et revenir. */
export function useBrouillon<T>(cle: string, defaut: T): [T, (v: T) => void, () => void] {
  const [valeur, setValeur] = useState<T>(() => lire(cle, defaut))
  const changer = (v: T) => {
    setValeur(v)
    try {
      localStorage.setItem(prefixe + cle, JSON.stringify(v))
    } catch {
      /* le navigateur refuse : le brouillon vit tant que la page est ouverte */
    }
  }
  const vider = () => {
    try {
      localStorage.removeItem(prefixe + cle)
    } catch {
      /* rien à effacer */
    }
  }
  return [valeur, changer, vider]
}

const CODES = 'codes'
export const mesCodes = () => lire<string[]>(CODES, [])
export function retenirCode(code: string) {
  try {
    localStorage.setItem(prefixe + CODES, JSON.stringify([code, ...mesCodes().filter((c) => c !== code)].slice(0, 5)))
  } catch {
    /* le capitaine a son code à l'écran */
  }
}

/** Avec la remise à zéro de la démo : les brouillons et les codes gardés n'ont plus de sens. */
export function oublierTout() {
  try {
    for (const cle of Object.keys(localStorage)) if (cle.startsWith(prefixe)) localStorage.removeItem(cle)
  } catch {
    /* rien à effacer */
  }
}
