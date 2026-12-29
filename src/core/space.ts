import { SPECIES } from '../dino/species.ts'
import { between, pick, shuffle, until } from './dice.ts'
import { numbersNear, type Level } from './questions.ts'
import { four, nameOf, type Choice, type Maker } from './quiz.ts'
import { THINGS, type Thing } from './things.ts'

/** One row for each step from the back to the front, one number for each place from left to right. */
export type Grid = number[][]
export type Cell = [x: number, y: number]
export interface Spot { thing: Thing; x: number; y: number }

const grid = (deep: number, wide: number, at: (x: number, y: number) => number): Grid => Array.from({ length: deep }, (_, y) => Array.from({ length: wide }, (_, x) => at(x, y)))
const total = (g: Grid) => g.flat().reduce((x, y) => x + y)
const written = (g: Grid) => g.map(row => row.join('')).join('/')
export const turned = (g: Grid): Grid => grid(g[0].length, g.length, (x, y) => g[g.length - 1 - x][y])
export const mirrored = (g: Grid): Grid => g.map(row => [...row].reverse())
/** All ways to lay the same thing down. */
const lays = (g: Grid): Grid[] => [g, mirrored(g)].flatMap(m => [m, turned(m), turned(turned(m)), turned(turned(turned(m)))])
/** The same shape, whichever way it lies, also upside down. */
export const same = (a: Grid, b: Grid) => lays(b).some(g => written(g) === written(a))

/**
 * Whether a pile leaves no doubt. It is seen from the front corner, along the line on which x, y and height grow by the same.
 * A top is two halves, right and left. One of them at least has to be free on every place, and on the bare ground as well.
 * And two towers that touch at a corner only, one right behind the other, look like a single higher one.
 */
export function clear(heights: Grid): boolean {
  const at = (x: number, y: number) => heights[y]?.[x] ?? 0
  return heights.every((row, y) => row.every((h, x) => {
    let right = true, left = true
    for (let k = 1; k <= 3; k++) {
      if (at(x + k, y + k) >= h + k) right = left = false
      if (at(x + k, y + k - 1) >= h + k) right = false
      if (at(x + k - 1, y + k) >= h + k) left = false
    }
    const low = Math.max(at(x + 1, y), at(x, y + 1))
    return (right || left) && !(h > low && at(x + 1, y + 1) > low)
  }))
}

const PILES: Record<Level, { deep: number; wide: number; tall: number; least: number; most: number }> = {
  easy: { deep: 2, wide: 2, tall: 2, least: 3, most: 6 }, normal: { deep: 2, wide: 3, tall: 3, least: 5, most: 9 }, hard: { deep: 3, wide: 3, tall: 3, least: 8, most: 12 },
}
/** つみき: how many blocks, those underneath included? */
export const blocks: Maker = (level, random) => {
  const { deep, wide, tall, least, most } = PILES[level]
  const heights = until(() => grid(deep, wide, () => between(0, tall, random)), g => clear(g) && total(g) >= least && total(g) <= most && g.flat().some(h => h > 1))
  const answer = total(heights), numbers = numbersNear(answer, random, 1), layers = Math.max(...heights.flat())
  return {
    genre: 'space', topic: 'space:blocks', key: `space:blocks:${written(heights)}`, scene: { kind: 'blocks', heights }, ask: 'いわの ブロックは ぜんぶで なんこ？',
    choices: numbers.map(n => ({ text: String(n) })), right: numbers.indexOf(answer), hint: layers > 2 ? '1だんずつ わけたよ。したから じゅんに かぞえよう！' : 'したの だんと うえの だんに わけたよ。',
  }
}

/** うえから みたら: which places have a block on them? */
export const sky: Maker = (level, random) => {
  const deep = level === 'easy' ? 2 : 3, tall = level === 'hard' ? 3 : 2
  const heights = until(() => grid(deep, 3, () => (random() < 0.42 ? 0 : between(1, tall, random))), g => {
    const bases = g.flat().filter(Boolean).length
    return clear(g) && bases >= 3 && bases <= deep * 3 - 1 && total(g) > bases
  })
  const right = heights.map(row => row.map(h => Math.min(h, 1))), maps = [right]
  while (maps.length < 4) maps.push(until(() => {
    // One block too many, one too few, or one that has moved.
    const map = right.map(row => [...row]), flip = (value: number) => {
      const [x, y] = pick(map.flatMap((row, y) => row.flatMap((v, x): Cell[] => (v === value ? [[x, y]] : []))), random)
      map[y][x] = 1 - value
    }
    const what = between(0, 2, random)
    if (what !== 1) flip(0)
    if (what !== 0) flip(1)
    return map
  }, map => total(map) >= 2 && maps.every(m => !same(m, map))))
  return {
    genre: 'space', topic: 'space:sky', key: `space:sky:${written(heights)}`, scene: { kind: 'sky', heights }, ask: 'プテラが そらから みると どう みえる？',
    ...four({ look: { map: right } }, maps.slice(1).map(map => ({ look: { map } })), random), hint: 'いちばん したの だんだけ のこしたよ。どんな かたち？',
  }
}

const PLACES = [['ひだりの おく', 'まんなかの おく', 'みぎの おく'], ['ひだりの まんなか', 'ちょうど まんなか', 'みぎの まんなか'], ['ひだりの てまえ', 'まんなかの てまえ', 'みぎの てまえ']]
const LANDMARKS: Thing[] = ['volcano', 'tree', 'egg', 'rock', 'pond', 'bone', 'flower']
const placed = (spots: Spot[]) => spots.map(s => `${s.thing}${s.x}${s.y}`).sort().join(',')
/** きょうりゅうじま: an island from the front, and as a map. */
export const island: Maker = (level, random) => {
  const count = { easy: 2, normal: 3, hard: 4 }[level], names = shuffle(LANDMARKS, random).slice(0, count)
  const cells = Array.from({ length: 9 }, (_, i): Cell => [i % 3, Math.floor(i / 3)])
  const lay = (list: Cell[]): Spot[] => names.map((thing, i) => ({ thing, x: list[i][0], y: list[i][1] }))
  // Nothing stands right behind something else.
  const free = (list: Cell[]) => list.every(([x, y], i) => list.every(([u, v], j) => i === j || x !== u || Math.abs(y - v) > 1))
  const right = lay(until(() => shuffle(cells, random).slice(0, count), free)), maps = [right]
  const turns = (spots: Spot[]) => [0, 1, 2].reduce((all, i) => [...all, all[i].map(s => ({ ...s, x: 2 - s.y, y: s.x }))], [spots])
  while (maps.length < 4) maps.push(until(() => {
    const what = between(0, 2, random), list = right.map((s): Cell => [s.x, s.y])
    if (what === 0) return right.map(s => ({ ...s, x: 2 - s.x }))
    if (what === 1) return ([list[0], list[1]] = [list[1], list[0]]), lay(shuffle(list, random))
    return (list[between(0, count - 1, random)] = pick(cells, random)), lay(list)
  }, map => new Set(map.map(s => `${s.x}${s.y}`)).size === count && [...turns(right), ...maps].every(m => placed(m) !== placed(map))))
  const say = (map: Spot[]) => map.map(s => `${THINGS[s.thing]} ${PLACES[s.y][s.x]}`).join('、')
  return {
    genre: 'space', topic: 'space:island', key: `space:island:${placed(right)}`, scene: { kind: 'island', spots: right }, ask: 'きょうりゅうじまの ちずは どれ？',
    ...four({ look: { spots: right }, say: say(right) }, maps.slice(1).map(spots => ({ look: { spots }, say: say(spots) })), random),
    hint: right.slice(0, 2).map(s => `${THINGS[s.thing]}は ${PLACES[s.y][s.x]}。`).join(''),
  }
}

/** Shapes of squares that hang together. No two are the same, however they are turned or flipped. */
export const SHAPES: Record<string, Grid> = {
  I3: [[1, 1, 1]], L3: [[1, 0], [1, 1]], O4: [[1, 1], [1, 1]], T4: [[1, 1, 1], [0, 1, 0]], L4: [[1, 0], [1, 0], [1, 1]], S4: [[0, 1, 1], [1, 1, 0]], I4: [[1, 1, 1, 1]],
  P5: [[1, 1], [1, 1], [1, 0]], U5: [[1, 0, 1], [1, 1, 1]], V5: [[1, 0, 0], [1, 0, 0], [1, 1, 1]], W5: [[1, 0, 0], [1, 1, 0], [0, 1, 1]], T5: [[1, 1, 1], [0, 1, 0], [0, 1, 0]], Z5: [[1, 1, 0], [0, 1, 0], [0, 1, 1]],
  F5: [[0, 1, 1], [1, 1, 0], [0, 1, 0]], X5: [[0, 1, 0], [1, 1, 1], [0, 1, 0]], L5: [[1, 0], [1, 0], [1, 0], [1, 1]], Y5: [[0, 1], [1, 1], [0, 1], [0, 1]], N5: [[0, 1], [0, 1], [1, 1], [1, 0]],
}
/** かたち あわせ: the missing piece of a fossil, which may have to be turned. */
export const piece: Maker = (level, random) => {
  const size = { easy: '34', normal: '45', hard: '5' }[level], [name, ...others] = shuffle(Object.keys(SHAPES).filter(k => size.includes(k[1])), random)
  // Shapes with as many squares as the hole are harder to tell apart.
  const wrong = [...others.filter(k => k[1] === name[1]), ...others.filter(k => k[1] !== name[1])].slice(0, 3)
  const hole = pick(lays(SHAPES[name]), random), look = (shape: Grid): Choice => ({ look: { shape } })
  let right = hole
  if (level !== 'easy') for (let i = between(1, 3, random); i; i--) right = turned(right)
  return {
    genre: 'space', topic: 'space:piece', key: `space:piece:${written(hole)}`, scene: { kind: 'piece', hole, turn: level !== 'easy' }, ask: level === 'easy' ? 'かせきの あなに はまる ピースは どれ？' : 'まわすと ぴったり はまる ピースは どれ？',
    ...four(look(right), wrong.map(k => look(pick(lays(SHAPES[k]), random))), random), hint: level === 'easy' ? `あなの マスは ${total(hole)}つ。ならびかたも くらべよう！` : 'あなを くるっと まわすと こう みえるよ。',
  }
}

/** Animals of one row look alike as a shadow, so only one of them is among the choices. */
export const ALIKE = [['trex', 'carno', 'raptor', 'dilopho', 'pachy'], ['tricera'], ['stego'], ['spino'], ['brachio'], ['ptera'], ['ankylo'], ['mosa'], ['para'], ['therizino']]
/** かげ: whose shadow is it? */
export const shade: Maker = (level, random) => {
  const [id, ...others] = shuffle(ALIKE, random).slice(0, 4).map(row => pick(row, random)), all = between(1, 3, random)
  const look = (dino: string): Choice => ({ look: { dino, dark: true, turn: level === 'easy' ? 0 : level === 'normal' ? all : between(0, 3, random) } })
  return {
    genre: 'space', topic: 'space:shade', key: `space:shade:${id}`, scene: { kind: 'shade', dino: id, turn: level !== 'easy' }, ask: `${nameOf(id)}の かげは どれ？`,
    ...four(look(id), others.map(look), random), hint: level === 'easy' ? 'はんぶんだけ かげに したよ。のこりは どんな かたち？' : 'くるっと まわしたら どう みえるかな？',
  }
}

/** かがみ うつし: an animal beside a wall of ice, or on the shore of a lake. */
export const mirror: Maker = (_level, random) => {
  const { id } = pick(SPECIES, random), lake = random() < 0.5, flip = random() < 0.5
  const look = (side: boolean, over: boolean): Choice => ({ look: { dino: id, flip: flip !== side, over } })
  return {
    genre: 'space', topic: 'space:mirror', key: `space:mirror:${id}${lake ? 'lake' : 'ice'}`, scene: { kind: 'mirror', dino: id, lake, flip }, ask: lake ? 'みずうみに うつると どう みえる？' : 'こおりの かがみに うつると どう みえる？',
    ...four(look(!lake, lake), [look(false, false), look(lake, !lake), look(true, true)], random), hint: lake ? 'みずの せんで うえと したが さかさまに なるよ。' : 'かがみの せんで みぎと ひだりが ぎゃくに なるよ。',
  }
}

export const SPACE: Maker[] = [blocks, piece, sky, shade, island, mirror]
