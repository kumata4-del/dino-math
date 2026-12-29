import { SPECIES } from '../dino/species.ts'
import { keyOf, STAGES, type Level, type Question, type StageId } from './questions.ts'

export interface Owned { normal: number; rare: number }
export interface Save {
  partner: { id: string; rare: boolean }
  dinos: Record<string, Owned>
  /** questions solved in all, and on one day */
  solved: number
  day: { date: string; solved: number }
  clears: Record<StageId, number>
  /** right at the first try, one after the other */
  streak: number
  best: number
  /** wrong answers for each question. A right one at the first try takes one away */
  misses: Record<string, number>
  recent: string[]
  medals: number
  /** キラキラたまご won in battles and not yet hatched */
  shiny: number
  /** eggs hatched since the last rare one */
  dry: number
  muted: boolean
  level: Level
  /** false is あんしんモード: no clock at all */
  timer: boolean
}

export const fresh = (): Save => ({
  partner: { id: 'trex', rare: false }, dinos: { trex: { normal: 1, rare: 0 } }, solved: 0, day: { date: '', solved: 0 }, clears: { 1: 0, 2: 0, 3: 0, 4: 0 },
  streak: 0, best: 0, misses: {}, recent: [], medals: 0, shiny: 0, dry: 0, muted: false, level: 'normal', timer: false,
})

const KEY = 'dino-math'
const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const count = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0)

/** Whatever was stored, what comes out is a save the game can go on with. */
export function read(text: string | null): Save {
  const save = fresh()
  let old: unknown
  try {
    old = JSON.parse(text ?? '')
  } catch {
    return save
  }
  if (!isObject(old)) return save
  for (const key of ['solved', 'streak', 'best', 'medals', 'shiny', 'dry'] as const) save[key] = count(old[key])
  if (isObject(old.day) && typeof old.day.date === 'string') save.day = { date: old.day.date, solved: count(old.day.solved) }
  if (isObject(old.clears)) for (const stage of STAGES) save.clears[stage] = count(old.clears[stage])
  if (isObject(old.dinos)) for (const { id } of SPECIES) {
    const had = old.dinos[id]
    if (isObject(had) && count(had.normal) + count(had.rare)) save.dinos[id] = { normal: count(had.normal), rare: count(had.rare) }
  }
  if (isObject(old.misses)) for (const [key, n] of Object.entries(old.misses)) if (/^\d{1,2}[+-]\d$/.test(key) && count(n)) save.misses[key] = count(n)
  if (Array.isArray(old.recent)) save.recent = old.recent.filter(x => typeof x === 'string').slice(-RECENT)
  save.muted = old.muted === true
  save.timer = old.timer === true
  if (old.level === 'easy' || old.level === 'hard') save.level = old.level
  if (isObject(old.partner)) {
    const { id, rare } = old.partner, owned = typeof id === 'string' && Object.hasOwn(save.dinos, id) ? save.dinos[id] : undefined
    if (owned) save.partner = { id: id as string, rare: rare === true && owned.rare > 0 || !owned.normal }
  }
  return save
}

export function load(): Save {
  try {
    return read(localStorage.getItem(KEY))
  } catch {
    return fresh()
  }
}
/** Takes over what the game writes in another window, instead of writing over it with an old copy. */
export function follow(save: Save, then: () => void): void {
  addEventListener('storage', e => {
    if (e.key === KEY) Object.assign(save, read(e.newValue)), then()
  })
}
export function store(save: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save))
  } catch {
    // A private window may forbid it. The game goes on without remembering.
  }
}

/** The day where the child is, not in Greenwich. */
export const dayOf = (now: Date) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`
export const solvedToday = (save: Save, now: Date) => (save.day.date === dayOf(now) ? save.day.solved : 0)

const RECENT = 12
/** Notes a question that is shown, solved or not, so that it does not come again soon. */
export function asked(save: Save, q: Question): void {
  save.recent = [...save.recent, keyOf(q)].slice(-RECENT)
}
/** Notes one wrong answer. At once, because the child may leave without the right one. */
export function missed(save: Save, q: Question): void {
  save.misses[keyOf(q)] = (save.misses[keyOf(q)] ?? 0) + 1
  save.streak = 0
}
/** Notes a question that was solved, after `wrong` wrong answers, which `missed` has counted already. */
export function solved(save: Save, q: Question, wrong: number, now: Date): void {
  const key = keyOf(q)
  save.day = { date: dayOf(now), solved: solvedToday(save, now) + 1 }
  save.solved++
  if (wrong) return
  save.best = Math.max(save.best, ++save.streak)
  if (save.misses[key] > 1) save.misses[key]--
  else delete save.misses[key]
}

/** The questions that went wrong most, worst first. */
export const hardest = (save: Save, n: number) => Object.entries(save.misses).sort((x, y) => y[1] - x[1]).slice(0, n).map(([key]) => key)

/** Stars of a stage: 1, 3 and 6 finished rounds. */
export const starsOf = (clears: number) => [1, 3, 6].filter(n => clears >= n).length
