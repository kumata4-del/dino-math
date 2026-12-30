import { SPECIES } from '../dino/species.ts'
import { COURSES, genreOf, isTopic, type Course, type Tally } from './course.ts'
import type { Level } from './questions.ts'
import { GENRES, type Genre, type Quiz } from './quiz.ts'
import { join } from './rewards.ts'

export interface Owned { normal: number; rare: number }
export interface Save {
  partner: { id: string; rare: boolean }
  dinos: Record<string, Owned>
  /** questions solved in all, and on one day */
  solved: number
  day: { date: string; solved: number }
  /** finished rounds of each of the four stages of sums, of each other genre and of the mix */
  clears: Record<Course, number>
  /** how the questions of each genre went */
  tally: Record<Genre, Tally>
  /** genres that parents have turned off */
  off: Genre[]
  /** right at the first try, one after the other */
  streak: number
  best: number
  /** wrong answers for each sum, kanji, word or kind of puzzle. A right one at the first try takes one away */
  misses: Record<string, number>
  recent: string[]
  medals: number
  /** the rewards up to this medal have been celebrated */
  cheered: number
  /** whether the partner wears the crown, once it is won */
  crown: boolean
  /** キラキラたまご won in battles and not yet hatched */
  shiny: number
  /** eggs hatched since the last rare one */
  dry: number
  muted: boolean
  /** the music, apart from the other sounds */
  music: boolean
  level: Level
  /** false is あんしんモード: no clock at all */
  timer: boolean
}

const each = <K extends string | number, V>(keys: K[], value: () => V) => Object.fromEntries(keys.map(k => [k, value()])) as Record<K, V>
export const fresh = (): Save => ({
  partner: { id: 'trex', rare: false }, dinos: { trex: { normal: 1, rare: 0 } }, solved: 0, day: { date: '', solved: 0 }, clears: each(COURSES, () => 0), tally: each(GENRES, () => ({ solved: 0, right: 0, wrong: 0 })), off: [],
  streak: 0, best: 0, misses: {}, recent: [], medals: 0, cheered: 0, crown: true, shiny: 0, dry: 0, muted: false, music: true, level: 'normal', timer: false,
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
  for (const key of ['solved', 'streak', 'best', 'medals', 'cheered', 'shiny', 'dry'] as const) save[key] = count(old[key])
  if (isObject(old.day) && typeof old.day.date === 'string') save.day = { date: old.day.date, solved: count(old.day.solved) }
  if (isObject(old.clears)) for (const course of COURSES) save.clears[course] = count(old.clears[course])
  if (isObject(old.dinos)) for (const { id } of SPECIES) {
    const had = old.dinos[id]
    if (isObject(had) && count(had.normal) + count(had.rare)) save.dinos[id] = { normal: count(had.normal), rare: count(had.rare) }
  }
  join(save)
  if (isObject(old.misses)) for (const [key, n] of Object.entries(old.misses)) if (isTopic(key) && count(n)) save.misses[key] = count(n)
  if (isObject(old.tally)) {
    for (const genre of GENRES) if (isObject(old.tally[genre])) {
      const { solved, right, wrong } = old.tally[genre]
      save.tally[genre] = { solved: count(solved), right: count(right), wrong: count(wrong) }
    }
  } else {
    // From the time when there were only sums. Nobody noted then how many were right at once.
    save.tally.calc.solved = save.solved
  }
  if (Array.isArray(old.off)) save.off = GENRES.filter(g => (old.off as unknown[]).includes(g))
  // Something has to be left to play.
  if (save.off.length === GENRES.length) save.off = []
  if (Array.isArray(old.recent)) save.recent = old.recent.filter(x => typeof x === 'string').slice(-RECENT)
  save.muted = old.muted === true
  save.music = old.music !== false
  save.crown = old.crown !== false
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
export function asked(save: Save, { key }: Quiz): void {
  save.recent = [...save.recent, key].slice(-RECENT)
}
/** Notes one wrong answer, the `first` one to this question or another. At once, because the child may leave without the right one. */
export function missed(save: Save, { topic, genre }: Quiz, first: boolean): void {
  save.misses[topic] = (save.misses[topic] ?? 0) + 1
  if (first) save.tally[genre].wrong++
  save.streak = 0
}
/** Notes a question that was solved, after `wrong` wrong answers, which `missed` has counted already. */
export function solved(save: Save, { topic, genre }: Quiz, wrong: number, now: Date): void {
  save.day = { date: dayOf(now), solved: solvedToday(save, now) + 1 }
  save.solved++
  save.tally[genre].solved++
  if (wrong) return
  save.tally[genre].right++
  save.best = Math.max(save.best, ++save.streak)
  if (save.misses[topic] > 1) save.misses[topic]--
  else delete save.misses[topic]
}

/** What went wrong most in a genre, worst first. */
export const hardest = (save: Save, genre: Genre, n: number) => Object.entries(save.misses).filter(([topic]) => genreOf(topic) === genre).sort((x, y) => y[1] - x[1]).slice(0, n).map(([topic]) => topic)

/** Stars of a stage or a genre: 1, 3 and 6 finished rounds. */
export const starsOf = (clears: number) => [1, 3, 6].filter(n => clears >= n).length
