import type { Sport, Vente } from '../domaine/types.ts'

/** Une barre qui se remplit. Le texte à côté dit la même chose. */
export const Jauge = ({ valeur, max }: { valeur: number; max: number }) => (
  <span className="jauge" aria-hidden="true"><i style={{ width: `${max ? Math.round((100 * valeur) / max) : 0}%` }} /></span>
)

export function Ballon({ sport }: { sport: Sport }) {
  if (sport === 'basket')
    return (
      <svg viewBox="-50 -50 100 100" className="ballon" aria-hidden="true">
        <circle r="46" fill="#f28a3c" stroke="#1d1033" strokeWidth="5" />
        <path d="M-46 0H46M0 -46V46M-33 -33C-12 -14 -12 14 -33 33M33 -33C12 -14 12 14 33 33" fill="none" stroke="#1d1033" strokeWidth="4.500" />
      </svg>
    )
  return (
    <svg viewBox="-50 -50 100 100" className="ballon" aria-hidden="true">
      <circle r="46" fill="#fff" stroke="#1d1033" strokeWidth="5" />
      <path d="M0 -17L16.200 -5.300L10 13.800H-10L-16.200 -5.300Z" fill="#1d1033" />
      {[0, 72, 144, 216, 288].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <path d="M0 -17V-31" stroke="#1d1033" strokeWidth="4" />
          <path d="M-13 -43.500L0 -31L13 -43.500A46 46 0 0 0 -13 -43.500Z" fill="#1d1033" />
        </g>
      ))}
    </svg>
  )
}

export const Trophee = () => (
  <svg viewBox="30 10 140 172" className="trophee" aria-hidden="true">
    <path d="M60 32C28 32 24 70 58 80M140 32C172 32 176 70 142 80" fill="none" stroke="#e0a92e" strokeWidth="10" />
    <path d="M60 20H140V70C140 100 120 118 100 122C80 118 60 100 60 70Z" fill="#ffd166" stroke="#1d1033" strokeWidth="4" />
    <path d="M92 120H108V150H134L140 176H60L66 150H92Z" fill="#ffd166" stroke="#1d1033" strokeWidth="4" />
    <path d="M100 38L108 56L128 58L113 70L118 90L100 80L82 90L87 70L72 58L92 56Z" fill="#fff8d6" />
  </svg>
)

/** Le dessin d'un événement, quand le BDE n'a pas mis d'image. */
export function Motif({ motif }: { motif: Vente['motif'] }) {
  return (
    <svg className="motif" viewBox="0 0 48 48" aria-hidden="true">
      {motif === 'coeurs' && <path d="M24 41C17 33 6 27 6 17C6 7 19 5 24 15C29 5 42 7 42 17C42 27 31 33 24 41Z" />}
      {motif === 'boules' && <path d="M20 5H28V12A16 16 0 1 1 20 12Z" />}
      {motif === 'oeufs' && <path d="M24 5C34 5 40 20 40 28C40 38 33 43 24 43C15 43 8 38 8 28C8 20 14 5 24 5Z" />}
      {motif === null && <path d="M7 15H41V43H7ZM4 8H44V15H4ZM24 8V43M24 8C14 8 14 1 19 1C23 1 24 8 24 8C24 8 25 1 29 1C34 1 34 8 24 8Z" className="trait-seul" />}
    </svg>
  )
}

/** Un pull dessiné, de la couleur choisie, en attendant les vraies photos. */
export const DessinPull = ({ teinte }: { teinte: string }) => (
  <svg className="dessin-pull" viewBox="0 0 240 240" aria-hidden="true">
    <path fill={teinte} d="M86 38C62 46 44 54 38 70L18 176C17 182 20 186 25 187L46 191C51 192 55 189 56 184L68 124V198C68 204 72 208 78 208H162C168 208 172 204 172 198V124L184 184C185 189 189 192 194 191L215 187C220 186 223 182 222 176L202 70C196 54 178 46 154 38C146 52 94 52 86 38Z" />
    <g fill="none" stroke="#000" strokeOpacity=".2" strokeWidth="2.500" strokeLinecap="round">
      <path d="M80 41C90 62 150 62 160 41" />
      <path d="M68 192H172M21 170L58 177M219 170L182 177" />
      <path d="M68 124C68 108 66 96 62 84M172 124C172 108 174 96 178 84" />
    </g>
  </svg>
)

const TRACES = {
  accueil: 'M4 21V11C4 7 8 5 12 2C16 5 20 7 20 11V21H15V15C15 13 13.500 12 12 11C10.500 12 9 13 9 15V21Z',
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
