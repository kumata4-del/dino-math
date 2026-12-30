import { join } from './rewards.ts'
import type { Save } from './save.ts'

/** 'meteor', or the species of a dark dinosaur. A `legend` joins the winner of its first battle. */
export interface Boss { who: string; name: string; hp: number; blue?: boolean; legend?: boolean }
/** In the first half of the round the meteors come, in the second the legends take their places: just before the 7th and the 10th medal, which bring them. */
const BOSSES: Boss[] = [
  { who: 'meteor', name: 'きょだいメテオ', hp: 5 },
  { who: 'carno', name: 'やみの カルノタウルス', hp: 6 },
  { who: 'ankylo', name: 'やみの アンキロサウルス', hp: 6 },
  { who: 'meteor', name: 'あおい きょだいメテオ', hp: 6, blue: true },
  { who: 'spino', name: 'やみの スピノサウルス', hp: 7 },
  { who: 'trex', name: 'やみの ティラノサウルス', hp: 7 },
]
BOSSES.push(
  { who: 'giga', name: 'やみの ギガノトサウルス', hp: 7, legend: true }, ...BOSSES.slice(1, 3),
  { who: 'quetz', name: 'やみの ケツァルコアトルス', hp: 7, legend: true }, ...BOSSES.slice(4, 6),
)

/** The next enemy. Instead of the own partner comes the one three places on, so that no enemy comes twice in a row. */
export function bossFor(medals: number, partner: string): Boss {
  const next = BOSSES[medals % 12]
  return next.who === partner ? BOSSES[(medals + 3) % 12] : next
}

/** A medal, with what it brings, and an egg that glitters. */
export function win(save: Save): void {
  save.medals++
  save.shiny++
  join(save)
}
