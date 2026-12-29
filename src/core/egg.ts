import { SPECIES } from '../dino/species.ts'
import type { Random } from './questions.ts'
import type { Save } from './save.ts'

/** Right answers it takes to hatch an egg. */
export const POWER = 5
/** After this many eggs without a rare one, the next is rare for sure. */
export const DRY = 6

/** The chance of a rare colour. It grows with the answers right in a row and with the rounds finished so far, and an egg won in battle often holds one. */
export const rareChance = (streak: number, dry: number, shiny: boolean, clears: number) => (dry >= DRY ? 1 : Math.min(0.3, 0.06 + streak * 0.012) + Math.min(0.1, clears * 0.005) + (shiny ? 0.4 : 0))

/** Who hatches: a new species as long as there is one, then a colour that is missing, and it goes into the collection. Nothing comes twice before all are there. */
export function hatch(save: Save, random: Random): { id: string; rare: boolean; isNew: boolean } {
  const clears = Object.values(save.clears).reduce((x, y) => x + y), lacks = (kind: 'normal' | 'rare') => SPECIES.filter(s => !save.dinos[s.id]?.[kind])
  let rare = random() < rareChance(save.streak, save.dry, save.shiny > 0, clears)
  // The colour that was drawn is complete, the other one is not.
  if (!lacks(rare ? 'rare' : 'normal').length && lacks(rare ? 'normal' : 'rare').length) rare = !rare
  const kind = rare ? 'rare' : 'normal', pool = [SPECIES.filter(s => !save.dinos[s.id]), lacks(kind), SPECIES].find(list => list.length)!
  const { id } = pool[Math.floor(random() * pool.length)], owned = (save.dinos[id] ??= { normal: 0, rare: 0 })
  owned[kind]++
  save.dry = rare ? 0 : save.dry + 1
  if (save.shiny) save.shiny--
  return { id, rare, isNew: owned[kind] === 1 }
}
