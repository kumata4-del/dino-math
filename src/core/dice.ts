import type { Random } from './questions.ts'

export const pick = <T>(list: readonly T[], random: Random): T => list[Math.floor(random() * list.length)]
export const between = (least: number, most: number, random: Random) => least + Math.floor(random() * (most - least + 1))
export function shuffle<T>(list: readonly T[], random: Random): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
/** Throws the dice again until the result will do. */
export function until<T>(draw: () => T, fits: (x: T) => boolean): T {
  for (let i = 0; i < 20000; i++) {
    const x = draw()
    if (fits(x)) return x
  }
  throw new Error('nothing fits')
}
