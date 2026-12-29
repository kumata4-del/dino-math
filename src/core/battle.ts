import type { Save } from './save.ts'

/** 'meteor', or the species of a dark dinosaur */
export interface Boss { who: string; name: string; hp: number; blue?: boolean }
const BOSSES: Boss[] = [
  { who: 'meteor', name: 'きょだいメテオ', hp: 5 },
  { who: 'carno', name: 'やみの カルノタウルス', hp: 6 },
  { who: 'ankylo', name: 'やみの アンキロサウルス', hp: 6 },
  { who: 'meteor', name: 'あおい きょだいメテオ', hp: 6, blue: true },
  { who: 'spino', name: 'やみの スピノサウルス', hp: 7 },
  { who: 'trex', name: 'やみの ティラノサウルス', hp: 7 },
]

/** The next enemy. Instead of the own partner comes the one three places on, so that no enemy comes twice in a row. */
export function bossFor(medals: number, partner: string): Boss {
  const next = BOSSES[medals % 6]
  return next.who === partner ? BOSSES[(medals + 3) % 6] : next
}

/** A medal and an egg that glitters. */
export function win(save: Save): void {
  save.medals++
  save.shiny++
}
