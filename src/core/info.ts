import { SPECIES } from '../dino/species.ts'
import { between, pick, shuffle, until } from './dice.ts'
import { numbersNear, type Level } from './questions.ts'
import { dinoCard, four, nameOf, type Maker } from './quiz.ts'
import { THINGS, type Thing } from './things.ts'

const SIGNS: Thing[] = ['foot', 'egg', 'bone', 'fern', 'ammonite', 'fang']
const UNITS: Record<Level, string[]> = { easy: ['AB', 'AB', 'AAB', 'ABB'], normal: ['ABC', 'AAB', 'ABB', 'AABB'], hard: ['ABAC', 'AABC', 'ABCB', 'ABCD', 'ABBC'] }
/** ならび の きまり: which one is missing? */
export const row: Maker = (level, random) => {
  const unit = pick(UNITS[level], random), signs = shuffle(SIGNS, random), size = unit.length
  // Twice the whole pattern is there to see, before the gap or around it.
  const long = size * 2 + between(1, Math.min(size, size > 3 ? 2 : 3), random), gap = level === 'hard' ? between(size, long - 1, random) : long - 1
  const things = Array.from({ length: long }, (_, i) => signs['ABCD'.indexOf(unit[i % size])]), right = things[gap], used = new Set(things)
  const wrong = [...shuffle([...used].filter(t => t !== right), random), ...signs.filter(t => !used.has(t))].slice(0, 3), card = (thing: Thing) => ({ text: THINGS[thing], look: { thing } })
  return {
    genre: 'info', topic: 'info:row', key: `info:row:${things.join('-')}:${gap}`, scene: { kind: 'row', row: things, gap, unit: size }, ask: '？に はいるのは どれ？',
    ...four(card(right), wrong.map(card), random), hint: 'わくの なかが おなじ じゅんばんで くりかえして いるよ。',
  }
}

const STEPS: Record<Level, [step: number, least: number, most: number][]> = { easy: [[1, 1, 6]], normal: [[2, 1, 4], [-1, 6, 10], [1, 6, 12]], hard: [[2, 5, 9], [3, 1, 5], [-2, 10, 14], [-3, 14, 18]] }
/** かずの ならび: four nests that grow or shrink by the same number of eggs, and the fifth? */
export const grow: Maker = (level, random) => {
  const [step, least, most] = pick(STEPS[level], random), start = between(least, most, random), answer = start + step * 4, numbers = numbersNear(answer, random, 0)
  return {
    genre: 'info', topic: 'info:grow', key: `info:grow:${start}:${step}`, scene: { kind: 'grow', start, step }, ask: 'つぎは たまごが いくつ？',
    choices: numbers.map(n => ({ text: String(n) })), right: numbers.indexOf(answer), hint: `${Math.abs(step)}こずつ ${step > 0 ? 'ふえて' : 'へって'} いるよ。`,
  }
}

/** Metres from head to tail, as in the album, and tons. Clues never say anything a dinosaur fan knows to be wrong. */
export const LENGTH: Record<string, number> = { brachio: 22, spino: 15, trex: 12, para: 10, therizino: 10, tricera: 9, stego: 9, carno: 8, ankylo: 7, dilopho: 6, pachy: 4, raptor: 2 }
export const WEIGHT: Record<string, number> = { brachio: 40, trex: 8, tricera: 8, spino: 7, ankylo: 6, stego: 5, therizino: 5, para: 3, carno: 1.6, pachy: 0.45, dilopho: 0.4, raptor: 0.02 }
const RUNNERS = ['raptor', 'carno', 'trex', 'tricera', 'pachy', 'dilopho', 'para', 'stego', 'ankylo'], FAST = ['raptor', 'carno'], SLOW = ['tricera', 'stego', 'ankylo']
/** `turned`: told from the side of the smaller one */
export interface Clue { more: string; less: string; turned: boolean }
type About = 'size' | 'weight' | 'race'

/** From the first to the last, each clearly ahead of the next. */
const lineUp = (about: About, count: number, random: () => number): string[] => {
  if (about === 'race') return until(() => shuffle(RUNNERS, random).slice(0, count), ids => !ids.some((id, i) => SLOW.includes(id) && ids.slice(i).some(x => FAST.includes(x))))
  const list = about === 'size' ? LENGTH : WEIGHT
  return until(() => shuffle(Object.keys(list), random).slice(0, count).sort((x, y) => list[y] - list[x]), ids => ids.every((id, i) => !i || (about === 'size' ? list[ids[i - 1]] - list[id] >= 2 : list[ids[i - 1]] / list[id] >= 1.5)))
}
const ASKS: Record<About, { first: string; last: string; second: string; order: string; hint: string }> = {
  size: { first: 'いちばん おおきいのは だれ？', last: 'いちばん ちいさいのは だれ？', second: '2ばんめに おおきいのは だれ？', order: 'おおきい じゅんばんは どれ？', hint: 'ぼうの ながさで くらべよう。ながいほど おおきいよ。' },
  weight: { first: 'いちばん おもいのは だれ？', last: 'いちばん かるいのは だれ？', second: '2ばんめに おもいのは だれ？', order: 'おもい じゅんばんは どれ？', hint: 'ぼうの ながさで くらべよう。ながいほど おもいよ。' },
  race: { first: '1ばんに ゴールしたのは だれ？', last: 'さいごに ゴールしたのは だれ？', second: '2ばんに ゴールしたのは だれ？', order: 'ゴールした じゅんばんは どれ？', hint: 'ぼうが ながいほど はやく ゴールしたよ。' },
}
export const clueText = (about: About, { more, less, turned }: Clue) => {
  const [a, b] = turned ? [less, more] : [more, less]
  if (about === 'race') return `${nameOf(a)}は ${nameOf(b)}より ${turned ? 'あとに' : 'さきに'} ゴール`
  return `${nameOf(a)}は ${nameOf(b)}より ${about === 'size' ? (turned ? 'ちいさい' : 'おおきい') : turned ? 'かるい' : 'おもい'}`
}
const clues = (scales: boolean): Maker => (level, random) => {
  const about: About = scales ? 'weight' : pick(['size', 'race'], random), ids = lineUp(about, level === 'easy' ? 3 : 4, random), asks = ASKS[about]
  let list = ids.slice(1).map((less, i): Clue => ({ more: ids[i], less, turned: level === 'hard' && !scales && random() < 0.5 }))
  if (level === 'hard') list = shuffle(list, random)
  const base = { genre: 'info', topic: scales ? 'info:scale' : 'info:clues', scene: { kind: 'clues', about, ids, clues: list, scales }, hint: asks.hint } as const
  const key = `${base.topic}:${about}:${ids.join('-')}`
  if (level === 'easy') {
    const orders = shuffle([[0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]], random).slice(0, 3).map(o => o.map(i => ids[i])), card = (order: string[]) => ({ look: { order }, say: order.map(nameOf).join('、') })
    return { ...base, key, ask: asks.order, ...four(card(ids), orders.map(card), random) }
  }
  const at = pick(level === 'hard' ? [0, 1, 3] : [0, 3], random)
  return { ...base, key: `${key}:${at}`, ask: [asks.first, asks.second, '', asks.last][at], ...four(dinoCard(ids[at]), ids.filter((_, i) => i !== at).map(dinoCard), random) }
}

/** Meat only for those that eat meat in the album, berries only for those that eat plants. */
export const EATS = { meat: ['trex', 'carno', 'raptor', 'dilopho'], berry: ['tricera', 'stego', 'brachio', 'ankylo', 'para', 'therizino', 'pachy'], egg: SPECIES.map(s => s.id) }
/** グラフ よみとり */
export const graph: Maker = (level, random) => {
  const thing = pick(['egg', 'berry', 'meat'] as const, random), ids = shuffle(EATS[thing], random).slice(0, 4), most = { easy: 5, normal: 7, hard: 8 }[level]
  const counts = shuffle([1, 2, 3, 4, 5, 6, 7, 8].filter(n => n <= most), random).slice(0, 4), rows = ids.map((id, i): [string, number] => [id, counts[i]])
  const what = pick(level === 'easy' ? ['most', 'least'] : level === 'normal' ? ['most', 'least', 'sum', 'more'] : ['sum', 'more'], random), name = THINGS[thing]
  const base = { genre: 'info', topic: 'info:graph', key: `info:graph:${what}:${rows.flat().join('-')}` } as const
  if (what === 'most' || what === 'least') {
    const who = rows.reduce((x, y) => ((what === 'most' ? y[1] > x[1] : y[1] < x[1]) ? y : x))[0]
    return { ...base, scene: { kind: 'graph', thing, rows, of: ids }, ask: `${name}が いちばん ${what === 'most' ? 'おおい' : 'すくない'}のは だれ？`, ...four(dinoCard(who), ids.filter(id => id !== who).map(dinoCard), random), hint: 'かずを かいたよ。くらべて みよう。' }
  }
  const [a, b] = until(() => shuffle(rows, random).slice(0, 2).sort((x, y) => y[1] - x[1]), ([a, b]) => what === 'sum' || a[1] - b[1] > 1), answer = what === 'sum' ? a[1] + b[1] : a[1] - b[1], numbers = numbersNear(answer, random, 0)
  return {
    ...base, key: `${base.key}:${a[0]}-${b[0]}`, scene: { kind: 'graph', thing, rows, of: [a[0], b[0]] }, choices: numbers.map(n => ({ text: String(n) })), right: numbers.indexOf(answer),
    ask: what === 'sum' ? `${nameOf(a[0])}と ${nameOf(b[0])}の ${name}は あわせて いくつ？` : `${name}は ${nameOf(a[0])}が ${nameOf(b[0])}より いくつ おおい？`,
    hint: what === 'sum' ? `${a[1]}と ${b[1]}を あわせると いくつ？` : `${a[1]}と ${b[1]}の ちがいは いくつ？`,
  }
}

export const INFO: Maker[] = [row, clues(false), graph, grow, clues(true)]
