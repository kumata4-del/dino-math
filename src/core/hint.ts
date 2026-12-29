import type { Question } from './questions.ts'

/** One place in an egg box of ten: an egg of the first or second number, an egg that is not to be counted, one that is taken away, or nothing. */
export type Slot = 'first' | 'second' | 'known' | 'gone' | 'empty'
export interface Hint { boxes: Slot[][]; words: string }

const row = (...runs: [Slot, number][]): Slot[] => runs.flatMap(([slot, n]) => Array<Slot>(n).fill(slot))
const box = (...runs: [Slot, number][]): Slot[] => {
  const eggs = row(...runs)
  return [...eggs, ...row(['empty', 10 - eggs.length])]
}

/** The question as eggs to count. The eggs left are always as many as the answer, and tens stand out as a full box. */
export function hintFor({ a, op, b, hole }: Question): Hint {
  if (hole) return { boxes: [box(['known', b], ['first', a])], words: `${b}こ あるよ。${a + b}こに するには あと なんこ？` }
  if (op === '+') {
    if (a + b <= 10) return { boxes: [box(['first', a], ['second', b])], words: `${a}こと ${b}こ。ぜんぶで なんこ？` }
    const rest = a + b - 10
    return { boxes: [box(['first', a], ['second', 10 - a]), box(['second', rest])], words: `10こと あと ${rest}こ。ぜんぶで なんこ？` }
  }
  if (a <= 10) return { boxes: [box(['first', a - b], ['gone', b])], words: `${b}こ とると のこりは なんこ？` }
  return { boxes: [box(['first', 10 - b], ['gone', b]), box(['second', a - 10])], words: `10こから ${b}こ とるよ。のこりと ${a - 10}こを あわせて なんこ？` }
}
