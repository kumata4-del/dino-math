import { between, shuffle } from './dice.ts'
import { INFO } from './info.ts'
import { KANJI, KANJIS } from './kanji.ts'
import { choicesFor, HOLES, keyOf, makeRound, poolFor, STAGES, type Level, type Question, type Random, type StageId } from './questions.ts'
import { GENRES, type Genre, type Maker, type Quiz } from './quiz.ts'
import { SEARCH } from './search.ts'
import { SPACE } from './space.ts'
import { GROUPS, OPPOSITES, WORDS } from './words.ts'

/** What a child can choose: one of the four stages of sums, another genre, or a bit of everything. */
export type Course = StageId | Exclude<Genre, 'calc'> | 'all'
export const COURSES: Course[] = [...STAGES, 'space', 'info', 'search', 'kanji', 'words', 'all']

const MAKERS: Record<Exclude<Genre, 'calc'>, Maker[]> = { space: SPACE, info: INFO, search: SEARCH, kanji: KANJIS, words: WORDS }

export function sumQuiz(sum: Question, random: Random): Quiz {
  const numbers = choicesFor(sum, random), key = keyOf(sum), { a, op, b, hole } = sum
  return {
    genre: 'calc', topic: key, key, scene: { kind: 'sum', sum }, ask: hole ? `なにに ${b}を たすと ${a + b}？` : `${a} ${op === '+' ? 'たす' : 'ひく'} ${b} は？`,
    choices: numbers.map(n => ({ text: String(n) })), right: numbers.indexOf(sum.answer), hint: '',
  }
}
/** Among other genres: a sum of stage 4 of this level, and now and then one with a hole. */
function anySum(level: Level, random: Random, recent: string[]): Question {
  const place = between(0, 4, random), pool = (place === 4 && level !== 'easy' ? HOLES : poolFor(4, level, place)).filter(q => !recent.includes(keyOf(q)))
  return pool[Math.floor(random() * pool.length)]
}

/** What became of the questions of one genre: solved in the end, `right` at the first try, `wrong` at least once. */
export interface Tally { solved: number; right: number; wrong: number }
/** How often a question goes wrong. Before there are many it is about a half, so that a new genre comes soon. */
const trouble = ({ right, wrong }: Tally) => (wrong + 1) / (right + wrong + 2)
/** Every genre once before any comes again, those that go wrong more often rather first. */
export function mixOf(tally: Record<Genre, Tally>, off: Genre[], count: number, random: Random, last?: Genre): Genre[] {
  const on = GENRES.filter(g => !off.includes(g)), out: Genre[] = []
  while (out.length < count) {
    // The larger the weight, the smaller the number that is drawn.
    const next = on.map(g => ({ g, at: -Math.log(1 - random()) / (0.25 + trouble(tally[g])) })).sort((x, y) => x.at - y.at).map(x => x.g)
    if (next.length > 1 && next[0] === (out.at(-1) ?? last)) next.push(next.shift()!)
    out.push(...next)
  }
  return out.slice(0, count)
}

const kindOf = (key: string) => key.split(':', 2).join(':')
/** The same kanji to be read and to be found is the same question. */
const plain = (key: string) => key.replace(/^kanji:\w+/, 'kanji')
/** The questions of one round. None comes twice, and none that was asked lately as long as there are others. */
export function makeQuizzes(course: Course, level: Level, count: number, random: Random, recent: string[], tally: Record<Genre, Tally>, off: Genre[], friends: string[] = []): Quiz[] {
  if (typeof course === 'number') return makeRound(course, level, count, random, recent).map(sum => sumQuiz(sum, random))
  const plan: Genre[] = course === 'all' ? mixOf(tally, off, count, random, recent.length ? genreOf(recent.at(-1)!) : undefined) : Array(count).fill(course)
  // The kinds of a genre take turns.
  const turns = Object.fromEntries(Object.entries(MAKERS).map(([genre, makers]) => [genre, shuffle(makers, random)])) as typeof MAKERS, seen: Partial<Record<Genre, number>> = {}, out: Quiz[] = []
  for (const genre of plan) {
    const used = [...recent, ...out.map(q => q.key)]
    if (genre === 'calc') {
      out.push(sumQuiz(anySum(level, random, used), random))
      continue
    }
    const before = used.map(plain), n = (seen[genre] = (seen[genre] ?? -1) + 1), kinds = turns[genre]
    let quiz = kinds[n % kinds.length](level, random, friends)
    // Nor does a new round begin with the kind of puzzle that was the last.
    for (let i = 0; i < 2 && !n && kindOf(quiz.key) === kindOf(used.at(-1) ?? ''); i++) kinds.push(kinds.shift()!), (quiz = kinds[0](level, random, friends))
    const make = kinds[n % kinds.length]
    // A small stock may be used up: then at least not one of this round, nor the last one asked.
    for (let i = 0; i < 300 && (i < 200 ? before : before.slice(Math.max(0, recent.length - 1))).includes(plain(quiz.key)); i++) quiz = make(level, random, friends)
    out.push(quiz)
  }
  return out
}

/** Kinds of puzzles that go into the list for parents as a whole. */
const PUZZLES = [
  'space:blocks', 'space:piece', 'space:sky', 'space:shade', 'space:island', 'space:mirror', 'info:row', 'info:grow', 'info:clues', 'info:scale', 'info:graph',
  'search:maze', 'search:vines', 'search:arrows', 'search:latin', 'search:pair', 'words:blank', 'words:chain', 'words:story',
] as const
export type Puzzle = (typeof PUZZLES)[number]
/** Everything that list can name: besides sums and puzzles also single kanji, words and groups. */
const TOPICS = new Set<string>([...PUZZLES, ...KANJI.map(k => `kanji:${k.char}`), ...OPPOSITES.flatMap(o => [o.more.word, o.less.word]).map(w => `words:opposite:${w}`), ...GROUPS.map(g => `words:group:${g.id}`)])
export const isTopic = (topic: string) => /^(\d{1,2}[+-]\d|\?\+\d=\d{1,2})$/.test(topic) || TOPICS.has(topic)
export const genreOf = (topic: string): Genre => (topic.includes(':') ? (topic.split(':')[0] as Genre) : 'calc')
