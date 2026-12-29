import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COURSES, genreOf, isTopic, makeQuizzes, mixOf, type Tally } from '../src/core/course.ts'
import { clueText, EATS, LENGTH, WEIGHT } from '../src/core/info.ts'
import type { Level } from '../src/core/questions.ts'
import { GENRES, nameOf, type Choice, type Genre, type Quiz, type Scene } from '../src/core/quiz.ts'
import { ISLE, STEPS, TALL } from '../src/core/search.ts'
import { ALIKE, SHAPES, type Grid } from '../src/core/space.ts'
import { THINGS, type Thing } from '../src/core/things.ts'
import { SPECIES } from '../src/dino/species.ts'
import { dice } from './dice.ts'

const LEVELS: Level[] = ['easy', 'normal', 'hard'], NONE = Object.fromEntries(GENRES.map(g => [g, { solved: 0, right: 0, wrong: 0 }])) as Record<Genre, Tally>
type Kind = Scene['kind']
/** Many questions of every kind on every level, always the same ones. */
const MANY = LEVELS.flatMap((level, i) => {
  const random = dice(77 + i)
  return COURSES.filter(c => typeof c === 'string' && c !== 'all').flatMap(course => Array.from({ length: 260 }, () => makeQuizzes(course, level, 7, random, [], NONE, [])).flat()).map(q => ({ ...q, level }))
})
const of = <K extends Kind>(...kinds: K[]) => {
  const list = MANY.filter(q => (kinds as Kind[]).includes(q.scene.kind)) as (Quiz & { level: Level; scene: Extract<Scene, { kind: K }> })[]
  assert.ok(list.length > 200, `${kinds}: only ${list.length}`)
  return list
}
/** Solves a question without looking at `right`: exactly one choice may fit, and it has to be the one that is kept as right. */
function only(q: Quiz, fits: (c: Choice) => boolean) {
  const good = q.choices.flatMap((c, i) => (fits(c) ? [i] : []))
  assert.deepEqual(good, [q.right], `${q.key}: ${q.ask} ${JSON.stringify(q.choices)}`)
}
const shapeKey = (g: Grid) => g.map(r => r.join('')).join('/')
const turn = (g: Grid): Grid => g[0].map((_, x) => g.map(row => row[x]).reverse())
const turns = (g: Grid) => [g, turn(g), turn(turn(g)), turn(turn(turn(g)))]
const every = (g: Grid) => [...turns(g), ...turns(g.map(r => [...r].reverse()))].map(shapeKey)
const sum = (g: Grid) => g.flat().reduce((x, y) => x + y)
const idOf = (c: Choice) => (c.look as { dino: string }).dino

test('every question has four different choices, one of them right, and texts without kanji outside of かんじ', () => {
  const kana = /^[ぁ-んァ-ヶー0-9 　、。！？「」（）]+$/
  for (const q of MANY) {
    assert.equal(q.choices.length, 4)
    assert.equal(new Set(q.choices.map(c => JSON.stringify([c.text, c.look]))).size, 4, q.key)
    assert.ok(q.choices.every(c => c.text || c.say || c.look), q.key)
    assert.ok(q.hint, `${q.key}: a child that is stuck gets no words`)
    assert.ok(q.right >= 0 && q.right < 4 && genreOf(q.topic) === q.genre && isTopic(q.topic), q.topic)
    if (q.genre === 'kanji') continue
    for (const text of [q.ask, q.hint, ...q.choices.flatMap(c => [c.text, c.say])]) if (text) assert.match(text, kana, q.key)
  }
})

test('sums: the card with the answer is the right one, in all four stages and among other genres', () => {
  const random = dice(44)
  let n = 0
  for (const level of LEVELS) for (const course of [1, 2, 3, 4, 'all'] as const) for (let i = 0; i < 150; i++) for (const q of makeQuizzes(course, level, 7, random, [], NONE, [])) if (q.scene.kind === 'sum') {
    const { a, op, b, hole } = q.scene.sum
    only(q, c => (hole ? Number(c.text) + b === a + b : Number(c.text) === (op === '+' ? a + b : a - b)))
    n++
  }
  assert.ok(n > 10000)
})

test('the right answer is in every place about equally often', () => {
  const places = new Map<string, number[]>()
  for (const q of MANY) if (!/^\d+$/.test(q.choices[0].text ?? '')) (places.get(q.scene.kind) ?? places.set(q.scene.kind, [0, 0, 0, 0]).get(q.scene.kind)!)[q.right]++
  for (const [kind, p] of places) for (const n of p) assert.ok(n / p.reduce((x, y) => x + y) > 0.17, `${kind}: ${p}`)
})

/**
 * What is seen of a pile from the front corner. A line of sight meets the ground in the square (gx, gy), in its right or its left half,
 * and rises by one for each step to the front. Here are the columns it goes through, from the front: which one, how high the line is
 * where it comes in and where it goes out, and the side it goes out by.
 */
const LINES = (deep: number, wide: number) => {
  const lines: { at: number; low: number; high: number; side: string }[][] = []
  for (let gy = -3; gy < deep; gy++) for (let gx = -3; gx < wide; gx++) for (const [u, v] of [[0.7, 0.3], [0.3, 0.7]]) {
    const cuts = [0, ...[1, 2, 3].flatMap(k => [k - u, k - v]), 3].sort((x, y) => x - y)
    lines.push(cuts.slice(1).map((high, i) => {
      const low = cuts[i], x = Math.floor(gx + u + (low + high) / 2), y = Math.floor(gy + v + (low + high) / 2)
      return { at: x >= 0 && x < wide && y >= 0 && y < deep ? y * wide + x : -1, low, high, side: Math.abs((high + u) % 1) < 1e-9 || Math.abs(((high + u) % 1) - 1) < 1e-9 ? 'r' : 'l' }
    }).reverse())
  }
  return lines
}
const seen = (lines: ReturnType<typeof LINES>, h: number[]) => {
  let out = ''
  for (const line of lines) {
    // The first column that is higher than the line hides all behind it: seen from above if it ends inside of it, else from the side.
    const hit = line.find(s => s.at >= 0 && h[s.at] > s.low)
    out += !hit ? (line.at(-1)!.at >= 0 ? 'f' : '.') : h[hit.at] <= hit.high ? 't' : hit.side
  }
  return out
}
test('blocks and views from above: whoever sees the pile can only come to one answer, of all piles there are', () => {
  for (const [deep, wide, tall] of [[2, 2, 2], [2, 3, 3], [3, 3, 3]]) {
    const lines = LINES(deep, wide), size = deep * wide, asked = of('blocks', 'sky').filter(q => q.scene.heights.length === deep && q.scene.heights[0].length === wide)
    assert.ok(asked.length > 100)
    const all = new Map<string, { counts: Set<number>; bases: Set<string> }>(asked.map(q => [seen(lines, q.scene.heights.flat()), { counts: new Set(), bases: new Set() }])), h = Array<number>(size).fill(0)
    for (let n = 0; n < (tall + 1) ** size; n++) {
      const same = all.get(seen(lines, h))
      if (same) same.counts.add(h.reduce((x, y) => x + y)), same.bases.add(h.map(v => Math.min(1, v)).join(''))
      for (let i = 0; i < size && ++h[i] > tall; i++) h[i] = 0
    }
    for (const q of asked) {
      const { heights } = q.scene, { counts, bases } = all.get(seen(lines, heights.flat()))!, base = heights.map(r => r.map(v => Math.min(1, v)))
      assert.deepEqual([[...counts], [...bases]], [[sum(heights)], [base.flat().join('')]], `${q.key} could be another pile`)
      if (q.scene.kind === 'blocks') {
        assert.ok(sum(heights) >= 3 && sum(heights) <= 12)
        only(q, c => c.text === String(sum(heights)))
      } else {
        only(q, c => every((c.look as { map: Grid }).map).includes(shapeKey(base)))
        assert.equal(shapeKey((q.choices[q.right].look as { map: Grid }).map), shapeKey(base), 'and it lies the same way')
      }
    }
  }
  // Nor does one tower look like the top of another one in front of it.
  for (const { key, scene: { heights: h } } of of('blocks', 'sky')) for (let y = 0; y + 1 < h.length; y++) for (let x = 0; x + 1 < h[0].length; x++) assert.ok(Math.min(h[y][x], h[y + 1][x + 1]) <= Math.max(h[y][x + 1], h[y + 1][x]), `${key}: only corners touch`)
  // The eye itself: one block behind a pile of two is hidden, beside it not.
  const two = LINES(2, 2)
  assert.equal(seen(two, [1, 0, 0, 2]), seen(two, [0, 0, 0, 2]))
  assert.notEqual(seen(two, [0, 1, 0, 2]), seen(two, [0, 0, 0, 2]))
})

test('one map shows the island, also for a child who turns it', () => {
  type Spots = { thing: string; x: number; y: number }[]
  const key = (s: Spots) => s.map(t => `${t.thing}${t.x}${t.y}`).sort().join(), round = (s: Spots) => s.map(t => ({ ...t, x: 2 - t.y, y: t.x }))
  for (const q of of('island')) {
    const spots = q.scene.spots as Spots
    only(q, c => {
      const map = (c.look as { spots: Spots }).spots
      return [map, round(map), round(round(map)), round(round(round(map)))].some(m => key(m) === key(spots))
    })
    assert.equal(key((q.choices[q.right].look as { spots: Spots }).spots), key(spots))
    for (const { thing, x, y } of spots.slice(0, 2)) assert.ok(q.hint.includes(`${THINGS[thing as Thing]}は ${x === 1 && y === 1 ? 'ちょうど' : `${['ひだり', 'まんなか', 'みぎ'][x]}の`} ${['おく', 'まんなか', 'てまえ'][y]}。`), `${q.key}: ${q.hint}`)
    assert.ok(spots.every(a => spots.every(b => a === b || a.x !== b.x || Math.abs(a.y - b.y) > 1)), 'nothing hides behind something else')
  }
})

test('one piece fits the hole when it is turned, and no other even when it is flipped', () => {
  const names = Object.values(SHAPES)
  assert.equal(new Set(names.map(s => every(s).sort()[0])).size, names.length, 'no shape is there twice')
  for (const q of of('piece')) {
    const { hole } = q.scene, shape = (c: Choice) => (c.look as { shape: Grid }).shape
    only(q, c => turns(shape(c)).map(shapeKey).includes(shapeKey(hole)))
    only(q, c => every(shape(c)).includes(shapeKey(hole)))
    if (q.level === 'easy') assert.equal(shapeKey(shape(q.choices[q.right])), shapeKey(hole)), assert.ok(q.hint.includes(`${sum(hole)}つ`))
    assert.equal(q.scene.turn, q.level !== 'easy')
  }
})

test('one shadow belongs to the animal, and no two look alike', () => {
  assert.deepEqual(ALIKE.flat().sort(), SPECIES.map(s => s.id).sort())
  for (const q of of('shade')) {
    only(q, c => idOf(c) === (q.scene as { dino: string }).dino)
    assert.equal(new Set(q.choices.map(c => ALIKE.findIndex(row => row.includes(idOf(c))))).size, 4)
  }
})

test('a lake turns a picture upside down, a mirror at its side turns it round', () => {
  for (const q of of('mirror')) {
    const { lake, flip, dino } = q.scene
    assert.deepEqual([q.ask.includes('みずうみ'), q.ask.includes('こおり'), q.hint.includes('うえと した'), q.hint.includes('みぎと ひだり')], [lake, !lake, lake, !lake])
    only(q, c => {
      const look = c.look as { dino: string; flip: boolean; over: boolean }
      return look.dino === dino && look.over === lake && look.flip === (lake ? flip : !flip)
    })
  }
})

test('a pattern goes on in one way only', () => {
  for (const q of of('row')) {
    const { row, gap, unit } = q.scene, shown = row.map((t, i) => (i === gap ? null : t)), guesses = new Set<string>()
    for (let p = 1; p <= row.length / 2; p++) if (shown.every((t, i) => !t || !shown[i + p] || t === shown[i + p])) for (const i of [gap - p, gap + p]) if (shown[i]) guesses.add(shown[i])
    assert.equal(guesses.size, 1, `${q.key}: ${[...guesses]}`)
    only(q, c => guesses.has((c.look as { thing: string }).thing))
    assert.ok(row.length >= unit * 2 + 1 && row.length <= 10, q.key)
  }
  for (const q of of('grow')) {
    const { start, step } = q.scene, nests = [0, 1, 2, 3].map(i => start + i * step)
    assert.ok(nests.every(n => n >= 1 && n <= 20))
    only(q, c => Number(c.text) === nests[3] + (nests[3] - nests[2]))
    assert.ok(Number(q.choices[q.right].text) >= 1)
    assert.equal(q.hint, `${Math.abs(step)}こずつ ${nests[3] > nests[2] ? 'ふえて' : 'へって'} いるよ。`)
  }
})

const orders = <T>(list: T[]): T[][] => (list.length < 2 ? [list] : list.flatMap((x, i) => orders(list.filter((_, j) => j !== i)).map(rest => [x, ...rest])))
test('clues lead to one answer, and never against what the album says', () => {
  for (const [id, metres] of Object.entries(LENGTH)) {
    const said = /(\d+)メートル/.exec(SPECIES.find(s => s.id === id)!.size)?.[1]
    if (said) assert.equal(metres, Number(said), id)
  }
  const words = { size: ['おおきい', 'ちいさい'], weight: ['おもい', 'かるい'], race: ['さきに ゴール', 'あとに ゴール'] }, fast = ['raptor', 'carno'], slow = ['tricera', 'stego', 'ankylo']
  // The album says it of all but one, and that one is the longest there ever was. It has no weights: these are in order.
  assert.deepEqual(Object.keys(LENGTH).filter(id => !SPECIES.find(s => s.id === id)!.size.includes('メートル')), ['brachio'])
  assert.equal(LENGTH.brachio, Math.max(...Object.values(LENGTH)))
  assert.deepEqual(Object.keys(WEIGHT).sort((x, y) => WEIGHT[y] - WEIGHT[x]), ['brachio', 'trex', 'tricera', 'spino', 'ankylo', 'stego', 'therizino', 'para', 'carno', 'pachy', 'dilopho', 'raptor'])
  for (const q of of('clues')) {
    // Solved from the sentences that the child reads.
    const { ids, clues, about } = q.scene, told = clues.map(c => /^(\S+)は (\S+)より (.+)$/.exec(clueText(about, c))!.slice(1)), fits = orders([...ids].sort()).filter(o => told.every(([a, b, word]) => {
      const at = [a, b].map(name => o.findIndex(id => nameOf(id) === name)), way = words[about].indexOf(word)
      assert.ok(way >= 0 && at[0] >= 0 && at[1] >= 0, word)
      return way ? at[0] > at[1] : at[0] < at[1]
    }))
    assert.equal(fits.length, 1, q.key)
    assert.deepEqual(fits[0], ids)
    const [line] = fits, look = (c: Choice) => c.look as { order: string[] }
    if (about !== 'race') for (const [i, id] of line.entries()) if (i) assert.ok(about === 'size' ? LENGTH[line[i - 1]] - LENGTH[id] >= 2 : WEIGHT[line[i - 1]] / WEIGHT[id] >= 1.5, `${q.key}: too close`)
    if (about === 'race') assert.ok(!line.some((id, i) => slow.includes(id) && line.slice(i).some(x => fast.includes(x))), `${q.key}: the album says who is fast`)
    else for (const [i, id] of line.entries()) if (i) assert.ok(about === 'size' ? LENGTH[line[i - 1]] > LENGTH[id] : WEIGHT[line[i - 1]] > WEIGHT[id], `${q.key}: a fan would object`)
    if (q.level === 'easy') only(q, c => look(c).order.join() === line.join())
    else {
      const at = q.ask.includes('2ばん') ? 1 : /ちいさい|かるい|さいご/.test(q.ask) ? 3 : 0
      assert.ok(at === 1 || at === 3 || q.ask.includes(words[about][0]) || q.ask.includes('1ばんに ゴール'), q.ask)
      only(q, c => idOf(c) === line[at])
    }
  }
})

test('graphs: the most, the least, together, and how many more', () => {
  const food = (id: string) => SPECIES.find(s => s.id === id)!.food
  assert.ok(EATS.meat.every(id => food(id) === 'おにく') && EATS.berry.every(id => /はっぱ|きのみ/.test(food(id))))
  for (const q of of('graph')) {
    const { rows, of: asked, thing } = q.scene, counts = rows.map(r => r[1]), n = (id: string) => rows.find(r => r[0] === id)![1]
    assert.equal(new Set(counts).size, 4)
    assert.ok(counts.every(c => c >= 1 && c <= 8))
    if (thing !== 'egg') assert.ok(rows.every(r => EATS[thing as 'meat' | 'berry'].includes(r[0])))
    if (q.ask.includes('いちばん')) only(q, c => n(idOf(c)) === (q.ask.includes('おおい') ? Math.max(...counts) : Math.min(...counts)))
    else {
      const [a, b] = asked
      assert.ok(q.ask.indexOf(nameOf(a)) >= 0 && q.ask.indexOf(nameOf(a)) < q.ask.indexOf(nameOf(b)), q.ask)
      only(q, c => Number(c.text) === (q.ask.includes('あわせて') ? n(a) + n(b) : n(a) - n(b)))
      assert.equal(q.hint, q.ask.includes('あわせて') ? `${n(a)}と ${n(b)}を あわせると いくつ？` : `${n(a)}と ${n(b)}の ちがいは いくつ？`)
      assert.ok(q.ask.includes('あわせて') || n(a) - n(b) > 1)
    }
  }
})

test('maze: one treat can be reached, and the footprints lead to it', () => {
  for (const q of of('maze')) {
    const { wide, start, roads, goals, path } = q.scene, key = (c: number[]) => c.join(), open = new Set([key([0, start])])
    for (let grew = true; grew; ) {
      grew = false
      for (const { from, to, block } of roads) if (!block && open.has(key(from)) !== open.has(key(to))) open.add(key(from)).add(key(to)), (grew = true)
    }
    const reached = goals.filter((_, y) => open.has(key([wide, y])))
    assert.equal(reached.length, 1, q.key)
    only(q, c => reached.includes((c.look as { thing: (typeof goals)[0] }).thing))
    path.forEach((cell, i) => assert.ok(i ? roads.some(r => !r.block && [key(r.from), key(r.to)].sort().join('|') === [key(cell), key(path[i - 1])].sort().join('|')) : key(cell) === key([0, start]), `${q.key}: step ${i}`))
    assert.equal(goals[path.at(-1)![1]], reached[0])
    assert.ok(roads.every(r => Math.abs(r.from[0] - r.to[0]) + Math.abs(r.from[1] - r.to[1]) === 1))
    // Without the volcanoes and the rivers there is a road to each treat.
    assert.equal(roads.length, wide * TALL + TALL - 1)
    // One has to follow the roads: it is not all to be seen beside the treats.
    assert.ok(roads.some(r => r.block && r.to[0] < wide), q.key)
    // A river stops nobody who flies or swims, and the album says who does.
    const { stance, skill } = SPECIES.find(s => s.id === q.scene.dino)!
    assert.ok(['biped', 'quad'].includes(stance) && !skill.includes('およ'), q.scene.dino)
  }
})

test('arrows end at one animal and pass no other', () => {
  for (const q of of('arrows')) {
    const { start, steps, dinos } = q.scene
    let [x, y] = start
    const met: string[] = []
    for (const s of steps) {
      ;[x, y] = [x + STEPS[s][0], y + STEPS[s][1]]
      assert.ok(x >= 0 && x < ISLE && y >= 0 && y < TALL, q.key)
      met.push(...dinos.filter(d => d[1] === x && d[2] === y).map(d => d[0]))
    }
    assert.equal(met.length, 1)
    assert.ok(dinos.some(d => d[0] === met[0] && d[1] === x && d[2] === y), 'at the last step')
    assert.equal(new Set([start.join(), ...dinos.map(d => `${d[1]},${d[2]}`)]).size, 5)
    only(q, c => idOf(c) === met[0])
  }
})

test('vines: down and over every rung', () => {
  for (const q of of('vines')) {
    const { rungs, start, ids, goals } = q.scene
    let x = start
    for (const row of rungs) {
      assert.ok(row.every(r => r >= 0 && r < 3 && !row.includes(r + 1)), 'rungs do not touch')
      const over = row.find(r => r === x || r + 1 === x)
      if (over !== undefined) x = over === x ? x + 1 : x - 1
    }
    assert.ok(q.ask.startsWith(`${nameOf(ids[start])}の つる`))
    only(q, c => (c.look as { thing: string }).thing === goals[x])
  }
})

test('one pair of nests makes the sum', () => {
  for (const q of of('pair')) {
    const { sum, pairs } = q.scene
    assert.ok(q.ask.includes(`${sum}こ`) && pairs.every(p => p.every(n => n >= 1 && n <= 9)))
    only(q, c => c.text!.split('と ').map(Number).reduce((x, y) => x + y) === sum)
    assert.deepEqual(pairs.map(p => p.join('と ')), q.choices.map(c => c.text))
  }
})

test('the little square: every way to fill it has the same animal at the question mark', () => {
  for (const q of of('latin')) {
    const { marks, cells, at } = q.scene, n = marks.length, found = new Set<string>()
    const fill = (i: number, grid: (string | null)[][]): void => {
      if (i === n * n) return void found.add(grid[at[1]][at[0]]!)
      const y = Math.floor(i / n), x = i % n
      for (const m of grid[y][x] ? [grid[y][x]] : marks) {
        if (grid[y].some((c, u) => u !== x && c === m) || grid.some((r, v) => v !== y && r[x] === m)) continue
        const next = grid.map(r => [...r])
        next[y][x] = m
        fill(i + 1, next)
      }
    }
    fill(0, cells)
    assert.equal(found.size, 1, q.key)
    assert.ok(n === 3 || q.level === 'hard')
    only(q, c => found.has(idOf(c)))
  }
})

test('nothing that belongs to a level is missing', () => {
  /** How many of these questions there are, on each level. */
  const count = <K extends Kind>(kind: K, is: (q: Quiz & { scene: Extract<Scene, { kind: K }> }) => boolean) => LEVELS.map(level => of(kind).filter(q => q.level === level && is(q)).length)
  const often = (what: string, numbers: number[], ...want: boolean[]) => assert.deepEqual(numbers.map(n => n > 9), want, `${what}: ${numbers}`)
  const pattern = (q: { scene: { row: string[]; unit: number } }) => {
    const unit = q.scene.row.slice(0, q.scene.unit), signs = [...new Set(unit)]
    return unit.map(t => 'ABCD'[signs.indexOf(t)]).join('')
  }
  for (const [p, ...on] of [['AB', true, false, false], ['AAB', true, true, false], ['ABB', true, true, false], ['ABC', false, true, false], ['AABB', false, true, false], ['ABAC', false, false, true], ['ABCD', false, false, true]] as const) often(p, count('row', q => pattern(q) === p), ...on)
  often('a gap in the middle', count('row', q => q.scene.gap < q.scene.row.length - 1), false, false, true)
  often('growing nests', count('grow', q => q.scene.step > 0), true, true, true)
  often('shrinking nests', count('grow', q => q.scene.step < 0), false, true, true)
  often('scales', count('clues', q => q.scene.scales), true, true, true)
  for (const about of ['size', 'race']) often(about, count('clues', q => q.scene.about === about), true, true, true)
  often('told the other way round', count('clues', q => q.scene.clues.some(c => c.turned)), false, false, true)
  for (const [word, ...on] of [['おおい', true, true, true], ['すくない', true, true, false], ['あわせて', false, true, true], ['いくつ おおい', false, true, true]] as const) often(word, count('graph', q => q.ask.includes(word)), ...on)
  for (const thing of ['egg', 'berry', 'meat']) often(thing, count('graph', q => q.scene.thing === thing), true, true, true)
  // A block that is hidden under another one, and piles of three.
  often('two blocks high', count('blocks', q => Math.max(...q.scene.heights.flat()) > 1), true, true, true)
  often('three blocks high', count('blocks', q => Math.max(...q.scene.heights.flat()) > 2), false, true, true)
  often('a lake', count('mirror', q => q.scene.lake), true, true, true)
  often('a wall of ice', count('mirror', q => !q.scene.lake), true, true, true)
  often('a piece that has to be turned', count('piece', q => shapeKey((q.choices[q.right].look as { shape: Grid }).shape) !== shapeKey(q.scene.hole)), false, true, true)
  often('a turned shadow', count('shade', q => q.scene.turn && Boolean((q.choices[q.right].look as { turn: number }).turn)), false, true, true)
  for (const block of ['volcano', 'river']) often(block, count('maze', q => q.scene.roads.some(r => r.block === block)), true, true, true)
  often('ten eggs', count('pair', q => q.scene.sum === 10), false, true, false)
  often('more than ten eggs', count('pair', q => q.scene.sum > 10), false, false, true)
  often('sixteen places', count('latin', q => q.scene.marks.length === 4), false, false, true)
  for (const word of ['はずれ', 'なかまは']) often(word, count('group', q => q.ask.includes(word)), true, true, true)
  // Kanji that look alike stand side by side.
  for (const [n, ...on] of [[1, false, true, true], [2, false, false, true]] as const) often(`${n} like 大 and 犬`, count('find', q => q.choices.filter(c => q.scene.word.like.includes(c.text!)).length >= n), ...on)
  // A bit of everything also has the four kinds of sums, and sums with a hole.
  const random = dice(5), sums = LEVELS.map(level => Array.from({ length: 400 }, () => makeQuizzes('all', level, 6, random, [], NONE, []).find(q => q.genre === 'calc')!.key))
  often('holes', sums.map(keys => keys.filter(k => k.startsWith('?')).length), false, true, true)
  for (const [what, is] of [['plus', /^\d\+/], ['minus', /-/]] as const) often(what, sums.map(keys => keys.filter(k => is.test(k)).length), true, true, true)
})

test('each level is as hard as SPEC.md says', () => {
  /** The least and the most of something, on each level. */
  const range = <K extends Kind>(kind: K, count: (scene: Extract<Scene, { kind: K }>) => number) => LEVELS.map(level => {
    const all = of(kind).filter(q => q.level === level).map(q => count(q.scene))
    return [Math.min(...all), Math.max(...all)]
  })
  assert.deepEqual(range('blocks', s => sum(s.heights)), [[3, 6], [5, 9], [8, 12]])
  assert.deepEqual(range('blocks', s => Math.max(...s.heights.flat())), [[2, 2], [2, 3], [2, 3]])
  assert.deepEqual(range('sky', s => s.heights.flat().length), [[6, 6], [9, 9], [9, 9]])
  assert.deepEqual(range('sky', s => Math.max(...s.heights.flat())), [[2, 2], [2, 2], [2, 3]])
  assert.deepEqual(range('island', s => s.spots.length), [[2, 2], [3, 3], [4, 4]])
  assert.deepEqual(range('piece', s => sum(s.hole)), [[3, 4], [4, 5], [5, 5]])
  assert.deepEqual(range('row', s => s.unit), [[2, 3], [3, 4], [4, 4]])
  assert.deepEqual(range('grow', s => Math.abs(s.step)), [[1, 1], [1, 2], [2, 3]])
  assert.deepEqual(range('clues', s => s.ids.length), [[3, 3], [4, 4], [4, 4]])
  assert.deepEqual(range('graph', s => Math.max(...s.rows.map(r => r[1]))).map(r => r[1]), [5, 7, 8])
  assert.deepEqual(range('maze', s => s.wide), [[3, 3], [4, 4], [5, 5]])
  assert.deepEqual(range('arrows', s => s.steps.length), [[3, 3], [4, 4], [6, 6]])
  assert.deepEqual(range('vines', s => s.rungs.length), [[4, 4], [6, 6], [8, 8]])
  assert.deepEqual(range('pair', s => s.sum), [[5, 8], [10, 10], [11, 15]])
  assert.deepEqual(range('latin', s => s.cells.flat().filter(c => !c).length), [[1, 1], [3, 3], [5, 5]])
  assert.deepEqual(range('chain', s => s.words.length), [[2, 2], [2, 2], [3, 3]])
})

test('a new round begins with another genre and another kind of puzzle than the last one ended with', () => {
  const random = dice(12)
  for (let i = 0; i < 300; i++) for (const course of ['all', 'space', 'info', 'search', 'kanji', 'words'] as const) {
    const recent = makeQuizzes(course, 'normal', 5, random, [], NONE, []).map(q => q.key), [first] = makeQuizzes(course, 'normal', 1, random, recent, NONE, [])
    if (course === 'all') assert.notEqual(first.genre, genreOf(recent.at(-1)!))
    else assert.notEqual(first.key.split(':')[1], recent.at(-1)!.split(':')[1])
  }
})

test('a round mixes the kinds, repeats nothing and nothing that was asked lately', () => {
  const random = dice(9)
  for (const course of COURSES) for (const level of LEVELS) for (let i = 0; i < 60; i++) {
    const recent = makeQuizzes(course, level, 5, random, [], NONE, []).map(q => q.key), round = makeQuizzes(course, level, 7, random, recent, NONE, []), keys = round.map(q => q.key)
    assert.equal(new Set(keys).size, 7, `${course} ${level}: ${keys}`)
    if (typeof course === 'string') assert.ok(!keys.some(k => recent.includes(k)), `${course}: ${recent} / ${keys}`)
    if (course !== 'all' && typeof course === 'string') assert.ok(round.every(q => q.genre === course))
    if (course === 'kanji') assert.equal(new Set([...recent.map(k => k.split(':')[2]), ...round.map(q => q.topic.split(':')[1])]).size, 12, 'nor the same kanji the other way round')
    if (typeof course === 'string' && course !== 'kanji' && course !== 'all') assert.ok(new Set(round.slice(0, 5).map(q => q.scene.kind)).size >= 4)
  }
  // Even with a memory that holds nearly everything.
  for (let i = 0; i < 40; i++) {
    const recent = makeQuizzes('kanji', 'easy', 12, random, [], NONE, []).map(q => q.key)
    assert.notEqual(makeQuizzes('kanji', 'easy', 1, random, recent, NONE, [])[0].key, recent.at(-1))
  }
})

test('おまかせ: every genre once before any comes twice, the weak ones rather first, and none that parents have turned off', () => {
  const random = dice(21), good = { solved: 92, right: 90, wrong: 2 }, tally = { calc: good, space: good, info: good, search: good, kanji: { solved: 40, right: 10, wrong: 30 }, words: good }
  let kanji = 0, calc = 0
  for (let i = 0; i < 2000; i++) {
    const round = mixOf(tally, [], 5, random)
    assert.equal(new Set(round).size, 5)
    kanji += Number(round.includes('kanji'))
    calc += Number(round.includes('calc'))
    const long = mixOf(NONE, ['kanji', 'words'], 7, random)
    assert.ok(!long.includes('kanji') && !long.includes('words') && new Set(long.slice(0, 4)).size === 4 && long.every((g, i) => !i || g !== long[i - 1]))
    assert.deepEqual(mixOf(NONE, GENRES.filter(g => g !== 'space'), 5, random), Array(5).fill('space'))
    if (i < 200) assert.ok(makeQuizzes('all', 'normal', 7, random, [], NONE, ['calc', 'kanji', 'words']).every(q => ['space', 'info', 'search'].includes(q.genre)), 'and so does a whole round')
  }
  assert.ok(kanji > 1900 && kanji > calc + 100, `${kanji} ${calc}`)
  for (let i = 0; i < 50; i++) assert.deepEqual(makeQuizzes('all', 'normal', 6, random, [], NONE, []).map(q => q.genre).sort(), [...GENRES].sort())
})
