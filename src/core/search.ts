import { SPECIES } from '../dino/species.ts'
import { between, pick, shuffle, until } from './dice.ts'
import { EATS } from './info.ts'
import { dinoCard, four, nameOf, type Maker } from './quiz.ts'
import type { Cell } from './space.ts'
import { THINGS, type Thing } from './things.ts'

/** Two places side by side with a road between them, and what lies on it. */
export interface Edge { from: Cell; to: Cell; block?: 'volcano' | 'river' }
export type Step = 'up' | 'down' | 'left' | 'right'
export const STEPS: Record<Step, [dx: number, dy: number, name: string]> = { up: [0, -1, 'うえ'], down: [0, 1, 'した'], left: [-1, 0, 'ひだり'], right: [1, 0, 'みぎ'] }
/** Places from top to bottom, in the maze and on the island of arrows */
export const TALL = 4
/** Places from left to right on the island of arrows */
export const ISLE = 6
const at = ([x, y]: Cell) => `${x},${y}`
const thingCard = (thing: Thing) => ({ text: THINGS[thing], look: { thing } })

const TREATS: Thing[] = ['egg', 'meat', 'fish', 'berry', 'bone', 'ammonite', 'apple', 'crab']
/** Neither a volcano nor a river stops those that fly or swim, スピノ included. */
const WALKERS = SPECIES.filter(s => (s.stance === 'biped' || s.stance === 'quad') && s.id !== 'spino')
/** めいろ: there is one way to every treat, but a volcano or a river is on all of them except one. */
export const maze: Maker = (level, random) => {
  const wide = { easy: 3, normal: 4, hard: 5 }[level], start = between(0, TALL - 1, random), goals = shuffle(TREATS, random).slice(0, TALL), right = between(0, TALL - 1, random), { id } = pick(WALKERS, random)
  // Wander through all places. Where it gets stuck, go back to one with a free neighbour.
  const back = new Map<string, Cell | null>([[at([0, start]), null]]), trail: Cell[] = [[0, start]], roads: Edge[] = []
  while (trail.length) {
    const here = trail.at(-1)!, free = Object.values(STEPS).map(([dx, dy]): Cell => [here[0] + dx, here[1] + dy]).filter(([x, y]) => x >= 0 && x < wide && y >= 0 && y < TALL && !back.has(at([x, y])))
    if (!free.length) {
      trail.pop()
      continue
    }
    const next = pick(free, random)
    back.set(at(next), here)
    roads.push({ from: here, to: next })
    trail.push(next)
  }
  // Each treat has a place of its own on the right, so that no way leads through another one.
  goals.forEach((_, y) => (back.set(at([wide, y]), [wide - 1, y]), roads.push({ from: [wide - 1, y], to: [wide, y] })))
  const way = (y: number) => {
    const cells: Cell[] = []
    for (let c: Cell | null = [wide, y]; c; c = back.get(at(c))!) cells.unshift(c)
    return cells
  }
  const path = way(right), good = new Set(path.map(at))
  for (let y = 0; y < TALL; y++) if (y !== right) {
    const own = way(y).filter(c => !good.has(at(c))).map(at), mine = roads.filter(r => own.includes(at(r.to)))
    if (!mine.some(r => r.block)) pick(mine, random).block = pick(['volcano', 'river'], random)
  }
  // Where everything lies right before the treats, nobody has to follow a road.
  if (roads.every(r => !r.block || r.to[0] === wide)) return maze(level, random)
  return {
    genre: 'search', topic: 'search:maze', key: `search:maze:${start}${right}:${roads.map(r => at(r.from) + at(r.to)).join(';')}`, scene: { kind: 'maze', wide, dino: id, start, roads, goals, path }, ask: `${nameOf(id)}が いけるのは どれ？`,
    ...four(thingCard(goals[right]), goals.filter((_, y) => y !== right).map(thingCard), random), hint: 'かざんと かわは とおれないよ。あしあとの つづきを たどろう！',
  }
}

export function walk(start: Cell, steps: Step[]): Cell[] {
  const cells = [start]
  for (const s of steps) cells.push([cells.at(-1)![0] + STEPS[s][0], cells.at(-1)![1] + STEPS[s][1]])
  return cells
}
const onIsle = ([x, y]: Cell) => x >= 0 && x < ISLE && y >= 0 && y < TALL
/** やじるし: follow the arrows, one place for each. Whom do you meet? */
export const arrows: Maker = (level, random) => {
  const count = { easy: 3, normal: 4, hard: 6 }[level], names = Object.keys(STEPS) as Step[]
  const { start, steps, path } = until(() => {
    const start: Cell = [between(0, 2, random), between(0, TALL - 1, random)], steps = Array.from({ length: count }, () => pick(names, random))
    return { start, steps, path: walk(start, steps) }
  }, ({ path, steps }) => path.every(onIsle) && new Set(path.map(at)).size === path.length && new Set(steps).size > 1)
  const end = path.at(-1)!, taken = new Set(path.map(at)), ends = [end]
  // The others wait where one wrong step leads.
  const near = shuffle(steps.flatMap((_, i) => names.map(n => walk(start, steps.with(i, n)).at(-1)!)), random), all = shuffle(Array.from({ length: ISLE * TALL }, (_, i): Cell => [i % ISLE, Math.floor(i / ISLE)]), random)
  for (const cell of [...near, ...all]) if (ends.length < 4 && onIsle(cell) && !taken.has(at(cell))) taken.add(at(cell)), ends.push(cell)
  const ids = shuffle(SPECIES, random).slice(0, 4).map(s => s.id)
  return {
    genre: 'search', topic: 'search:arrows', key: `search:arrows:${start.join('')}:${steps.join('-')}`, scene: { kind: 'arrows', start, steps, dinos: ends.map(([x, y], i) => [ids[i], x, y]) }, ask: 'やじるしの とおりに すすむと だれに あえる？',
    ...four(dinoCard(ids[0]), ids.slice(1).map(dinoCard), random), hint: 'とちゅうまで すすんだよ。のこりの やじるしは どっち？',
  }
}

/** Where a vine ends. At every rung it changes over. */
export const climb = (rungs: number[][], start: number): number[] => rungs.reduce((line, row) => [...line, row.includes(line.at(-1)!) ? line.at(-1)! + 1 : row.includes(line.at(-1)! - 1) ? line.at(-1)! - 1 : line.at(-1)!], [start])
const SNACKS: Record<'plants' | 'meat', Thing[]> = { plants: ['fern', 'berry', 'mushroom', 'cone'], meat: ['meat', 'fish', 'egg', 'crab'] }
/** あみだくじ on the vines of the jungle, for plant eaters with plants at the end, for the others with fish and meat. */
export const vines: Maker = (level, random) => {
  const rows = { easy: 4, normal: 6, hard: 8 }[level], turns = { easy: 2, normal: 3, hard: 4 }[level], food = pick(['plants', 'meat'] as const, random), start = between(0, 3, random)
  const rungs = until(() => Array.from({ length: rows }, () => pick([[0], [1], [2], [0, 2]], random)), list => {
    const line = climb(list, start)
    return line.filter((x, i) => i && x !== line[i - 1]).length >= turns && list.every((row, i) => !i || !row.some(x => list[i - 1].includes(x)))
  })
  const ids = shuffle(food === 'meat' ? [...EATS.meat, 'spino'] : EATS.berry, random).slice(0, 4), goals = shuffle(SNACKS[food], random), end = climb(rungs, start).at(-1)!
  return {
    genre: 'search', topic: 'search:vines', key: `search:vines:${start}:${rungs.map(r => r.join('')).join('-')}`, scene: { kind: 'vines', rungs, start, ids, goals }, ask: `${nameOf(ids[start])}の つるを たどると どの おやつ？`,
    ...four(thingCard(goals[end]), goals.filter((_, i) => i !== end).map(thingCard), random), hint: 'とちゅうまで いろを ぬったよ。よこの つるが あったら まがってね。',
  }
}

/** ぴったり くみあわせ: which two nests fill the box? */
export const pair: Maker = (level, random) => {
  const sum = level === 'easy' ? between(5, 8, random) : level === 'normal' ? 10 : between(11, 15, random)
  const draw = (total: number): [number, number] => {
    const a = between(Math.max(1, total - 9), Math.min(9, total - 1), random)
    return [a, total - a]
  }
  const right = draw(sum), pairs = [right], text = ([a, b]: [number, number]) => `${a}と ${b}`
  while (pairs.length < 4) pairs.push(until(() => draw(sum + pick([-2, -1, 1, 2], random)), ([a, b]) => a + b <= 18 && pairs.every(p => p.join() !== `${a},${b}` && p.join() !== `${b},${a}`)))
  const { choices, right: place } = four({ text: text(right) }, pairs.slice(1).map(p => ({ text: text(p) })), random)
  return {
    genre: 'search', topic: 'search:pair', key: `search:pair:${sum}:${[...right].sort().join('')}`, scene: { kind: 'pair', sum, pairs: choices.map(c => pairs.find(p => text(p) === c.text)!) }, ask: `あわせて ${sum}こに なる たまごは どれ？`,
    choices, right: place, hint: 'たまごを はこに いれたよ。ぴったりなのは どれ？',
  }
}

/** 3×3 (or 4×4) places, every animal once in every row and every column. */
export const latin: Maker = (level, random) => {
  const size = level === 'hard' ? 4 : 3, [other, ...ids] = shuffle(SPECIES, random).slice(0, size + 1).map(s => s.id), index = Array.from({ length: size }, (_, i) => i), [down, across] = [shuffle(index, random), shuffle(index, random)]
  const whole = down.map(y => across.map(x => ids[(x + y) % size])), [x, y] = [between(0, size - 1, random), between(0, size - 1, random)], cells: (string | null)[][] = whole.map(row => [...row])
  cells[y][x] = null
  // More empty places, but never in the row and the column of the question mark.
  const far = shuffle(index.flatMap(v => index.filter(u => u !== x && v !== y).map((u): Cell => [u, v])), random)
  for (const [u, v] of far.slice(0, { easy: 0, normal: 2, hard: 4 }[level])) cells[v][u] = null
  const right = whole[y][x]
  return {
    genre: 'search', topic: 'search:latin', key: `search:latin:${cells.flat().map(c => c ?? '').join('-')}`, scene: { kind: 'latin', marks: ids, cells, at: [x, y] }, ask: `たても よこも ${size}ひきが 1かいずつ。？は だれ？`.replace('3ひき', '3びき'),
    ...four(dinoCard(right), [...ids.filter(id => id !== right), ...(size === 3 ? [other] : [])].map(dinoCard), random), hint: 'ひかって いる れつを みてね。まだ いないのは だれ？',
  }
}

export const SEARCH: Maker[] = [maze, vines, arrows, latin, pair]
