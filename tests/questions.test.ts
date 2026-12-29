import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hintFor } from '../src/core/hint.ts'
import { BORROWS, CARRIES, choicesFor, HOLES, keyOf, makeRound, poolFor, STAGES, SUMS, TAKES, type Level, type Question } from '../src/core/questions.ts'
import { dice } from './dice.ts'

const LEVELS: Level[] = ['easy', 'normal', 'hard']
const EVERY = [...SUMS, ...CARRIES, ...TAKES, ...BORROWS, ...HOLES]

test('every question is right and in the range of its stage', () => {
  for (const q of EVERY) assert.equal(q.answer, q.hole ? q.a : q.op === '+' ? q.a + q.b : q.a - q.b, keyOf(q))
  assert.deepEqual(HOLES.map(q => [q.answer + q.b, keyOf(q)]), SUMS.map(q => [q.a + q.b, `?+${q.b}=${q.answer}`]))
  for (const q of [...SUMS, ...TAKES]) assert.ok(q.a >= 1 && q.b >= 1 && Math.max(q.a, q.answer) <= 10 && q.answer >= 1, keyOf(q))
  assert.deepEqual([SUMS, CARRIES, TAKES, BORROWS].map(p => p.length), [45, 36, 45, 36])
})

test('a carry really carries and a borrow really borrows', () => {
  for (const { a, b, answer } of CARRIES) assert.ok(a <= 9 && b <= 9 && (a % 10) + (b % 10) >= 10 && answer > 10 && answer <= 20, `${a}+${b}`)
  for (const { a, b, answer } of BORROWS) assert.ok(a > 10 && a <= 20 && b <= 9 && a % 10 < b % 10 && answer >= 1 && answer < 10, `${a}-${b}`)
  for (const { a, b } of SUMS) assert.ok(a + b <= 10)
})

test('each stage asks what it promises', () => {
  // The table of SPEC.md: the kind of sum, its smallest and its largest answer, for the 1st, 2nd, ... question.
  const table: Record<1 | 2 | 3 | 4, Record<Level, [Question[], number, number][]>> = {
    1: { easy: [[SUMS, 2, 5]], normal: [[SUMS, 2, 10]], hard: [[SUMS, 6, 10]] },
    2: { easy: [[CARRIES, 11, 13]], normal: [[CARRIES, 11, 18]], hard: [[CARRIES, 13, 18]] },
    3: { easy: [[TAKES, 1, 9]], normal: [[TAKES, 1, 9], [TAKES, 1, 9], [TAKES, 1, 9], [BORROWS, 2, 9], [BORROWS, 2, 9], [BORROWS, 2, 9], [BORROWS, 2, 9]], hard: [[BORROWS, 2, 9]] },
    4: { easy: [[SUMS, 2, 10], [TAKES, 1, 9]], normal: [[SUMS, 2, 10], [TAKES, 1, 9], [CARRIES, 11, 18], [BORROWS, 2, 9]], hard: [[CARRIES, 11, 18], [BORROWS, 2, 9], [HOLES, 1, 9]] },
  }
  for (const stage of STAGES) for (const level of LEVELS) for (let place = 0; place < 7; place++) {
    const row = table[stage][level], [kind, least, most] = row[place % row.length], pool = poolFor(stage, level, place), answers = pool.map(q => q.answer)
    assert.deepEqual(pool, kind.filter(q => q.answer >= least && q.answer <= most), `${stage} ${level} ${place}`)
    assert.deepEqual([Math.min(...answers), Math.max(...answers)], [least, most])
    assert.ok(pool.length >= 10)
  }
})

test('a round never repeats a question, avoids the last ones and does not give the same answer twice in a row', () => {
  const random = dice(5)
  for (let i = 0; i < 400; i++) for (const stage of STAGES) for (const level of LEVELS) {
    const recent = makeRound(stage, level, 5, random).map(keyOf), round = makeRound(stage, level, 7, random, recent), keys = round.map(keyOf)
    assert.equal(new Set(keys).size, 7)
    round.forEach((q, n) => n && assert.notEqual(q.answer, round[n - 1].answer))
    if (level === 'normal') assert.ok(!keys.some(k => recent.includes(k)), `${recent} / ${keys}`)
  }
})

test('the first sum of a round is never the one just asked, and has another answer, however short of sums the stage is', () => {
  // The case that was found: three easy rounds in a row, then a fourth.
  let recent: string[] = []
  for (let i = 0; i < 3; i++) recent = [...recent, ...makeRound(1, 'easy', 5, () => 0, recent).map(keyOf)].slice(-12)
  assert.notEqual(keyOf(makeRound(1, 'easy', 5, () => 0.3, recent)[0]), recent.at(-1))
  for (const stage of STAGES) for (const level of LEVELS) {
    const pool = poolFor(stage, level, 0)
    // With a short memory and with one that holds every sum of the stage, on every throw of the dice.
    for (const last of EVERY) for (const before of [[], pool.map(keyOf)]) for (let i = 0; i < pool.length; i++) {
      const [first] = makeRound(stage, level, 1, () => i / pool.length, [...before, keyOf(last)])
      assert.ok(first.answer !== last.answer, `${stage} ${level}: ${keyOf(first)} after ${keyOf(last)}`)
    }
  }
})

test('when a small stock of sums is used up, those come back that were asked longest ago', () => {
  const random = dice(8), pool = poolFor(1, 'easy', 0).map(keyOf), half = Math.ceil(pool.length / 2)
  for (let i = 0; i < 300; i++) {
    const [first] = makeRound(1, 'easy', 1, random, pool)
    assert.ok(pool.indexOf(keyOf(first)) < half + 1, `${keyOf(first)} of ${pool}`)
  }
})

test('four different choices close to the answer hold it, for answers of 3 to 17 in any place equally often', () => {
  const random = dice(11), places = new Map<number, number[]>()
  for (const q of EVERY) for (let i = 0; i < 400; i++) {
    const c = choicesFor(q, random)
    assert.equal(new Set(c).size, 4)
    assert.ok(c.includes(q.answer) && c.every(n => Number.isInteger(n) && n >= 0 && n <= 20), `${keyOf(q)}: ${c}`)
    assert.deepEqual(c, [...c].sort((x, y) => x - y))
    assert.ok(c.every(n => Math.abs(n - q.answer) <= 4), `${keyOf(q)}: ${c}`)
    if (!places.has(q.answer)) places.set(q.answer, [0, 0, 0, 0])
    places.get(q.answer)![c.indexOf(q.answer)]++
  }
  for (const [answer, place] of places) if (answer >= 3 && answer <= 17) {
    const total = place.reduce((x, y) => x + y)
    for (const n of place) assert.ok(n / total > 0.2 && n / total < 0.3, `${answer}: ${place}`)
  }
})

test('the eggs of a hint are as many as the answer, and ten make a full box', () => {
  const count = (q: Question, ...kinds: string[]) => hintFor(q).boxes.flat().filter(s => kinds.includes(s)).length
  for (const q of EVERY) {
    const { boxes, words } = hintFor(q)
    assert.ok(boxes.every(b => b.length === 10))
    assert.equal(count(q, 'first', 'second'), q.answer, keyOf(q))
    if (q.op === '+') assert.equal(count(q, 'first'), q.a)
    if (q.hole) assert.deepEqual([count(q, 'known'), count(q, 'empty')], [q.b, 10 - q.a - q.b])
    if (q.op === '-') assert.deepEqual([count(q, 'gone'), count(q, 'first', 'second', 'gone')], [q.b, q.a], keyOf(q))
    assert.equal(boxes.length, Math.max(q.a, q.answer) > 10 ? 2 : 1)
    if (boxes.length === 2) assert.ok(!boxes[0].includes('empty'), 'the first box is full')
    assert.ok(!words.includes(` ${q.answer}こ`) || [q.a, q.b, q.a + q.b - 10].includes(q.answer), `${keyOf(q)} gives the answer away: ${words}`)
  }
  const words = (a: number, op: '+' | '-', b: number) => hintFor(EVERY.find(q => keyOf(q) === `${a}${op}${b}`)!).words
  assert.equal(words(3, '+', 4), '3こと 4こ。ぜんぶで なんこ？')
  assert.equal(words(7, '+', 5), '10こと あと 2こ。ぜんぶで なんこ？')
  assert.equal(words(7, '-', 5), '5こ とると のこりは なんこ？')
  assert.equal(hintFor(HOLES.find(q => keyOf(q) === '?+3=8')!).words, '3こ あるよ。8こに するには あと なんこ？')
  assert.equal(words(14, '-', 8), '10こから 8こ とるよ。のこりと 4こを あわせて なんこ？')
})
