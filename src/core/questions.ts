export type StageId = 1 | 2 | 3 | 4
export type Level = 'easy' | 'normal' | 'hard'
export type Random = () => number
export interface Question { a: number; op: '+' | '-'; b: number; answer: number }

export const STAGES: StageId[] = [1, 2, 3, 4]
export const keyOf = (q: Question) => `${q.a}${q.op}${q.b}`

const all = (op: Question['op'], fits: (a: number, b: number) => boolean): Question[] => {
  const out: Question[] = []
  for (let a = 1; a <= 18; a++) for (let b = 1; b <= 9; b++) if (fits(a, b)) out.push({ a, op, b, answer: op === '+' ? a + b : a - b })
  return out
}
/** たしざん up to 10, たしざん with a carry (11 to 18), ひきざん up to 10, ひきざん with a borrow (11 to 18, less one digit) */
export const SUMS = all('+', (a, b) => a + b <= 10)
export const CARRIES = all('+', (a, b) => a <= 9 && a + b > 10)
export const TAKES = all('-', (a, b) => a <= 10 && b < a)
export const BORROWS = all('-', (a, b) => a > 10 && a - 10 < b)

/** What the question at this place of a round is drawn from. */
export function poolFor(stage: StageId, level: Level, place: number): Question[] {
  if (stage === 1) return level === 'normal' ? SUMS : SUMS.filter(q => (level === 'easy' ? q.answer <= 5 : q.answer > 5))
  if (stage === 2) return level === 'normal' ? CARRIES : CARRIES.filter(q => (level === 'easy' ? q.answer <= 13 : q.answer >= 13))
  // A round starts within 10 and goes on to 20.
  if (stage === 3) return level === 'easy' || (level === 'normal' && place < 3) ? TAKES : BORROWS
  if (level === 'easy') return place % 2 ? TAKES : SUMS
  if (level === 'hard') return place % 2 ? BORROWS : CARRIES
  return [SUMS, TAKES, CARRIES, BORROWS][place % 4]
}

/** `count` questions, none twice, none that was asked lately, and never the same answer twice in a row, nor after the last question of the round before. */
export function makeRound(stage: StageId, level: Level, count: number, random: Random, recent: string[] = []): Question[] {
  const round: Question[] = [], before = [...SUMS, ...CARRIES, ...TAKES, ...BORROWS].find(q => keyOf(q) === recent.at(-1))
  for (let place = 0; place < count; place++) {
    const pool = poolFor(stage, level, place).filter(q => !round.includes(q))
    const last = (round.at(-1) ?? before)?.answer, other = pool.filter(q => q.answer !== last), fresh = other.filter(q => !recent.includes(keyOf(q)))
    const from = [fresh, other, pool].find(list => list.length)!
    round.push(from[Math.floor(random() * from.length)])
  }
  return round
}

/** Four numbers from small to large: the answer and three close to it. The answer is as often the first as the last. */
export function choicesFor(q: Question, random: Random): number[] {
  const draw = (list: number[], n: number) => {
    const left = list.slice(), out: number[] = []
    while (out.length < n) out.push(...left.splice(Math.floor(random() * Math.min(3, left.length)), 1))
    return out
  }
  const lower = [1, 2, 3, 4].map(d => q.answer - d).filter(n => n >= 0), higher = [1, 2, 3, 4].map(d => q.answer + d).filter(n => n <= 20)
  const below = Math.min(lower.length, Math.max(3 - higher.length, Math.floor(random() * 4)))
  return [...draw(lower, below), q.answer, ...draw(higher, 3 - below)].sort((x, y) => x - y)
}
