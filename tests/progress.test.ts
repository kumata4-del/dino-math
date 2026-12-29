import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bossFor, win } from '../src/core/battle.ts'
import { DRY, hatch, rareChance } from '../src/core/egg.ts'
import { keyOf, SUMS } from '../src/core/questions.ts'
import { asked, fresh, hardest, load, missed, read, solved, solvedToday, starsOf, store } from '../src/core/save.ts'
import { SPECIES } from '../src/dino/species.ts'

const q = SUMS[10], noon = new Date(2026, 11, 29, 12), dice = (seed: number) => () => (seed = (Math.imul(seed, 48271) >>> 0) % 2147483647) / 2147483647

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
  for (const { id } of SPECIES) for (let medals = 0; medals < 24; medals++) {
    const boss = bossFor(medals, id)
    for (const next of SPECIES) assert.notEqual(boss.name, bossFor(medals + 1, next.id).name, 'another enemy each time, even with another partner')
    assert.ok(boss.hp >= 5 && boss.hp <= 7 && boss.who !== id)
    assert.ok(boss.who === 'meteor' || SPECIES.some(s => s.id === boss.who), boss.who)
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
  missed(save, SUMS[3])
  missed(save, SUMS[3])
  solved(save, SUMS[3], 2, noon)
  missed(save, SUMS[4])
  solved(save, SUMS[4], 1, noon)
  assert.deepEqual([save.streak, save.best, hardest(save, 1), save.misses[hardest(save, 1)[0]]], [0, 2, [keyOf(SUMS[3])], 2])
  const next = new Date(2026, 11, 30, 0, 5)
  assert.equal(solvedToday(save, next), 0)
  solved(save, SUMS[4], 0, next)
  assert.deepEqual([solvedToday(save, next), save.solved, hardest(save, 9).length], [1, 5, 1], 'a right answer takes a miss away')
  assert.equal(solvedToday(save, new Date(2027, 0, 30, 12)), 0, 'the same day of another month')
  for (const sum of SUMS.slice(0, 20)) asked(save, sum)
  assert.deepEqual(save.recent, SUMS.slice(8, 20).map(keyOf), 'the last twelve, solved or not')
  assert.deepEqual([0, 1, 2, 3, 5, 6, 99].map(starsOf), [0, 1, 1, 2, 2, 3, 3])
})

test('a wrong answer counts at once, also when the child leaves without the right one, and only once', () => {
  const save = fresh(), key = keyOf(q)
  for (const sum of SUMS.slice(0, 10)) solved(save, sum, 0, noon)
  missed(save, q)
  assert.deepEqual([save.streak, save.best, hardest(save, 6), save.misses[key], save.solved], [0, 10, [key], 1, 10])
  missed(save, q)
  assert.equal(save.misses[key], 2)
  solved(save, q, 2, noon)
  assert.deepEqual([save.streak, save.misses[key], save.solved], [0, 2, 11], 'the right answer afterwards adds no miss')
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
  missed(save, q)
  solved(save, q, 1, noon)
  store(save)
  assert.deepEqual(load(), save)
  for (const text of [null, '', '{', '[]', '7', 'null', '{"dinos":7,"partner":{"id":"nobody"},"solved":"x","clears":[1],"misses":{"x":1}}', '{"partner":{"id":"stego","rare":true},"streak":-4,"solved":1e999}', '{"partner":{"id":"constructor"}}']) assert.deepEqual(read(text), fresh(), `${text}`)
  assert.deepEqual(read('{"dinos":{"stego":{"normal":0,"rare":1}},"partner":{"id":"stego","rare":false}}').partner, { id: 'stego', rare: true }, 'only the form that was hatched')
  Object.assign(globalThis, { localStorage: undefined })
  assert.deepEqual(load(), fresh())
  store(save)
})
