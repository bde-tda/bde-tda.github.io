import { describe, expect, it } from 'vitest'
import { generer, recalculer, type Situation } from '../src/domaine/tournoi/calendrier.ts'
import { REGLES } from '../src/domaine/tournoi/capacite.ts'
import { hasard } from '../src/domaine/tournoi/hasard.ts'
import type { Libre } from '../src/domaine/types.ts'
import { equipes, jouer, midis, situation, toujours, tournoi, verifier } from './outils.ts'

function auHasard(graine: number): Situation {
  const h = hasard(graine)
  const entre = (a: number, b: number) => a + Math.floor(h() * (b - a + 1))
  const n = entre(3, 16)
  const t = tournoi({
    placesMax: 16, format: h() < 0.6 ? 'poules' : 'elimination', regles: h() < 0.5 ? REGLES.foot : REGLES.basket, petiteFinale: h() < 0.8,
    jours: midis(entre(4, 22)), terrains: h() < 0.2 ? ['Terrain 1', 'Terrain 2'] : ['Terrain de la cour'],
    durees: { miTemps: entre(4, 12), matchsParPause: entre(1, 3) },
    pauses: { etatDeuxieme: (['jamais', 'secours', 'activee'] as const)[entre(0, 2)]! },
  })
  const jour = (): Libre => ([3, 3, 1, 1, 2, 0] as const)[entre(0, 5)]!
  const libres = Object.fromEntries(equipes(n).map((e) => [e.id, h() < 0.5 ? toujours : { lundi: jour(), mardi: jour(), jeudi: jour(), vendredi: jour() }]))
  return situation(t, n, libres, graine)
}

/** Aucune règle cassée, chaque match a une place ou une raison, et un match joué ne bouge jamais. */
export function essayerAuHasard(de: number, a: number) {
  describe(`tournois au hasard, de ${de} à ${a}`, () => {
    it('aucune règle cassée', { timeout: 40_000 }, () => {
      for (let g = de; g <= a; g += 1) {
        const s = auHasard(g)
        const r = generer(s)
        const pose = { ...s, matchs: r.matchs }
        verifier(pose, `tirage ${g}`)
        expect(r.matchs.filter((m) => !m.jour).map((m) => m.id).toSorted(), `tirage ${g}`).toEqual(r.problemes.map((p) => p.match).toSorted())
        expect(r.problemes.every((p) => p.raison !== '')).toBe(true)
        // Puis on joue la moitié et on change une durée.
        const h = hasard(g)
        const joue = jouer(pose, s.t.jours[Math.floor(s.t.jours.length / 2)]!, h)
        const apres = { ...joue, t: { ...joue.t, durees: { ...joue.t.durees, miTemps: 4 + Math.floor(h() * 9) } }, avant: joue.t }
        const change = recalculer(apres)
        const joues = joue.matchs.filter((x) => x.score)
        expect(change.matchs.filter((x) => x.score), `tirage ${g} : matchs joués`).toEqual(joues)
        verifier({ ...apres, matchs: change.matchs }, `changement ${g}`)
      }
    })
  })
}
