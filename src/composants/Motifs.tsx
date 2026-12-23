import type { Sport, Vente } from '../domaine/types.ts'

/** Une barre qui se remplit. Le texte à côté dit la même chose. */
export const Jauge = ({ valeur, max }: { valeur: number; max: number }) => (
  <span className="jauge" aria-hidden="true"><i style={{ width: `${max ? Math.round((100 * valeur) / max) : 0}%` }} /></span>
)

type NomImage = 'foot' | 'basket' | 'trophee' | 'coeur' | 'cadeau' | 'boule' | 'oeuf'
/** Les images en 3D du site. Elles décorent : le texte à côté suffit. */
export const Image3D = ({ nom }: { nom: NomImage }) => <img className="image-3d" src={`${import.meta.env.BASE_URL}img/3d/${nom}.webp`} width={200} height={200} alt="" />

export const Ballon = ({ sport }: { sport: Sport }) => <Image3D nom={sport === 'autre' ? 'trophee' : sport} />
export const Trophee = () => <Image3D nom="trophee" />

const MOTIFS = { coeurs: 'coeur', boules: 'boule', oeufs: 'oeuf' } as const
/** L'image d'un événement, quand le BDE n'en a pas mis. */
export const Motif = ({ motif }: { motif: Vente['motif'] }) => <Image3D nom={motif ? MOTIFS[motif] : 'cadeau'} />

const COULEURS = ['#6b2fb3', '#1d5fc0', '#0b7a55', '#b04a08', '#b3261e', '#0b6e85', '#475467', '#8a5a00']
/** La pastille d'une équipe : deux lettres et toujours la même couleur. */
export function Ecusson({ nom }: { nom: string | null }) {
  if (nom === null) return <i className="ecusson vide-ecusson" aria-hidden="true">?</i>
  const mots = nom.split(/[\s-]+/).filter((m) => !/^(les?|la|du|des?|l'|d')$/i.test(m))
  const lettres = mots.length > 1 ? mots[0]![0]! + mots[1]![0]! : (mots[0] ?? nom).slice(0, 2)
  const couleur = COULEURS[[...nom].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % COULEURS.length]
  return <i className="ecusson" aria-hidden="true" style={{ background: couleur }}>{lettres.toUpperCase()}</i>
}

/** Un pull dessiné, de la couleur choisie, en attendant les vraies photos. */
export const DessinPull = ({ teinte }: { teinte: string }) => (
  <svg className="dessin-pull" viewBox="0 0 240 240" aria-hidden="true">
    <defs>
      <linearGradient id="pull-lumiere" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".34" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".28" /></linearGradient>
    </defs>
    <path fill={teinte} d="M86 38C62 46 44 54 38 70L18 176C17 182 20 186 25 187L46 191C51 192 55 189 56 184L68 124V198C68 204 72 208 78 208H162C168 208 172 204 172 198V124L184 184C185 189 189 192 194 191L215 187C220 186 223 182 222 176L202 70C196 54 178 46 154 38C146 52 94 52 86 38Z" />
    <path fill="url(#pull-lumiere)" d="M86 38C62 46 44 54 38 70L18 176C17 182 20 186 25 187L46 191C51 192 55 189 56 184L68 124V198C68 204 72 208 78 208H162C168 208 172 204 172 198V124L184 184C185 189 189 192 194 191L215 187C220 186 223 182 222 176L202 70C196 54 178 46 154 38C146 52 94 52 86 38Z" />
    <g fill="none" stroke="#000" strokeOpacity=".2" strokeWidth="2.500" strokeLinecap="round">
      <path d="M80 41C90 62 150 62 160 41M74 45C88 71 152 71 166 45" />
      <path d="M74 193V207M82 193V207M90 193V207M98 193V207M106 193V207M114 193V207M122 193V207M130 193V207M138 193V207M146 193V207M154 193V207M162 193V207" strokeWidth="1.500" />
      <path d="M68 192H172M21 170L58 177M219 170L182 177" />
      <path d="M68 124C68 108 66 96 62 84M172 124C172 108 174 96 178 84" />
    </g>
  </svg>
)

const TRACES = {
  accueil: 'M3 11L12 3.500L21 11M5.500 9.500V20H18.500V9.500M10 20V14H14V20',
  matchs: 'M4 6H20V20H4ZM4 10.500H20M8.500 3V7.500M15.500 3V7.500',
  tournois: 'M7 3.500H17V9C17 12.500 14.500 14 12 14.500C9.500 14 7 12.500 7 9ZM7 5H3.500C3.500 9 5 10.500 7.500 10.500M17 5H20.500C20.500 9 19 10.500 16.500 10.500M12 14.500V18M8 20.500H16',
  boutique: 'M8.500 3.500L3 7L5 11.500L7.500 10.500V20.500H16.500V10.500L19 11.500L21 7L15.500 3.500C15 6.500 9 6.500 8.500 3.500Z',
  reglages: 'M4 7H13M19 7H20M4 17H6M12 17H20M16 4.500A2.500 2.500 0 1 0 16 9.500A2.500 2.500 0 1 0 16 4.500M9 14.500A2.500 2.500 0 1 0 9 19.500A2.500 2.500 0 1 0 9 14.500',
}
export type NomIcone = keyof typeof TRACES
export const Icone = ({ nom }: { nom: NomIcone }) => (
  <svg className="icone" viewBox="0 0 24 24" aria-hidden="true">
    <path d={TRACES[nom]} />
  </svg>
)
