import type { Genre, Look, Scene } from '../core/quiz.ts'
import { climb, ISLE, STEPS, TALL, walk } from '../core/search.ts'
import { clueText } from '../core/info.ts'
import { nameOf } from '../core/quiz.ts'
import { turned, type Cell, type Grid, type Spot } from '../core/space.ts'
import { THINGS } from '../core/things.ts'
import { cardOf } from '../core/words.ts'
import { dino, put, svg } from './things.ts'

const INK = '#4a2a12', W = 360, H = 240
const poly = (points: number[][], fill: string, edge = 2.5, more = '') => `<path d="M${points.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}z" fill="${fill}" stroke="${edge ? INK : 'none'}" stroke-width="${edge}" stroke-linejoin="round" ${more}/>`
const line = (points: number[][], color: string, width: number, more = '') => `<path d="M${points.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`
const box = (x: number, y: number, w: number, h: number, fill: string, r = 10, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`
const text = (x: number, y: number, size: number, what: string, fill = INK, more = '') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="${fill}" ${more}>${what}</text>`
const back = (fill: string) => box(0, 0, W, H, fill, 16)
/** The place of the answer. */
const wanted = (x: number, y: number, size: number) => box(x, y, size, size, '#e4561c', size * 0.22) + text(x + size / 2, y + size * 0.76, size * 0.72, '？', '#fff')
const id = (what: string) => (what in THINGS ? what : `dino:${what}`)

/** How far the picture of an animal is empty above and below, of its height of 380. */
const AIR: Record<string, number> = { ankylo: 105, brachio: 10, carno: 38, dilopho: 49, mosa: 112, pachy: 32, para: 40, ptera: 36, raptor: 65, spino: 56, stego: 61, therizino: 15, trex: 60, tricera: 41 }
/** An animal that stands on the line `y`, with its middle at `x`. */
const stand = (who: string, x: number, y: number, size: number, flip = false, dark = false) => dino(who, x - size / 2, y - size / 2 - ((190 - AIR[who]) / 440) * size, size, { flip, dark })

/** Blocks are lower than wide, or one that stands behind another would look like one on top of it. */
const FLAT = 0.72
/** Blocks seen from the front corner. `w` is half the width of one, (ox, oy) the corner at the back. */
function pile(heights: Grid, w: number, ox: number, oy: number, shades: string[][], floor = true): string {
  const tall = w * FLAT, at = (x: number, y: number, z: number) => [ox + (x - y) * w, oy + ((x + y) * w) / 2 - z * tall]
  let out = ''
  if (floor) heights.forEach((row, y) => row.forEach((_, x) => (out += poly([at(x, y, 0), at(x + 1, y, 0), at(x + 1, y + 1, 0), at(x, y + 1, 0)], '#e9c98d', 2.5, 'stroke-opacity=".35"'))))
  heights.forEach((row, y) => row.forEach((h, x) => {
    for (let z = 0; z < h; z++) {
      const [top, left, right] = shades[z % shades.length], [lx, ly] = at(x, y + 1, z + 1), [rx, ry] = at(x + 1, y + 1, z + 1), sign = ['ammonite', '', 'bone', '', 'foot', '', ''][(x * 3 + y * 5 + z * 2) % 7]
      out += poly([at(x, y, z + 1), at(x + 1, y, z + 1), at(x + 1, y + 1, z + 1), at(x, y + 1, z + 1)], top) + poly([[lx, ly], [rx, ry], at(x + 1, y + 1, z), at(x, y + 1, z)], left) + poly([[rx, ry], at(x + 1, y, z + 1), at(x + 1, y, z), at(x + 1, y + 1, z)], right)
      // A fossil in the side of some of them.
      if (sign) out += `<g opacity=".55" transform="matrix(${w / 100} ${w / 200} 0 ${tall / 100} ${lx} ${ly})">${put(sign, 16, 16, 68)}</g>`
    }
  }))
  return out
}
const STONE = [['#f4d9a2', '#c08a4c', '#dcae6c']], LAYERS = [['#f4d9a2', '#c08a4c', '#dcae6c'], ['#bfe3a0', '#5f9c4a', '#86c06c'], ['#ffc39a', '#c9602c', '#ec8a52']]
/** The same, as large as it fits into a place. */
function fitted(heights: Grid, x: number, y: number, wide: number, tall: number, shades: string[][], floor = true): string {
  const deep = heights.length, across = heights[0].length, top = Math.max(1, ...heights.flat()), w = Math.min(wide / (deep + across), tall / ((deep + across) / 2 + top * FLAT), 46)
  return pile(heights, w, x + wide / 2 + ((deep - across) * w) / 2, y + (tall - ((deep + across) * w) / 2 + top * w * FLAT) / 2, shades, floor)
}

/** A shape of squares as one piece of stone. Lines show the squares, so that they can be counted. */
function stone(shape: Grid, x: number, y: number, size: number, [fill, edge, seam]: string[]): string {
  const cells = shape.flatMap((row, v) => row.flatMap((c, u) => (c ? [[x + u * size, y + v * size]] : []))), squares = (more: string) => cells.map(([a, b]) => `<rect x="${a}" y="${b}" width="${size}" height="${size}" ${more}/>`).join('')
  return squares(`fill="${edge}" stroke="${edge}" stroke-width="${size * 0.16}" stroke-linejoin="round"`) + squares(`fill="${fill}" stroke="${seam}" stroke-width="${size * 0.05}"`)
}
const HOLE = ['#4b382a', '#2f2118', '#a08a72'], FOSSIL = ['#cdbb9d', INK, '#8d7550']
const middle = (shape: Grid, x: number, y: number, size: number, colors: string[]) => stone(shape, x - (shape[0].length * size) / 2, y - (shape.length * size) / 2, size, colors)

const steps = (cells: number[][], color = '#e4561c') => cells.slice(1).map(([x, y], i) => {
  const [a, b] = cells[i], deg = (Math.atan2(y - b, x - a) * 180) / Math.PI + 90
  return [0.32, 0.82].map((t, k) => `<g transform="translate(${a + (x - a) * t} ${b + (y - b) * t}) rotate(${deg}) translate(${k ? 3 : -3} 0)"><circle r="8" fill="#fff" opacity=".85"/><path d="M0 6c-4 0-5-4-3-6l-3-6 4 3 2-5 2 5 4-3-3 6c2 2 1 6-3 6z" fill="${color}"/></g>`).join('')
}).join('')
const pointer = (x: number, y: number, size: number, way: keyof typeof STEPS, fill: string) => box(x, y, size, size, fill, 9) + `<path transform="translate(${x + size / 2} ${y + size / 2}) scale(${size / 100}) rotate(${{ right: 0, down: 90, left: 180, up: 270 }[way]})" d="M-34-10H2v-20L36 0 2 30V10h-36z" fill="#fff"/>`

/** A picture, or two, over a sentence. */
const said = (pictures: string, sentence: string) => `<div class="say"><div class="pics">${pictures}</div><p>${sentence}</p></div>`
const square = (name: string) => svg(100, 100, put(name, 0, 0, 100))
/** Two pictures side by side, as `dino:trex+meat`. */
const couple = (names: string) => {
  const [a, b] = names.split('+')
  return svg(152, 92, put(a, 0, -4, 98) + put(b, 90, 28, 62))
}
const tablet = (char: string) => svg(100, 100, box(3, 3, 94, 94, '#8d7a66', 16) + box(3, 3, 94, 88, '#d9c9ae', 16) + box(9, 9, 82, 76, '#efe3cb', 11) + text(50, 73, 70, char))

const DRAW: { [K in Scene['kind']]: (scene: Extract<Scene, { kind: K }>, help: boolean) => string } = {
  sum: () => '',
  blocks: ({ heights }, help) => {
    if (!help) return svg(W, H, back('#f3dcaa') + stand('raptor', 48, 224, 86) + fitted(heights, 90, 14, 240, 214, STONE))
    const layers = Array.from({ length: Math.max(...heights.flat()) }, (_, z) => heights.map(row => row.map(h => (h > z ? 1 : 0)))), wide = W / layers.length
    return svg(W, H, back('#f3dcaa') + layers.map((layer, z) => fitted(layer, z * wide + 8, 14, wide - 16, 176, [LAYERS[z]]) + text(z * wide + wide / 2, 222, Math.min(22, wide / 7), z ? `${z + 1}だんめ` : 'いちばん した')).join(''))
  },
  sky: ({ heights }, help) => svg(W, H, back('#bfe6fb') + `<path d="M0 168q90-26 180-6t180-8v70q0 16-16 16H16q-16 0-16-16z" fill="#f3dcaa"/>` + dino('ptera', 262, 2, 92, { flip: true }) + fitted(help ? heights.map(row => row.map(h => Math.min(1, h))) : heights, 20, 20, 270, 210, STONE)),
  island: ({ spots }) => {
    const far = [0.66, 0.78, 0.9], floor = [106, 154, 211], x = (u: number, y: number) => W / 2 + (u - 1) * 100 * far[y], edges = [0, 1, 2, 3], ex = (u: number, v: number) => W / 2 + (u - 1.5) * 100 * (0.6 + v * 0.12), ey = [74, 118, 170, 224]
    return svg(W, H, back('#4aa8dc') + line([[20, 40], [60, 34], [100, 40]], '#bfe4ff', 4) + line([[270, 34], [310, 28], [344, 34]], '#bfe4ff', 4) + `<path d="M62 66Q180 40 298 66q44 60 50 146 0 26-26 26H38q-26 0-26-26Q18 126 62 66z" fill="#f3dcaa"/><path d="M76 72Q180 52 284 72q36 60 42 156H34Q40 132 76 72z" fill="#9fd07a"/>`
      + edges.map(i => line([[ex(i, 0), ey[0]], [ex(i, 3), ey[3]]], '#5f9c4a', 2.5, 'stroke-dasharray="7 7"') + line([[ex(0, i), ey[i]], [ex(3, i), ey[i]]], '#5f9c4a', 2.5, 'stroke-dasharray="7 7"')).join('') + [...spots].sort((a, b) => a.y - b.y).map(s => put(s.thing, x(s.x, s.y) - 36 * far[s.y], floor[s.y] - 63 * far[s.y], 72 * far[s.y])).join(''))
  },
  piece: ({ hole, turn }, help) => {
    const size = Math.min(42, 176 / Math.max(hole.length, hole[0].length)), slab = back('#f3dcaa')
    if (!help || !turn) {
      const [left, top] = [180 - (hole[0].length * size) / 2, 116 - (hole.length * size) / 2], squares = hole.flatMap((row, y) => row.flatMap((c, x) => (c ? [[x, y]] : [])))
      return svg(W, H, slab + box(62, 10, 236, 224, '#8d7a66', 26) + box(62, 8, 236, 216, '#cdbb9d', 26) + `<g opacity=".34">${put('ammonite', 72, 10, 212)}</g>` + middle(hole, 180, 116, size, HOLE) + (help ? squares.map(([x, y], i) => text(left + (x + 0.5) * size, top + (y + 0.5) * size + 9, 26, String(i + 1), '#ffd23f')).join('') : ''))
    }
    const ways = [hole, turned(hole), turned(turned(hole)), turned(turned(turned(hole)))], small = Math.min(22, 74 / Math.max(hole.length, hole[0].length))
    return svg(W, H, slab + ways.map((way, i) => box(6 + i * 88, 56, 84, 116, '#cdbb9d', 14) + middle(way, 48 + i * 88, 114, small, HOLE) + (i ? `<path d="M${i * 88 - 12} 44q10-20 28-8" fill="none" stroke="#e4561c" stroke-width="5" stroke-linecap="round"/><path d="M${i * 88 + 10} 26l14 14-19 5z" fill="#e4561c"/>` : '')).join(''))
  },
  shade: ({ dino: who, turn }, help) => svg(W, H, back('#d6ecb8') + (help && turn ? [0, 1, 2, 3].map(t => box(6 + t * 88, 66, 84, 108, '#f4fbe6', 14) + dino(who, 9 + t * 88, 81, 78, { turn: t })).join('') : `<ellipse cx="180" cy="206" rx="130" ry="20" fill="#b7d98f"/>` + stand(who, 180, 212, 220) + (help ? `<clipPath id="half"><rect x="180" y="0" width="180" height="240"/></clipPath><g clip-path="url(#half)">${stand(who, 180, 212, 220, false, true)}</g>` : ''))),
  mirror: ({ dino: who, lake, flip }, help) => {
    const clip = (shape: string, what: string) => (help ? `<clipPath id="near">${shape}</clipPath><g clip-path="url(#near)" opacity=".8">${what}</g>` : '')
    if (lake) {
      const size = 128
      return svg(W, H, back('#cfeefb') + `<path d="M0 92q90-30 180-8t180-10v46H0z" fill="#9fd07a"/><path d="M0 120h360v104q0 16-16 16H16q-16 0-16-16z" fill="#4aa8dc"/>` + stand(who, 180, 121, size, flip) + `<g transform="translate(0 241) scale(1 -1)">${clip('<rect x="60" y="78" width="240" height="43"/>', stand(who, 180, 121, size, flip))}</g>` + line([[0, 120], [360, 120]], '#fff', 5) + line([[36, 150], [76, 150]], '#bfe4ff', 4) + line([[286, 172], [330, 172]], '#bfe4ff', 4) + (help ? '' : wanted(150, 144, 66)))
    }
    return svg(W, H, back('#e4f4fb') + '<path d="M184 0h160q16 0 16 16v208q0 16-16 16H184z" fill="#bfe6fb"/>' + `<path d="M0 204h360v20q0 16-16 16H16q-16 0-16-16z" fill="#fff"/>` + stand(who, 92, 212, 164, flip) + `<g transform="translate(364 0) scale(-1 1)">${clip('<rect x="126" y="0" width="56" height="240"/>', stand(who, 92, 212, 164, flip))}</g>` + poly([[176, 6], [188, 2], [190, 236], [178, 238]], '#7cc4ec') + line([[196, 30], [226, 12]], '#fff', 5) + line([[200, 58], [252, 26]], '#fff', 5) + (help ? '' : wanted(238, 104, 72)))
  },
  row: ({ row, gap, unit }, help) => {
    const each = Math.min(58, 344 / row.length), left = (W - each * row.length) / 2, y = 132, colors = ['#ff8a3c', '#3b93d6']
    const frames = help ? Array.from({ length: Math.ceil(row.length / unit) }, (_, i) => box(left + i * unit * each + 1, y - 9, Math.min(unit, row.length - i * unit) * each - 2, each + 18, colors[i % 2], 12, `fill-opacity=".3" stroke="${colors[i % 2]}" stroke-width="5"`)).join('') : ''
    return svg(W, H, back('#cfe9f7') + '<path d="M0 104q90-14 180 0t180-4v124q0 16-16 16H16q-16 0-16-16z" fill="#f3dcaa"/>' + stand('para', 74, 116, 108) + stand('trex', 286, 116, 108, true) + frames + row.map((t, i) => (i === gap ? wanted(left + i * each + 3, y + 3, each - 6) : put(t, left + i * each + 2, y + 2, each - 4))).join(''))
  },
  grow: ({ start, step }, help) => svg(W, H, back('#d6ecb8') + [0, 1, 2, 3, 4].map(i => {
    const x = 6 + i * 70, n = start + i * step
    return `<ellipse cx="${x + 34}" cy="206" rx="33" ry="16" fill="#b5803c"/><ellipse cx="${x + 34}" cy="201" rx="26" ry="9" fill="#8a5a2c"/>` + (i === 4 ? wanted(x + 4, 78, 60) : put('whiteEgg', x + 1, 66, 66) + text(x + 34, 114, 30, String(n)) + Array.from({ length: n }, (_, k) => put('egg', x + 5 + (k % 5) * 11.4, 186 - Math.floor(k / 5) * 13, 13)).join(''))
      + (help && i ? `<path d="M${x - 34} 56q34-34 64-6" fill="none" stroke="#e4561c" stroke-width="5" stroke-linecap="round"/><path d="M${x + 22} 40l16 18-22 2z" fill="#e4561c"/>` + text(x - 2, 26, 24, `${step > 0 ? '＋' : '－'}${Math.abs(step)}`, '#c0401a') : '')
  }).join('')),
  clues: ({ about, ids, clues, scales }, help) => {
    if (help) {
      const tall = Math.min(60, (H - 12) / ids.length)
      return svg(W, H, back('#fbe9c4') + ids.map((who, i) => put(`dino:${who}`, 6, 6 + i * tall, tall) + box(74, 14 + i * tall, 270 * (1 - i * 0.17), tall - 16, ['#e4561c', '#2f7fc2', '#22834a', '#7a45b8'][i], 10) + text(84, 6 + i * tall + tall / 2 + 6, 19, nameOf(who), '#fff', 'style="text-anchor:start"')).join(''))
    }
    if (!scales) return `<ul class="clues">${clues.map(c => {
      const [a, b] = c.turned ? [c.less, c.more] : [c.more, c.less]
      return `<li><img src="poster:${a}" alt=""><span>${clueText(about, c)}</span><img src="poster:${b}" alt=""></li>`
    }).join('')}</ul>`
    const wide = W / clues.length, arm = wide * 0.265, size = wide * 0.42
    return svg(W, H, back('#fbe9c4') + clues.map((c, i) => {
      const x = wide * (i + 0.5), down = i % 2 ? 1 : -1, y = 126, pan = (side: number, who: string) => {
        const px = x + side * arm, py = y + side * down * 26
        return line([[px, py], [px - size * 0.42, py + 58]], '#8a5a2c', 2.5) + line([[px, py], [px + size * 0.42, py + 58]], '#8a5a2c', 2.5) + `<path d="M${px - size * 0.5} ${py + 58}h${size}q-6 16-${size / 2} 16t-${size / 2}-16z" fill="#c9a25c" stroke="${INK}" stroke-width="2.5"/>` + stand(who, px, py + 60, size, side > 0)
      }
      return line([[x, 214], [x, y - 8]], '#6b3f1c', 9) + box(x - 26, 208, 52, 14, '#6b3f1c', 6) + pan(down, c.more) + pan(-down, c.less) + line([[x - arm, y - down * 26], [x + arm, y + down * 26]], '#8a5a2c', 8) + `<circle cx="${x}" cy="${y}" r="8" fill="#ffc93c" stroke="${INK}" stroke-width="2.5"/>`
    }).join(''))
  },
  graph: ({ thing, rows, of }, help) => {
    const tall = 57, each = Math.min(34, 184 / Math.max(...rows.map(r => r[1])))
    return svg(W, H, back('#fbe9c4') + rows.map(([who, n], i) => {
      const y = 6 + i * tall, on = help && of.length === 2 && of.includes(who)
      return box(4, y + 1, 352, tall - 4, on ? '#ffd76a' : i % 2 ? '#f6dca6' : '#fff6e0', 10) + put(`dino:${who}`, 5, y + 5, 44) + text(50, y + 33, 14.5, nameOf(who), INK, 'style="text-anchor:start"') + line([[139, y + 5], [139, y + tall - 7]], '#c9a25c', 3) + Array.from({ length: n }, (_, k) => put(thing, 143 + k * each, y + (tall - 2 - each) / 2, each)).join('') + (help ? `<circle cx="341" cy="${y + 27}" r="13" fill="#e4561c"/>` + text(341, y + 34, 19, String(n), '#fff') : '')
    }).join(''))
  },
  maze: ({ wide, dino: who, start, roads, goals, path }, help) => {
    const at = ([x, y]: Cell) => [82 + (x * 240) / wide, 33 + y * 58], home = [30, at([0, start])[1]], ways = [[home, at([0, start])], ...roads.map(r => [at(r.from), at(r.to)])]
    const trees = Array.from({ length: wide * 3 }, (_, i) => put(i % 3 === 1 ? 'grass' : 'tree', 82 + ((i % wide) + 0.5) * (240 / wide) - 11, 33 + (Math.floor(i / wide) + 0.5) * 58 - 13, 22)).join('')
    return svg(W, H, back('#3f8a48') + trees + ways.map(w => line(w, '#2a5f30', 30)).join('') + ways.map(w => line(w, '#f3dcaa', 23)).join('') + (help ? steps([home, ...path.slice(0, Math.ceil(path.length * 0.6)).map(at)]) : '') + roads.filter(r => r.block).map(r => {
      const [a, b] = [at(r.from), at(r.to)], [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], block = put(r.block!, x - 17, y - 18, 34)
      // A river flows across the road, never along it.
      return r.block === 'river' && a[0] === b[0] ? `<g transform="rotate(90 ${x} ${y - 1})">${block}</g>` : block
    }).join('') + `<circle cx="${home[0]}" cy="${home[1]}" r="27" fill="#ffe27a"/>` + dino(who, home[0] - 28, home[1] - 28, 56) + goals.map((g, y) => `<circle cx="330" cy="${at([wide, y])[1]}" r="25" fill="#fffaf0"/>` + put(g, 309, at([wide, y])[1] - 21, 42)).join(''))
  },
  arrows: ({ start, steps: ways, dinos }, help) => {
    const size = 46, left = (W - ISLE * size) / 2, top = 53, at = ([x, y]: Cell) => [left + (x + 0.5) * size, top + (y + 0.5) * size], half = Math.ceil(ways.length / 2)
    return svg(W, H, back('#8fd0f5') + ways.map((way, i) => pointer(W / 2 - ways.length * 24 + i * 48 + 3, 5, 42, way, help && i < half ? '#22834a' : '#e4561c')).join('') + box(left - 6, top - 3, ISLE * size + 12, TALL * size + 6, '#e9c98d', 12) + Array.from({ length: ISLE * TALL }, (_, i) => box(left + (i % ISLE) * size + 1.5, top + Math.floor(i / ISLE) * size + 1.5, size - 3, size - 3, (i + Math.floor(i / ISLE)) % 2 ? '#a7d888' : '#94cb74', 7)).join('')
      + (help ? steps(walk(start, ways.slice(0, half)).map(at)) : '') + dinos.map(([who, x, y]) => dino(who, at([x, y])[0] - 23, at([x, y])[1] - 23, 46)).join('') + put('jeep', at(start)[0] - 20, at(start)[1] - 21, 40))
  },
  vines: ({ rungs, start, ids, goals }, help) => {
    const x = (i: number) => 54 + i * 84, top = 58, bottom = 182, y = (row: number) => top + ((row + 0.7) * (bottom - top)) / (rungs.length + 0.4), trail = climb(rungs, start), half = Math.ceil(rungs.length * 0.6)
    const color = trail.slice(0, half + 1).flatMap((to, i): number[][] => (i ? [[x(trail[i - 1]), y(i - 1)], [x(to), y(i - 1)]] : [[x(start), top]]))
    return svg(W, H, back('#dcefc2') + box(x(start) - 38, 1, 76, 58, '#ffd76a', 14) + ids.map((who, i) => put(`dino:${who}`, x(i) - 29, 0, 58)).join('') + [0, 1, 2, 3].map(i => line([[x(i), top], [x(i), bottom]], '#2f7d3a', 9) + line([[x(i), top], [x(i), bottom]], '#5fae57', 4)).join('')
      + rungs.map((row, i) => row.map(r => line([[x(r), y(i)], [x(r + 1), y(i)]], '#2f7d3a', 9) + line([[x(r), y(i)], [x(r + 1), y(i)]], '#5fae57', 4)).join('')).join('') + (help ? line(color, '#e4561c', 7) : '') + goals.map((g, i) => `<circle cx="${x(i)}" cy="210" r="27" fill="#fffaf0"/>` + put(g, x(i) - 22, 188, 44)).join(''))
  },
  pair: ({ sum, pairs }, help) => {
    const slots = (n: number, x: number, y: number, size: number, first = 0, second = 0) => box(x - 5, y - 5, size * 5 + 10, Math.ceil(n / 5) * size * 1.1 + 10, '#c99f62', 10) + Array.from({ length: Math.max(n, first + second) }, (_, i) => {
      // Eggs that find no place lie beside the box.
      const [u, v] = i < n ? [i % 5, Math.floor(i / 5)] : [5.6 + ((i - n) % 2), Math.floor((i - n) / 2)], place = [x + u * size, y + v * size * 1.1]
      return i < first + second ? put(i < first ? 'egg' : 'blueEgg', place[0], place[1], size) : `<ellipse cx="${place[0] + size / 2}" cy="${place[1] + size / 2}" rx="${size * 0.33}" ry="${size * 0.4}" fill="#a67c40"/>`
    }).join('')
    if (!help) return svg(W, H, back('#d6ecb8') + slots(sum, 98, sum > 5 ? 62 : 90, 50) + stand('para', 46, 206, 88) + text(46, 104, 50, String(sum), '#c0401a'))
    return svg(W, H, back('#d6ecb8') + pairs.map(([a, b], i) => text(88 + (i % 2) * 180, 28 + Math.floor(i / 2) * 118, 22, `${a}と ${b}`) + slots(sum, 20 + (i % 2) * 180, 42 + Math.floor(i / 2) * 118, 21, a, b)).join(''))
  },
  latin: ({ marks, cells, at }, help) => {
    const n = marks.length, size = n === 3 ? 72 : 55, left = 16, top = (H - n * size) / 2
    return svg(W, H, back('#dcefc2') + cells.flatMap((row, y) => row.map((who, x) => box(left + x * size + 2, top + y * size + 2, size - 4, size - 4, help && (x === at[0]) !== (y === at[1]) ? '#ffd23f' : '#fffaf0', 9, 'stroke="#b5a37c" stroke-width="2"') + (who ? dino(who, left + x * size + 4, top + y * size + 4, size - 8) : x === at[0] && y === at[1] ? wanted(left + x * size + 6, top + y * size + 6, size - 12) : ''))).join('')
      + box(256, 8, 98, H - 16, '#b7d98f', 14) + text(305, 32, 17, 'なかま') + marks.map((who, i) => dino(who, 305 - (n === 3 ? 31 : 25), 38 + (i * 192) / n, n === 3 ? 62 : 50)).join(''))
  },
  read: ({ word }, help) => said(tablet(word.char) + (help ? square(word.pic) : ''), `${word.before}<b>${word.char}</b>${word.after}`),
  find: ({ word }) => said(square(word.pic), `${word.before}<b>${word.read}</b>${word.after}`),
  words: ({ pic, before, word, after, other }, help) => said(square(pic) + (help ? svg(40, 100, line([[8, 50], [32, 50]], '#e4561c', 7) + poly([[2, 50], [14, 40], [14, 60]], '#e4561c', 0) + poly([[38, 50], [26, 40], [26, 60]], '#e4561c', 0)) + square(other!) : ''), `${before} <b>${word}</b>${after}`),
  group: ({ name }) => svg(W, H, back('#d6ecb8') + box(68, 150, 14, 84, '#6b3f1c', 4) + box(278, 150, 14, 84, '#6b3f1c', 4) + box(22, 34, 316, 134, '#8a5a2c', 18) + box(30, 42, 300, 118, '#e0b878', 13) + lines(name).map((l, i, all) => text(180, 112 - (all.length - 1) * 18 + i * 38, Math.min(33, 280 / l.length), l)).join('') + put('digger', 152, 172, 62)),
  blank: ({ pic, before, after }) => said(pic.includes('+') ? couple(pic) : square(pic), `${before}<b class="gap">？</b>${after}`),
  chain: ({ words }, help) => {
    const wide = W / words.length, size = Math.min(wide - 30, 112), last = words.findLastIndex(w => w !== null)
    return svg(W, H, back('#cfe9f7') + words.map((w, i) => {
      const x = wide * (i + 0.5), label = w && cardOf(w).text!, own = w === null ? wanted(x - 40, 76, 80) : box(x - size / 2 - 4, 40, size + 8, size + 52, '#fffaf0', 16) + put(id(w), x - size / 2 + 4, 44, size - 8)
        + `<text x="${x}" y="${size + 76}" font-size="${Math.min(27, (size - 4) / label!.length)}" text-anchor="middle" fill="${INK}">${help && i === last ? `${label!.slice(0, -1)}<tspan fill="#e4561c" text-decoration="underline">${label!.at(-1)}</tspan>` : label}</text>`
      return own + (i ? `<path transform="translate(${wide * i} 116)" d="M-11-6H1v-9L13 0 1 15V6h-12z" fill="#e4561c"/>` : '')
    }).join(''))
  },
  story: ({ dino: who, lines, at }, help) => `<div class="story">${lines.map((l, i) => `<p${help && i === at ? ' class="here"' : ''}>${l}</p>`).join('')}<img src="poster:${who}" alt=""></div>`,
}
/** A long name on two lines. */
const lines = (name: string) => {
  const words = name.split(' ')
  return name.length < 10 ? [name] : [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')]
}

/** The question as HTML, with `help` for a child that got stuck. */
export const drawBoard = (scene: Scene, help: boolean): string => (DRAW[scene.kind] as (s: Scene, help: boolean) => string)(scene, help)

const chart = (spots: Spot[]) => box(1, 1, 98, 98, '#4aa8dc', 12) + Array.from({ length: 9 }, (_, i) => box(6 + (i % 3) * 30, 6 + Math.floor(i / 3) * 30, 28, 28, '#9fd07a', 5)).join('') + spots.map(s => put(s.thing, 7 + s.x * 30, 7 + s.y * 30, 26)).join('')
/** Blocks from right above. The corner that is in front stays in front. */
const above = (map: Grid) => {
  const s = 98 / (map.length + map[0].length), at = (x: number, y: number) => [50 + ((x - y) * s) + ((map.length - map[0].length) * s) / 2, 1 + (x + y) * s]
  return map.map((row, y) => row.map((c, x) => poly([at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)], c ? '#c98a48' : '#fff3d8', 2)).join('')).join('')
}
/** The picture on a card. */
export function drawLook(look: Look): string {
  if ('dino' in look) return svg(100, look.turn === undefined ? 87 : 100, dino(look.dino, 0, look.turn === undefined ? -6.5 : 0, 100, look))
  if ('thing' in look) return svg(100, 100, put(look.thing, 2, 2, 96))
  if ('map' in look) return svg(100, 100, above(look.map))
  if ('spots' in look) return svg(100, 100, chart(look.spots))
  // All of one scale, or the size would tell.
  if ('shape' in look) return svg(86, 86, middle(look.shape, 43, 43, 20, FOSSIL))
  // As on the steps for winners: the first above, the second and the third below.
  return svg(204, 176, look.order.map((who, i) => {
    const x = [54, 2, 106][i], y = i ? 82 : -4
    return dino(who, x, y, 96) + `<circle cx="${x + 12}" cy="${y + 22}" r="15" fill="#e4561c"/>` + text(x + 12, y + 30, 22, String(i + 1), '#fff')
  }).join(''))
}
/** What stands on the card of a genre: something to do with it, and an animal that likes it. */
export const GENRE_ART: Record<Genre | 'all', string> = Object.fromEntries(([
  ['calc', 'trex', put('egg', 0, 38, 44) + text(54, 72, 34, '＋', '#fff') + put('blueEgg', 64, 38, 44)],
  ['space', 'brachio', fitted([[2, 1], [1, 1]], 0, 12, 106, 84, STONE, false)],
  ['info', 'tricera', box(4, 14, 100, 80, '#fffaf0', 10) + [3, 1, 2].map((n, i) => Array.from({ length: n }, (_, k) => put('egg', 14 + i * 28, 66 - k * 24, 24)).join('')).join('')],
  ['search', 'raptor', put('map', 4, 8, 92)],
  // The first pictures that became letters: a mountain, scratched into stone.
  ['kanji', 'ankylo', box(6, 10, 88, 84, '#8d7a66', 14) + box(6, 10, 88, 78, '#efe3cb', 14) + line([[20, 74], [32, 44], [40, 60], [50, 24], [60, 60], [68, 44], [80, 74]], '#c0401a', 7) + line([[18, 76], [82, 76]], '#c0401a', 7)],
  ['words', 'para', put('book', 2, 14, 88) + `<path d="M66 4h34q8 0 8 8v18q0 8-8 8H86l-10 10V38H66q-8 0-8-8V12q0-8 8-8z" fill="#fff" stroke="${INK}" stroke-width="3"/>` + text(83, 30, 22, 'あ')],
  ['all', 'ptera', put('star', 4, 4, 92)],
] as const).map(([genre, who, art]) => [genre, svg(200, 100, art + dino(who, 102, 0, 98))])) as Record<Genre | 'all', string>

/** はなまる, the flower a teacher draws around a right answer. */
export const FLOWER = svg(100, 100, `<path d="M50 50c4-6 12-1 10 6-3 11-19 11-23 0-5-15 9-28 23-25 17 4 23 23 14 37-11 16-36 15-45-2" fill="none" stroke="#d8261c" stroke-width="5" stroke-linecap="round"/><path d="${Array.from({ length: 9 }, (_, i) => {
  const a = (i * Math.PI) / 4 - 2, at = `${(50 + Math.cos(a) * 34).toFixed(1)} ${(50 + Math.sin(a) * 34).toFixed(1)}`
  return i ? `A13.5 13.5 0 0 1 ${at}` : `M${at}`
}).join('')}" fill="none" stroke="#d8261c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`)
