import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { COURSES, makeQuizzes } from '../src/core/course.ts'
import { KANJI } from '../src/core/kanji.ts'
import type { Level } from '../src/core/questions.ts'
import { fresh } from '../src/core/save.ts'
import { nameOf, type Choice, type Quiz, type Scene } from '../src/core/quiz.ts'
import { drawBoard, drawLook, FLOWER, GENRE_ART } from '../src/ui/boards.ts'
import { pic, put, PICTURES, svg } from '../src/ui/things.ts'
import { dice } from './dice.ts'

/** Every tag is closed, no number is missing, every poster is there. */
function sound(html: string, what: string) {
  assert.doesNotMatch(html, /NaN|undefined|null|Infinity|\[object/, what)
  const open: string[] = []
  for (const [tag, end, name, own] of html.matchAll(/<(\/?)([a-zA-Z]+)(?:\s[^<>]*?)?(\/?)>/g)) {
    const names = [...tag.matchAll(/ ([\w-]+)="/g)].map(m => m[1])
    assert.equal(new Set(names).size, names.length, `${what}: the browser takes the first of two: ${tag}`)
    if (end) assert.equal(open.pop(), name, what)
    else if (!own && name !== 'img') open.push(name)
  }
  assert.deepEqual(open, [], what)
  assert.equal(html.replace(/<\/?[a-zA-Z]+(\s+[\w-]+="[^"<>]*")*\s*\/?>/g, '').match(/[<>"]/), null, what)
  for (const [, file] of html.matchAll(/poster:([a-z-]+)/g)) assert.ok(existsSync(`src/assets/posters/${file}.webp`), `${what}: ${file}`)
  for (const [, link] of html.matchAll(/(?:href|src)="([^"]*)"/g)) assert.match(link, /^poster:/, what)
}
const kanji = (html: string) => html.match(/[\u3400-\u9fff]/g) ?? []

test('every picture, every card of a genre and the flower can be drawn', () => {
  for (const name of PICTURES) sound(svg(100, 100, put(name, 0, 0, 100)), name)
  for (const [genre, art] of Object.entries(GENRE_ART)) sound(art, genre)
  sound(FLOWER, 'flower')
  assert.throws(() => put('nothing', 0, 0, 1))
})

test('every question can be drawn, with and without help, and no board shows a kanji that is asked for', () => {
  const seen = new Set<string>(), first = KANJI.map(k => k.char)
  for (const [i, level] of (['easy', 'normal', 'hard'] as Level[]).entries()) for (const course of COURSES) {
    const random = dice(500 + i)
    for (let n = 0; n < 60; n++) for (const q of makeQuizzes(course, level, 6, random, [], fresh().tally, []) as Quiz[]) {
      for (const help of [false, true]) {
        const board = drawBoard(q.scene, help)
        // These get words only, and the wrong cards that drop out.
        if (help) assert.equal(board === drawBoard(q.scene, false), ['sum', 'island', 'find', 'group', 'blank'].includes(q.scene.kind), `${q.key}: help on the board`)
        if (q.scene.kind !== 'sum') sound(board, q.key), assert.ok(board.length > 100, q.key)
        assert.deepEqual(kanji(board).filter(c => q.scene.kind !== 'read' || !first.includes(c)), [], q.key)
      }
      for (const c of q.choices) if (c.look) sound(drawLook(c.look), q.key)
      seen.add(q.scene.kind)
    }
  }
  assert.equal(seen.size, 23)
})

/** What is drawn, read back without the code that drew it. The puzzles are solved a second time from here. */
const NAMES = PICTURES.map(name => [name, pic(name)] as const).sort((a, b) => b[1].length - a[1].length)
interface Seen { name: string; x: number; y: number; size: number }
/** The pictures on a board with their middles. An animal is found by its poster, on its own or inside of a picture. */
const pictures = (board: string): Seen[] => [
  ...[...board.matchAll(/<svg x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)"[^>]*>/g)].flatMap(m => {
    const rest = board.slice(m.index + m[0].length), name = /^<g[^>]*><image href="poster:(\w+)"/.exec(rest)?.[1] ?? NAMES.find(([, art]) => rest.startsWith(art))?.[0]
    return name ? [{ name, x: Number(m[1]) + Number(m[3]) / 2, y: Number(m[2]) + Number(m[3]) / 2, size: Number(m[3]) }] : []
  }),
  ...[...board.matchAll(/(?<!viewBox="0 0 100 100"[^>]*>)<g transform="translate\(([\d.-]+) ([\d.-]+)\) rotate\([\d.]+\) scale\((-?[\d.]+)[^>]*><image href="poster:(\w+)"/g)].map(m => ({ name: m[4], x: Number(m[1]), y: Number(m[2]), size: Math.round(Math.abs(Number(m[3])) * 440) })),
]
const points = (d: string) => d.slice(1).replace('z', '').split('L').map(p => p.split(' ').map(Number))
const paths = (board: string, more: string) => [...board.matchAll(/<path d="(M[\d. L-]+z?)"([^>]*)>/g)].filter(m => m[2].includes(more)).map(m => points(m[1]))
const near = (a: number, b: number, by = 1) => Math.abs(a - b) <= by
const said = (board: string) => [...board.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"[^>]*>([^<]+)</g)].map(m => ({ x: Number(m[1]), y: Number(m[2]), what: m[3] }))
const of = <K extends Scene['kind']>(kind: K, course: 'space' | 'info' | 'search' | 'kanji' | 'words') => (['easy', 'normal', 'hard'] as Level[]).flatMap((level, i) => {
  const random = dice(900 + i)
  return Array.from({ length: 70 }, () => makeQuizzes(course, level, 6, random, [], fresh().tally, [])).flat().filter(q => q.scene.kind === kind) as (Quiz & { scene: Extract<Scene, { kind: K }> })[]
})
const answer = (q: Quiz) => { const look = q.choices[q.right].look as { thing?: string; dino?: string }; return look.thing ?? look.dino }

test('drawn as asked: graphs, scales, clues and patterns', () => {
  for (const q of of('graph', 'info')) for (const help of [false, true]) {
    const board = drawBoard(q.scene, help), all = pictures(board), words = said(board)
    q.scene.rows.forEach(([who, n], i) => {
      const y = all.find(p => p.name === who)!.y, row = all.filter(p => near(p.y, y, 25) && p.name === q.scene.thing)
      assert.equal(row.length, n, `${q.key}: row ${i}`)
      assert.deepEqual(words.filter(w => near(w.y, y, 25)).map(w => w.what), help ? [nameOf(who), String(n)] : [nameOf(who)])
      assert.ok(row.every(p => p.size >= 20) && row.every((p, k) => !k || p.x - row[k - 1].x > p.size - 0.01), 'they can be counted')
    })
  }
  for (const q of of('clues', 'info')) {
    const board = drawBoard(q.scene, false), bars = [...drawBoard(q.scene, true).matchAll(/<rect x="74"[^>]*width="([\d.]+)"/g)].map(m => Number(m[1])), names = said(drawBoard(q.scene, true)).map(t => t.what)
    assert.deepEqual([names, bars.length], [q.scene.ids.map(nameOf), q.scene.ids.length])
    assert.ok(bars.every((b, i) => !i || b < bars[i - 1] - 20), 'each bar is clearly shorter')
    if (!q.scene.scales) {
      const lines = [...board.matchAll(/<li><img src="poster:(\w+)" alt=""><span>(\S+)は (\S+)より [^<]+<\/span><img src="poster:(\w+)"/g)]
      assert.equal(lines.length, q.scene.clues.length)
      for (const [, a, first, second, b] of lines) assert.deepEqual([nameOf(a), nameOf(b)], [first, second])
      continue
    }
    const pans = [...board.matchAll(/<path d="M([\d.]+) ([\d.]+)h([\d.]+)q/g)].map(m => ({ x: Number(m[1]) + Number(m[3]) / 2, y: Number(m[2]) })), animals = pictures(board), pan = (p: Seen) => pans.find(o => near(o.x, p.x))!
    q.scene.clues.forEach(({ more, less }, i) => {
      const pair = animals.slice(i * 2, i * 2 + 2), [heavy, light] = [more, less].map(id => pan(pair.find(p => p.name === id)!))
      assert.ok(heavy.y > light.y + 20, `${q.key}: the heavy one is down`)
    })
  }
  for (const q of of('row', 'info')) for (const help of [false, true]) {
    const board = drawBoard(q.scene, help), { row, gap, unit } = q.scene, mark = said(board).find(t => t.what === '？')!, line = [...pictures(board).filter(p => p.size < 60 && p.y > 130), { name: '？', x: mark.x }].sort((a, b) => a.x - b.x)
    assert.deepEqual(line.map(p => p.name), row.map((t, i) => (i === gap ? '？' : t)), q.key)
    if (!help) continue
    const frames = [...board.matchAll(/<rect x="([\d.]+)"[^>]*width="([\d.]+)"[^>]*stroke-width="5"/g)].map(m => line.filter(p => p.x > Number(m[1]) && p.x < Number(m[1]) + Number(m[2])).length)
    assert.deepEqual(frames, Array.from({ length: Math.ceil(row.length / unit) }, (_, i) => Math.min(unit, row.length - i * unit)), 'a frame around each time')
  }
  for (const q of of('grow', 'info')) for (const help of [false, true]) {
    const board = drawBoard(q.scene, help), eggs = pictures(board).filter(p => p.name === 'egg'), numbers = said(board).filter(t => /^\d+$/.test(t.what))
    assert.equal(numbers.length, 4)
    for (const { x, what } of numbers) assert.equal(eggs.filter(e => near(e.x, x, 34)).length, Number(what), q.key)
    const { step } = q.scene
    assert.deepEqual(said(board).map(t => t.what).filter(t => /[＋－]/.test(t)), help ? Array(4).fill(`${step > 0 ? '＋' : '－'}${Math.abs(step)}`) : [])
  }
})

test('drawn as asked: whoever follows the vines, the arrows and the roads of the maze on the screen gets the right answer', () => {
  for (const q of of('vines', 'search')) {
    const board = drawBoard(q.scene, false), who = q.ask.split('の ')[0], all = pictures(board), rungs = paths(board, 'stroke-width="9"').filter(([a, b]) => a[1] === b[1]).sort((a, b) => a[0][1] - b[0][1])
    const from = all.find(p => p.y < 58 && nameOf(p.name) === who)!, trail = [from.x]
    for (const [a, b] of rungs) if (near(a[0], trail.at(-1)!)) trail.push(b[0])
    else if (near(b[0], trail.at(-1)!)) trail.push(a[0])
    assert.equal(all.find(p => p.y > 182 && near(p.x, trail.at(-1)!))!.name, answer(q), q.key)
    const frame = /<rect x="([\d.]+)"[^>]*width="([\d.]+)"[^>]*fill="#ffd76a"/.exec(board)!
    assert.ok(from.x > Number(frame[1]) && from.x < Number(frame[1]) + Number(frame[2]), 'the one that is asked for stands out')
    // The coloured part is the beginning of this way, not all of it.
    const [color] = paths(drawBoard(q.scene, true), 'stroke="#e4561c" stroke-width="7"'), turns = color.filter((p, i) => i && p[0] !== color[i - 1][0]).map(p => p[0])
    assert.ok(near(color[0][0], from.x) && turns.length && turns.length < trail.length, q.key)
    turns.forEach((x, i) => assert.ok(near(x, trail[i + 1]), q.key))
  }
  for (const q of of('arrows', 'search')) for (const help of [false, true]) {
    const board = drawBoard(q.scene, help), all = pictures(board), jeep = all.find(p => p.name === 'jeep')!, ways = [...board.matchAll(/scale\([\d.]+\) rotate\((\d+)\)" d="M-34/g)].map(m => (Number(m[1]) * Math.PI) / 180)
    const [x, y] = ways.reduce(([x, y], a) => [x + Math.cos(a) * 46, y + Math.sin(a) * 46], [jeep.x, jeep.y])
    assert.equal(all.find(p => p.name !== 'jeep' && near(p.x, x, 3) && near(p.y, y, 3))?.name, answer(q), q.key)
    if (!help) continue
    const half = Math.ceil(ways.length / 2), walked = ways.slice(0, half).reduce((line, a) => [...line, [line.at(-1)![0] + Math.cos(a) * 46, line.at(-1)![1] + Math.sin(a) * 46]], [[jeep.x, jeep.y]]), feet = [...board.matchAll(/translate\(([\d.]+) ([\d.]+)\) rotate\([\d.-]+\) translate/g)].map(m => [Number(m[1]), Number(m[2])])
    assert.equal(feet.length, half * 2)
    feet.forEach(([u, v], i) => {
      const [a, b] = walked.slice(i >> 1), t = i % 2 ? 0.82 : 0.32
      assert.ok(near(u, a[0] + (b[0] - a[0]) * t, 3) && near(v, a[1] + (b[1] - a[1]) * t, 3), `${q.key}: foot ${i}`)
    })
  }
  for (const q of of('maze', 'search')) {
    const board = drawBoard(q.scene, false), all = pictures(board), roads = paths(board, 'stroke="#f3dcaa" stroke-width="23"'), blocks = all.filter(p => p.name === 'volcano' || p.name === 'river'), home = all.find(p => p.size === 56)!
    assert.equal(blocks.length, q.scene.roads.filter(r => r.block).length)
    const free = roads.filter(([a, b]) => !blocks.some(p => near(p.x, (a[0] + b[0]) / 2, 3) && near(p.y, (a[1] + b[1]) / 2, 3))), key = (p: number[]) => p.map(Math.round).join(), open = new Set([key([home.x, home.y])])
    assert.equal(free.length, roads.length - blocks.length)
    for (let grew = true; grew; ) {
      grew = false
      for (const [a, b] of free) if (open.has(key(a)) !== open.has(key(b))) open.add(key(a)).add(key(b)), (grew = true)
    }
    assert.deepEqual(all.filter(p => p.size === 42 && [...open].some(k => near(Number(k.split(',')[0]), 322, 2) && near(Number(k.split(',')[1]), p.y, 2))).map(p => p.name), [answer(q)], q.key)
    const feet = [...drawBoard(q.scene, true).matchAll(/translate\(([\d.]+) ([\d.]+)\) rotate\([\d.-]+\) translate/g)].map(m => [Number(m[1]), Number(m[2])])
    assert.equal(feet.length, 2 * Math.ceil(q.scene.path.length * 0.6), 'six tenths of the way')
    for (const [x, y] of feet) assert.ok(free.some(([a, b]) => open.has(key(a)) && x >= Math.min(a[0], b[0]) - 1 && x <= Math.max(a[0], b[0]) + 1 && y >= Math.min(a[1], b[1]) - 1 && y <= Math.max(a[1], b[1]) + 1), `${q.key}: a foot beside the road`)
  }
})

test('drawn as asked: blocks and their layers, the hole and the pieces, the map from above, eggs in boxes, mirrors, the little square', () => {
  const TOPS = ['#f4d9a2', '#bfe3a0', '#ffc39a'], tops = (board: string, fill: string) => paths(board, `fill="${fill}"`)
  /** Where the tiles lie, in steps of their own size. */
  const tiles = (list: number[][][]) => {
    const [[a, b]] = list, u = [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])], at = list.map(([p]) => [p[0] / u[0], p[1] / u[1]]), low = [0, 1].map(i => Math.min(...at.map(p => p[i])))
    return at.map(p => p.map((n, i) => Math.round(n - low[i])).join()).sort()
  }
  /** The pile as it stands on the board, and whether what is in front was painted later. */
  const built = (board: string) => {
    const floor = paths(board, 'fill="#e9c98d"'), [[o, p]] = floor, w = p[0] - o[0], heights = new Map(floor.map(([c]) => [[(c[0] - o[0]) / w, ((c[1] - o[1]) * 2) / w].map(Math.round).join(), 0])), done: number[][] = []
    for (const [c] of tops(board, TOPS[0])) {
      // Along the screen a block goes up by 0.72 of w. That tells the steps to the front from the storeys.
      const across = Math.round((c[0] - o[0]) / w), down = ((c[1] - o[1]) * 2) / w, z = [1, 2, 3].find(k => near(down + 1.44 * k, Math.round(down + 1.44 * k), 0.06))!, deep = Math.round(down + 1.44 * z), x = (deep + across) / 2, y = (deep - across) / 2
      assert.equal(heights.get(`${across},${deep}`), z - 1, 'one on top of the other')
      heights.set(`${across},${deep}`, z)
      assert.ok(!done.some(([u, v]) => u >= x && v >= y && (u !== x || v !== y)), 'from the back to the front')
      done.push([x, y])
    }
    return [...heights].map(([key, h]) => [...key.split(',').map(Number), h]).sort((a, b) => a[1] - b[1] || a[0] - b[0])
  }
  const pile = (g: number[][]) => g.flatMap((row, y) => row.map((h, x) => [x - y, x + y, h])).sort((a, b) => a[1] - b[1] || a[0] - b[0])
  for (const q of [...of('blocks', 'space'), ...of('sky', 'space')]) assert.deepEqual(built(drawBoard(q.scene, false)), pile(q.scene.heights), q.key)
  for (const q of of('blocks', 'space')) {
    const flat = q.scene.heights.flat()
    assert.equal(tops(drawBoard(q.scene, false), TOPS[0]).length, flat.reduce((x, y) => x + y))
    TOPS.forEach((fill, z) => assert.equal(tops(drawBoard(q.scene, true), fill).length, flat.filter(h => h > z).length, `${q.key}: layer ${z + 1}`))
  }
  for (const q of of('sky', 'space')) {
    const map = drawLook(q.choices[q.right].look!), flat = q.scene.heights.flat()
    assert.equal(tops(drawBoard(q.scene, false), TOPS[0]).length, flat.reduce((x, y) => x + y))
    assert.deepEqual(tiles(tops(map, '#c98a48')), tiles(tops(drawBoard(q.scene, true), TOPS[0])), q.key)
  }
  const squares = (art: string, fill: string) => {
    const list = [...art.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"[^>]*fill="(#\w+)"/g)].filter(m => m[4] === fill).map(m => m.slice(1, 4).map(Number)), low = [0, 1].map(i => Math.min(...list.map(r => r[i])))
    return list.map(r => [0, 1].map(i => Math.round((r[i] - low[i]) / r[2])).join()).sort()
  }
  const cells = (g: number[][]) => g.flatMap((row, y) => row.flatMap((c, x) => (c ? [`${x},${y}`] : []))).sort()
  for (const q of of('piece', 'space')) {
    assert.deepEqual(squares(drawBoard(q.scene, false), '#4b382a'), cells(q.scene.hole))
    for (const { look } of q.choices as { look: { shape: number[][] } }[]) assert.deepEqual(squares(drawLook(look), '#cdbb9d'), cells(look.shape))
    if (q.scene.turn) {
      // Four holes side by side, each turned once more than the one before.
      const board = drawBoard(q.scene, true), parts = [0, 1, 2, 3].map(i => [...board.matchAll(/<rect x="([\d.]+)"[^>]*fill="#4b382a"[^>]*>/g)].filter(m => Math.floor((Number(m[1]) - 4) / 88) === i).map(m => m[0]).join(''))
      let way = q.scene.hole
      for (const part of parts) assert.deepEqual(squares(part, '#4b382a'), cells(way), q.key), (way = way[0].map((_, x) => way.map(row => row[x]).reverse()))
    } else assert.deepEqual(said(drawBoard(q.scene, true)).map(t => t.what), cells(q.scene.hole).map((_, i) => String(i + 1)))
  }
  for (const q of of('mirror', 'space')) {
    const signs = (art: string) => [...art.matchAll(/ scale\((-?)[\d.]+ (-?)[\d.]+\)/g)].map(m => [m[1], m[2]]), [first, outer, inner] = signs(drawBoard(q.scene, true)), [card] = signs(drawLook(q.choices[q.right].look!))
    assert.deepEqual([first, inner], [[q.scene.flip ? '-' : '', ''], first])
    assert.deepEqual(card, [0, 1].map(i => (outer[i] === inner[i] ? '' : '-')), q.key)
  }
  for (const q of of('shade', 'space')) for (const c of q.choices as Choice[]) assert.ok(drawLook(c.look!).includes('filter="url(#dark)"') && drawLook(c.look!).includes('<filter id="dark"') && drawLook(c.look!).includes(`rotate(${(c.look as { turn: number }).turn * 90})`), q.key)
  for (const q of of('island', 'space')) {
    const all = pictures(drawBoard(q.scene, false)), map = pictures(drawLook(q.choices[q.right].look!))
    assert.equal(all.length, q.scene.spots.length)
    for (const a of all) for (const b of all) {
      const [c, d] = [a, b].map(p => map.find(m => m.name === p.name)!)
      if (a.y < b.y - 20 && !near(c.y, d.y)) assert.ok(c.y < d.y, `${q.key}: what is far away is above`)
      if (near(c.y, d.y) && c.x < d.x) assert.ok(a.x < b.x && near(a.y, b.y), `${q.key}: left is left`)
    }
  }
  for (const q of of('pair', 'search')) {
    assert.equal(drawBoard(q.scene, false).match(/<ellipse/g)!.length, q.scene.sum)
    const eggs = pictures(drawBoard(q.scene, true)), labels = said(drawBoard(q.scene, true))
    assert.deepEqual(labels.map(l => l.what), q.scene.pairs.map(p => p.join('と ')))
    for (const { x, y, what } of labels) assert.deepEqual(['egg', 'blueEgg'].map(name => eggs.filter(e => e.name === name && near(e.x, x, 88) && e.y > y && e.y < y + 100).length), what.split('と ').map(Number), q.key)
  }
  for (const q of of('latin', 'search')) {
    const board = drawBoard(q.scene, false), all = pictures(board).filter(p => p.x < 250), n = q.scene.marks.length, step = n === 3 ? 72 : 55, mark = said(board).find(t => t.what === '？')!, place = (p: { x: number; y: number }) => [Math.floor((p.x - 16) / step), Math.floor((p.y - (240 - n * step) / 2) / step)]
    assert.deepEqual(place(mark), q.scene.at)
    assert.equal(all.length, q.scene.cells.flat().filter(Boolean).length)
    for (const p of all) assert.equal(q.scene.cells[place(p)[1]][place(p)[0]], p.name)
    assert.deepEqual(pictures(board).filter(p => p.x > 250).map(p => p.name), q.scene.marks)
    const lit = [...drawBoard(q.scene, true).matchAll(/<rect x="([\d.]+)" y="([\d.]+)"[^>]*fill="#ffd23f"/g)].map(m => place({ x: Number(m[1]), y: Number(m[2]) }))
    assert.equal(new Set(lit.map(String)).size, 2 * (n - 1))
    assert.ok(lit.every(([x, y]) => (x === q.scene.at[0]) !== (y === q.scene.at[1])), 'its row and its column')
  }
})

test('drawn as asked: sentences, kanji, stories, signs and the order on a card', () => {
  const read = (board: string) => /<p>(.*?)<\/p>/.exec(board)![1].replace(/<[^>]+>/g, ''), has = (board: string, name: string) => board.includes(pic(name))
  for (const q of of('read', 'kanji')) {
    const { word } = q.scene
    for (const help of [false, true]) assert.deepEqual([read(drawBoard(q.scene, help)), said(drawBoard(q.scene, help))[0].what, has(drawBoard(q.scene, help), word.pic)], [word.before + word.char + word.after, word.char, help])
  }
  for (const q of of('find', 'kanji')) assert.deepEqual([read(drawBoard(q.scene, false)), has(drawBoard(q.scene, false), q.scene.word.pic)], [q.scene.word.before + q.scene.word.read + q.scene.word.after, true])
  for (const q of of('blank', 'words')) assert.equal(read(drawBoard(q.scene, false)), `${q.scene.before}？${q.scene.after}`)
  for (const q of of('words', 'words')) for (const help of [false, true]) {
    const { before, word, after, other } = q.scene, board = drawBoard(q.scene, help)
    assert.deepEqual([read(board), has(board, q.scene.pic), has(board, other!)], [`${before} ${word}${after}`, true, help], q.key)
  }
  for (const q of of('group', 'words')) assert.equal(said(drawBoard(q.scene, false)).map(t => t.what).join(' '), q.scene.name)
  for (const q of of('chain', 'words')) {
    const all = pictures(drawBoard(q.scene, false)).sort((a, b) => a.x - b.x).map(p => p.name)
    assert.deepEqual(all, q.scene.words.filter(Boolean))
  }
  for (const q of of('story', 'words')) for (const help of [false, true]) {
    const lines = [...drawBoard(q.scene, help).matchAll(/<p( class="here")?>([^<]+)<\/p>/g)]
    assert.deepEqual(lines.map(l => l[2]), q.scene.lines)
    assert.deepEqual(lines.flatMap((l, i) => (l[1] ? [i] : [])), help ? [q.scene.at] : [])
  }
  let cards = 0
  for (const q of of('clues', 'info')) for (const { look } of q.choices) if (look && 'order' in look) {
    const art = drawLook(look), all = pictures(art)
    // The number at the shoulder of each animal.
    for (const { x, y, what } of said(art)) assert.equal(all.find(p => near(p.x - 36, x) && near(p.y - 18, y))?.name, look.order[Number(what) - 1], q.key), cards++
  }
  assert.ok(cards > 300)
})
