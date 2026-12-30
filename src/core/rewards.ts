import type { Save } from './save.ts'

/** What medals bring: something for the partner, or one of LEGENDS as a friend, first in its own colours, then in the rare ones. */
export type Reward = { at: number } & ({ what: 'crown' | 'special' } | { what: 'boss'; id: string; rare: boolean })
export const REWARDS: Reward[] = [
  { at: 3, what: 'crown' }, { at: 5, what: 'special' }, { at: 7, what: 'boss', id: 'giga', rare: false }, { at: 10, what: 'boss', id: 'quetz', rare: false },
  { at: 12, what: 'boss', id: 'giga', rare: true }, { at: 15, what: 'boss', id: 'quetz', rare: true },
]

/** Nothing but the number of medals counts, so an old save with medals has its rewards at once. */
export const has = (medals: number, what: 'crown' | 'special') => medals >= REWARDS.find(r => r.what === what)!.at
/** The medal that brings this boss in this colour. */
export const medalFor = (id: string, rare: boolean) => REWARDS.find(r => r.what === 'boss' && r.id === id && r.rare === rare)!.at

/** The way to the next reward: it begins `from` medals. Nothing is left for a master. */
export function next(medals: number): { reward: Reward; from: number; left: number } | undefined {
  const i = REWARDS.findIndex(r => r.at > medals)
  return i < 0 ? undefined : { reward: REWARDS[i], from: i ? REWARDS[i - 1].at : 0, left: REWARDS[i].at - medals }
}

/** The bosses that have been won join the collection. Doing it again changes nothing. */
export function join(save: Save): void {
  for (const r of REWARDS) if (r.what === 'boss' && r.at <= save.medals) (save.dinos[r.id] ??= { normal: 0, rare: 0 })[r.rare ? 'rare' : 'normal'] = 1
}

/** What has been won and not yet been celebrated. */
export const unseen = ({ medals, cheered }: Save) => REWARDS.filter(r => r.at <= medals && r.at > cheered)
