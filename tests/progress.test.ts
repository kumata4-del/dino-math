import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bossFor, win } from '../src/core/battle.ts'
import { DRY, hatch, rareChance } from '../src/core/egg.ts'
import { COURSES, makeQuizzes, sumQuiz, type Course } from '../src/core/course.ts'
import { SUMS as PLAIN } from '../src/core/questions.ts'
import { GENRES, type Quiz } from '../src/core/quiz.ts'
import { asked, fresh, hardest as worst, load, missed, read, solved, solvedToday, starsOf, store, type Save } from '../src/core/save.ts'
import { KINDS, SPECIES } from '../src/dino/species.ts'
import { dice } from './dice.ts'

const SUMS = PLAIN.map(q => sumQuiz(q, () => 0.5)), hardest = (save: Save, n: number) => worst(save, 'calc', n), q = SUMS[10], noon = new Date(2026, 11, 29, 12)

test('every egg brings a new species until all are there, then the missing colours', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const save = fresh(), random = dice(seed)
    save.streak = seed % 20
    for (let i = 1; i < SPECIES.length; i++) {
      save.shiny = Number(seed % 3 === 0)
      assert.deepEqual([hatch(save, random).isNew, Object.keys(save.dinos).length], [true, i + 1])
    }
    for (let i = 0; i < 200 && SPECIES.some(s => !save.dinos[s.id].rare || !save.dinos[s.id].normal); i++) hatch(save, random)
    assert.ok(SPECIES.every(s => save.dinos[s.id].normal && save.dinos[s.id].rare), 'all can be collected')
    assert.equal(hatch(save, random).isNew, false, 'an old friend')
  }
})

test('nothing comes twice while a colour of any dinosaur is missing: 27 eggs fill the album', () => {
  const fixed = [0, 0.3, 0.5, 0.99].map(x => () => x)
  for (const random of [...fixed, ...Array.from({ length: 300 }, (_, i) => dice(i + 1))]) for (const shiny of [0, 99]) {
    const save = fresh()
    save.shiny = shiny
    for (let i = 1; i <= 27; i++) assert.ok(hatch(save, random).isNew, `egg ${i}`)
    assert.ok(SPECIES.every(s => save.dinos[s.id].normal === 1 && save.dinos[s.id].rare === 1))
    assert.equal(hatch(save, random).isNew, false)
  }
})

test('rare colours come more often with a streak, with finished rounds, with a glittering egg, and for sure after six eggs without', () => {
  assert.equal(DRY, 6)
  // The numbers of SPEC.md: 6%, 1.2% for each answer up to 30%, 0.5% for each round up to 10%, 40%.
  const chances: [number, number, boolean, number, number][] = [[0, 0, false, 0, 60], [10, 0, false, 0, 180], [999, 0, false, 0, 300], [0, 0, false, 10, 110], [0, 0, false, 999, 160], [0, 0, true, 0, 460], [999, 0, true, 999, 800], [0, DRY, false, 0, 1000]]
  for (const [streak, dry, shiny, clears, want] of chances) assert.equal(Math.round(rareChance(streak, dry, shiny, clears) * 1000), want, `${streak} ${dry} ${shiny} ${clears}`)
  const save = fresh(), seen: boolean[] = []
  for (let i = 0; i <= DRY; i++) seen.push(hatch(save, () => 0.95).rare)
  assert.deepEqual(seen, [...Array(DRY).fill(false), true])
  assert.equal(save.dry, 0)
  const random = dice(3), many = fresh()
  let rare = 0
  for (let i = 0; i < 4000; i++) rare += Number(hatch(many, random).rare)
  assert.ok(rare > 4000 / (DRY + 1) && rare < 1400, `${rare}`)
})

test('a battle takes 5 to 7 answers, never against the own partner, and brings a medal and a glittering egg', () => {
  for (const { id } of KINDS) for (let medals = 0; medals < 24; medals++) {
    const boss = bossFor(medals, id)
    for (const next of KINDS) assert.notEqual(boss.name, bossFor(medals + 1, next.id).name, 'another enemy each time, even with another partner')
    assert.ok(boss.hp >= 5 && boss.hp <= 7 && boss.who !== id)
    assert.ok(boss.who === 'meteor' || KINDS.some(s => s.id === boss.who), boss.who)
  }
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(n => bossFor(n, 'trex').who), ['meteor', 'carno', 'ankylo', 'meteor', 'spino', 'ankylo'])
  const save = fresh()
  win(save)
  assert.deepEqual([save.medals, save.shiny], [1, 1])
  hatch(save, () => 0.4)
  assert.deepEqual([save.shiny, save.dry], [0, 0], 'the glittering egg is used up, and it held a rare one')
})

test('answers are counted: today, in all, in a row, and the hard ones', () => {
  const save = fresh()
  solved(save, q, 0, noon)
  solved(save, q, 0, noon)
  assert.deepEqual([save.solved, solvedToday(save, noon), save.streak, save.best, save.misses], [2, 2, 2, 2, {}])
  missed(save, SUMS[3], true)
  missed(save, SUMS[3], false)
  solved(save, SUMS[3], 2, noon)
  missed(save, SUMS[4], true)
  solved(save, SUMS[4], 1, noon)
  assert.deepEqual([save.streak, save.best, hardest(save, 1), save.misses[hardest(save, 1)[0]]], [0, 2, [SUMS[3].key], 2])
  const next = new Date(2026, 11, 30, 0, 5)
  assert.equal(solvedToday(save, next), 0)
  solved(save, SUMS[4], 0, next)
  assert.deepEqual([solvedToday(save, next), save.solved, hardest(save, 9).length], [1, 5, 1], 'a right answer takes a miss away')
  assert.equal(solvedToday(save, new Date(2027, 0, 30, 12)), 0, 'the same day of another month')
  for (const sum of SUMS.slice(0, 20)) asked(save, sum)
  assert.deepEqual(save.recent, SUMS.slice(8, 20).map(q => q.key), 'the last twelve, solved or not')
  assert.deepEqual([0, 1, 2, 3, 5, 6, 99].map(starsOf), [0, 1, 1, 2, 2, 3, 3])
})

test('a wrong answer counts at once, also when the child leaves without the right one, and only once', () => {
  const save = fresh(), { key } = q
  for (const sum of SUMS.slice(0, 10)) solved(save, sum, 0, noon)
  missed(save, q, true)
  assert.deepEqual([save.streak, save.best, hardest(save, 6), save.misses[key], save.solved], [0, 10, [key], 1, 10])
  missed(save, q, false)
  assert.equal(save.misses[key], 2)
  solved(save, q, 2, noon)
  assert.deepEqual([save.streak, save.misses[key], save.solved, save.tally.calc], [0, 2, 11, { solved: 11, right: 10, wrong: 1 }], 'the right answer afterwards adds no miss')
  solved(save, q, 0, noon)
  assert.deepEqual([save.streak, save.best, save.misses[key]], [1, 10, 1])
})

test('the collection survives a restart, and a broken save does not stop the game', () => {
  const shelf = new Map<string, string>()
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => shelf.get(k) ?? null, setItem: (k: string, v: string) => void shelf.set(k, v) } })
  const save = fresh()
  Object.assign(save, { muted: true, level: 'hard', timer: true, medals: 3, partner: { id: 'spino', rare: true } })
  save.dinos.spino = { normal: 0, rare: 2 }
  save.clears[3] = 4
  asked(save, q)
  missed(save, q, true)
  solved(save, q, 1, noon)
  store(save)
  assert.deepEqual(load(), save)
  for (const text of [null, '', '{', '[]', '7', 'null', '{"dinos":7,"partner":{"id":"nobody"},"solved":"x","clears":[1],"misses":{"x":1}}', '{"partner":{"id":"stego","rare":true},"streak":-4,"solved":1e999}', '{"partner":{"id":"constructor"}}']) assert.deepEqual(read(text), fresh(), `${text}`)
  assert.deepEqual(read('{"dinos":{"stego":{"normal":0,"rare":1}},"partner":{"id":"stego","rare":false}}').partner, { id: 'stego', rare: true }, 'only the form that was hatched')
  for (const level of ['easy', 'normal', 'hard'] as const) for (const timer of [false, true]) assert.deepEqual([read(JSON.stringify({ ...fresh(), level, timer })).level, read(JSON.stringify({ ...fresh(), level, timer })).timer], [level, timer])
  Object.assign(globalThis, { localStorage: undefined })
  assert.deepEqual(load(), fresh())
  store(save)
})

test('each genre keeps its own count of what was solved, at the first try or not, and its own list of what is hard', () => {
  const save = fresh(), random = dice(4), ask = (course: Course): Quiz => makeQuizzes(course, 'normal', 1, random, [], save.tally, [])[0]
  const kanji = ask('kanji'), maze = ask('search'), sum = ask(1)
  for (const [quiz, wrong] of [[kanji, 2], [maze, 1], [sum, 0]] as const) {
    for (let i = 0; i < wrong; i++) missed(save, quiz, !i)
    solved(save, quiz, wrong, noon)
  }
  assert.deepEqual([save.tally.kanji, save.tally.search, save.tally.calc, save.tally.space], [{ solved: 1, right: 0, wrong: 1 }, { solved: 1, right: 0, wrong: 1 }, { solved: 1, right: 1, wrong: 0 }, { solved: 0, right: 0, wrong: 0 }])
  assert.deepEqual(GENRES.map(g => worst(save, g, 5)), [[], [], [], [maze.topic], [kanji.topic], []])
  assert.deepEqual([save.solved, solvedToday(save, noon)], [3, 3])
  assert.deepEqual(read(JSON.stringify(save)), save, 'and it is there after a restart')
})

test('a save of the first version loses nothing: dinosaurs, partner, medals, stars, misses, settings', () => {
  // What version 1.0.0 (commit c4dbcf2) wrote, key by key.
  const old = {
    partner: { id: 'spino', rare: true }, dinos: { trex: { normal: 2, rare: 0 }, spino: { normal: 0, rare: 1 }, brachio: { normal: 1, rare: 1 } }, solved: 41, day: { date: '2026-12-29', solved: 7 }, clears: { 1: 3, 2: 1, 3: 0, 4: 6 },
    streak: 4, best: 12, misses: { '7+5': 3, '13-5': 2 }, recent: ['3+4', '7+5'], medals: 5, shiny: 2, dry: 3, muted: true, level: 'hard', timer: true,
  }
  const save = read(JSON.stringify(old))
  for (const key of Object.keys(old).filter(k => k !== 'clears') as (keyof typeof old)[]) assert.deepEqual(save[key], old[key], key)
  assert.deepEqual(save.clears, { ...Object.fromEntries(COURSES.map(c => [c, 0])), ...old.clears })
  assert.deepEqual([save.tally.calc, save.tally.kanji, save.off], [{ solved: 41, right: 0, wrong: 0 }, { solved: 0, right: 0, wrong: 0 }, []], 'all that was solved so far were sums, and nobody knows how many at the first try')
  assert.deepEqual(hardest(save, 6), ['7+5', '13-5'])
  // From then on it counts as before, and reading it again changes nothing.
  solved(save, q, 0, noon)
  assert.deepEqual([save.solved, save.tally.calc, save.streak], [42, { solved: 42, right: 1, wrong: 0 }, 5])
  assert.deepEqual(read(JSON.stringify(save)), save)
  // The game can be played with it, also the new genres.
  for (const course of COURSES) assert.equal(makeQuizzes(course, save.level, 5, dice(2), save.recent, save.tally, save.off).length, 5)
})

test('broken parts of the new fields fall back, and at least one genre stays on', () => {
  const odd = read('{"solved":3,"tally":{"calc":7,"kanji":{"right":"x","wrong":2}},"off":["kanji","nothing",4],"misses":{"kanji:x":2,"space:blocks":1,"words:opposite:ながい":1,"?+3=8":2,"constructor":1,"words:nothing":3}}')
  assert.deepEqual([odd.tally.calc, odd.tally.kanji, odd.off, odd.misses], [{ solved: 0, right: 0, wrong: 0 }, { solved: 0, right: 0, wrong: 2 }, ['kanji'], { 'space:blocks': 1, 'words:opposite:ながい': 1, '?+3=8': 2 }])
  assert.deepEqual(read(JSON.stringify({ off: GENRES })).off, [])
  assert.deepEqual(read('{"off":"calc","tally":[]}').off, [])
})
