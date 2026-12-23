import { useId } from 'react'
import type { Sport, Vente } from '../domaine/types.ts'

/* Formes tirées du logo : arcs du cloître, rosace, trèfle à quatre lobes du pignon. Le logo lui-même n'est jamais redessiné. */

/** Une galerie d'arcs qui se répète sur toute la largeur. */
export function Galerie({ hauteur = 22, className }: { hauteur?: number; className?: string }) {
  const id = useId()
  return (
    <svg className={className} width="100%" height={hauteur} aria-hidden="true">
      <defs>
        <pattern id={id} width="28" height="22" patternUnits="userSpaceOnUse" patternTransform={`scale(${hauteur / 22})`}>
          <path d="M0 0H28V22H26V15C26 8 20 5 14 1.5C8 5 2 8 2 15V22H0Z" fill="currentColor" />
          <path d="M5.500 22V15.500C5.500 10.500 10 8 14 5.500C18 8 22.500 10.500 22.500 15.500V22" fill="none" stroke="currentColor" strokeWidth="1" opacity=".55" />
        </pattern>
      </defs>
      <rect width="100%" height={hauteur} fill={`url(#${id})`} />
    </svg>
  )
}

/** La rosace : ses 8 pétales s'allument avec l'avancée du tournoi. */
export function Rosace({ allumes, taille = 72 }: { allumes: number; taille?: number }) {
  return (
    <svg className="rosace" width={taille} height={taille} viewBox="-50 -50 100 100" aria-hidden="true">
      <circle r="47" className="rosace-bord" />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} transform={`rotate(${i * 45})`} d="M0 -13C-15 -22 -16 -36 0 -43C16 -36 15 -22 0 -13Z" className={i < allumes ? 'petale allume' : 'petale'} />
      ))}
      <Trefle r={5} className="rosace-coeur" />
    </svg>
  )
}

function Trefle({ r, className }: { r: number; className?: string }) {
  return (
    <g className={className}>
      {[[0, -1], [1, 0], [0, 1], [-1, 0]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x! * r} cy={y! * r} r={r} />
      ))}
    </g>
  )
}

export const PetitTrefle = () => (
  <svg className="petit-trefle" width="12" height="12" viewBox="-10 -10 20 20" aria-hidden="true">
    <Trefle r={4.6} />
  </svg>
)

/** Un petit arc par place : plein si la place est prise. */
export function ArcsPlaces({ prises, total }: { prises: number; total: number }) {
  return (
    <span className="arcs-places" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <svg key={i} viewBox="0 0 20 28" className={i < prises ? 'pris' : undefined}>
          <path d="M1.500 27V13C1.500 7 6 4.500 10 1.500C14 4.500 18.500 7 18.500 13V27Z" />
        </svg>
      ))}
    </span>
  )
}

/** Le haut du portail : un arc brisé et ses moulures. */
export const ArcPortail = () => (
  <svg className="arc-portail" viewBox="0 0 328 124" preserveAspectRatio="none">
    <path className="voute" d="M0 124V104C0 58 84 34 164 0C244 34 328 58 328 104V124Z" />
    <path d="M44 124V112C44 78 104 58 164 30C224 58 284 78 284 112V124" />
    <path d="M78 124V116C78 92 120 76 164 53C208 76 250 92 250 116V124" />
  </svg>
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
      <circle r="46" fill="#f8e8e8" stroke="#1d1033" strokeWidth="5" />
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

const COEUR = 'M0 9C-3 5 -11 1 -11 -5C-11 -11 -3 -12 0 -6C3 -12 11 -11 11 -5C11 1 3 5 0 9Z'

/** Trois arcs décorés pour le bandeau d'un événement. */
export function ArcsDecores({ motif }: { motif: Vente['motif'] }) {
  return (
    <svg className="arcs-decores" viewBox="0 0 132 64" aria-hidden="true">
      {[0, 44, 88].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M3 64V30C3 17 13 11 22 3C31 11 41 17 41 30V64" fill="#1d1033" fillOpacity=".16" stroke="#1d1033" strokeWidth="3" />
          <g transform="translate(22 38)" fill="#1d1033">
            {motif === 'coeurs' && <path d={COEUR} />}
            {motif === 'boules' && <path d="M-3 -13H3V-9A10 10 0 1 1 -3 -9Z" />}
            {motif === 'oeufs' && <path d="M0 -12C7 -12 10 -2 10 3C10 9 6 12 0 12C-6 12 -10 9 -10 3C-10 -2 -7 -12 0 -12Z" />}
            {motif === null && <Trefle r={4.500} />}
          </g>
        </g>
      ))}
    </svg>
  )
}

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
