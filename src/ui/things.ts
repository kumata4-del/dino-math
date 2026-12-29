import { THINGS, type Thing } from '../core/things.ts'

/** Pictures as SVG text, each in a square of 100. Nothing here touches the page, so the tests can look at them too. */
const INK = '#4a2a12'
const p = (d: string, fill = 'none', more = '') => `<path d="${d}" fill="${fill}" ${more}/>`
const o = (x: number, y: number, r: number, fill: string, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`
const bare = 'stroke="none"'
const thin = (color: string, width = 3) => `stroke="${color}" stroke-width="${width}"`
const turn = (deg: number, what: string) => `<g transform="rotate(${deg} 50 50)">${what}</g>`

/** A poster of a dinosaur: `poster:` becomes the address of the file when the picture is put on the page. */
const image = (id: string) => `<image href="poster:${id}" width="440" height="380"/>`
export interface DinoLook { flip?: boolean; over?: boolean; dark?: boolean; turn?: number }
/** A dinosaur in a square of `size`, turned about its middle. They all look to the right. */
export const dino = (id: string, x: number, y: number, size: number, { flip, over, dark, turn = 0 }: DinoLook = {}) => {
  const k = size / 440
  return `<g transform="translate(${x + size / 2} ${y + size / 2}) rotate(${turn * 90}) scale(${flip ? -k : k} ${over ? -k : k}) translate(-220 -190)" ${dark ? 'filter="url(#dark)"' : ''}>${image(id)}</g>`
}
/** Turns everything into its shadow. Safari knows no CSS filters inside of a picture, so it is one of its own. */
const DARK = '<filter id="dark" x="0" y="0" width="1" height="1"><feColorMatrix values="0 0 0 0 .13 0 0 0 0 .08 0 0 0 0 .05 0 0 0 1 0"/></filter>'
/** A part of a poster. */
const crop = (id: string, x: number, y: number, size: number) => `<svg width="100" height="100" viewBox="${x} ${y} ${size} ${size}">${image(id)}</svg>`

const eggAt = (x: number, y: number, size: number, fill = '#fff1d0', spots = '#f0762b') => `<g transform="translate(${x} ${y}) scale(${size / 100})">${p('M50 8c21 0 33 31 33 52a33 33 0 0 1-66 0C17 39 29 8 50 8z', fill)}${spots && o(40, 38, 6, spots, bare) + o(62, 50, 5, spots, bare) + o(43, 70, 6, spots, bare) + o(64, 74, 4, spots, bare)}</g>`
const eggs = (n: number) => {
  const wide = n < 4 ? n : n < 5 ? 2 : n < 7 ? 3 : n < 9 ? 4 : 5, tall = Math.ceil(n / wide), size = Math.min(100 / wide, 100 / tall, 62)
  return Array.from({ length: n }, (_, i) => eggAt(50 - (wide * size) / 2 + (i % wide) * size, 50 - (tall * size) / 2 + Math.floor(i / wide) * size, size)).join('')
}
const tree = (x: number, y: number, size: number) => `<g transform="translate(${x} ${y}) scale(${size / 100})">${p('M44 56h12l3 38H41z', '#8a5a2c')}${p('M50 6c14 0 20 9 20 16 12 1 18 10 16 20-2 11-12 16-22 15H36c-10 1-20-4-22-15-2-10 4-19 16-20 0-7 6-16 20-16z', '#3f9b4a')}${p('M34 34q6-8 14-7M54 44q8 2 12-4', 'none', thin('#7cc765', 4))}</g>`
const volcano = (lava = true) => p('M6 90 36 34h28l30 56z', '#8d6248') + p('M36 34h28l7 13-9 8-7-7-8 12-7-10-10-3z', lava ? '#ff6a1f' : '#a77b5e') + (lava ? p('M50 30c-3-8 3-10 0-18M38 28c-6-5-3-10-8-15M62 28c6-5 3-10 8-15', 'none', thin('#ff9a2f', 6)) : '')
const sun = (x: number, y: number, r: number) => Array.from({ length: 8 }, (_, i) => p(`M${x} ${y - r * 1.25}V${y - r * 1.62}`, 'none', `${thin('#ff9a1f', r / 4)} transform="rotate(${i * 45} ${x} ${y})"`)).join('') + o(x, y, r, '#ffc93c')
const moon = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})">${p('M62 10a42 42 0 1 0 28 56A34 34 0 0 1 62 10z', '#ffdf6b')}</g>`
const cloud = (x: number, y: number, k: number, fill = '#fff') => `<g transform="translate(${x} ${y}) scale(${k})">${p('M26 74a18 18 0 0 1-2-36 24 24 0 0 1 46-6 21 21 0 0 1 6 42z', fill)}</g>`
const star = (x: number, y: number, r: number, fill = '#ffc93c', more = '') => p(Array.from({ length: 10 }, (_, i) => `${i ? 'L' : 'M'}${(x + Math.sin((i * Math.PI) / 5) * (i % 2 ? r * 0.45 : r)).toFixed(1)} ${(y - Math.cos((i * Math.PI) / 5) * (i % 2 ? r * 0.45 : r)).toFixed(1)}`).join('') + 'z', fill, more)
const flame = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})">${p('M50 6c4 18 28 28 28 56a28 30 0 0 1-56 0c0-14 8-20 12-32 6 4 8 8 9 14 6-10 9-22 7-38z', '#ff6a1f')}${p('M50 48c3 10 14 15 14 27a14 15 0 0 1-28 0c0-11 11-15 14-27z', '#ffd23f', bare)}</g>`
const ammonite = (x: number, y: number, size: number, fill = '#d99a4e') => {
  const at = (a: number, r: number) => `${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}`, line = (from: number, to: number, r: (a: number) => number) => Array.from({ length: 60 }, (_, i) => from + ((to - from) * i) / 59).map((a, i) => `${i ? 'L' : 'M'}${at(a, r(a))}`).join('')
  const grown = (a: number) => 4 + a * 2.45, ribs = Array.from({ length: 13 }, (_, i) => 12.2 + i * 0.5).map(a => `M${at(a, grown(a) * 0.7)}L${at(a, grown(a) * 0.96)}`).join('')
  return `<g transform="translate(${x} ${y}) scale(${size / 100})">${o(50, 50, 43, fill)}${p(line(0, 18.4, a => Math.min(43, grown(a) * 0.95)), 'none', thin(INK, 3.5))}${p(ribs, 'none', thin(INK, 2.5))}</g>`
}
const house = (x: number, y: number, k: number, roof = '#c9302a') => `<g transform="translate(${x} ${y}) scale(${k})">${p('M20 46h60v44H20z', '#fbe3b0')}${p('M10 50 50 14l40 36z', roof)}${p('M42 90V64h16v26z', '#8a5a2c')}</g>`
const rock = (x: number, y: number, k: number) => `<g transform="translate(${x} ${y}) scale(${k})">${p('M10 86 18 46 40 22l30 4 20 30 2 30z', '#a59a8e')}${p('M40 22l6 24-28 0M46 46l22 12 22-2M46 46 38 86', 'none', thin('#7d7369', 3))}</g>`
const cave = (inside = '') => p('M4 92C4 40 24 14 52 14s44 26 44 78z', '#8f8478') + p('M24 92c0-30 10-46 26-46s26 16 26 46z', '#2a1c14') + inside
const arrow = (x: number, y: number, k: number, deg = 0, fill = '#e4561c') => `<g transform="translate(${x} ${y}) scale(${k}) rotate(${deg})">${p('M-34-11H4v-17L36 0 4 28V11h-38z', fill)}</g>`
const ground = (fill = '#c98f4e') => p('M0 84h100v16H0z', fill, bare)
/** A child on a dig, with a hat. `hair` is what tells the two apart. */
const child = (shirt: string, hair = '') => hair + p('M30 98c0-22 8-32 20-32s20 10 20 32z', shirt) + o(50, 46, 20, '#f7cfa0') + p('M24 36c0-20 52-20 52 0z', '#c9a25c') + p('M16 36h68', 'none', thin(INK, 7)) + p('M16 36h68', 'none', thin('#c9a25c', 3)) + o(42, 48, 2.6, INK, bare) + o(58, 48, 2.6, INK, bare) + p('M43 56q7 6 14 0', 'none', thin(INK, 3))
const board = (x: number, y: number, w: number, h: number, text: string, size: number) => p(`M${x} ${y}h${w}v${h}h-${w}z`, '#fffaf0') + `<text x="${x + w / 2}" y="${y + h / 2 + size * 0.36}" font-size="${size}" text-anchor="middle" fill="${INK}" ${bare}>${text}</text>`
const ring = (x: number, y: number, r: number) => o(x, y, r, 'none', thin('#ff5a1f', 5))
const sparkle = (x: number, y: number, r: number) => p(`M${x} ${y - r}q${r * 0.2} ${r * 0.8} ${r} ${r}-${r * 0.8} ${r * 0.2}-${r} ${r}-${r * 0.2}-${r * 0.8}-${r}-${r} ${r * 0.8}-${r * 0.2} ${r}-${r}z`, '#ffd23f', thin('#b07a00', 2))

const DRAWN: Record<Thing, string> = {
  egg: eggAt(0, 0, 100),
  foot: p('M50 95c-13 0-19-10-16-23 2-9-4-14-12-21C12 42 7 30 11 18c2-5 8-4 9 1 3 11 9 18 17 23-2-12-1-23 5-36 3-7 13-7 16 0 6 13 7 24 5 36 8-5 14-12 17-23 1-5 7-6 9-1 4 12-1 24-11 33-8 7-14 12-12 21 3 13-3 23-16 23z', '#a86a34', 'transform="translate(2.5 4) scale(.95)"'),
  bone: turn(-38, p('M27 41h46c-2-14 14-19 19-9 3 6 0 13-5 18 5 5 8 12 5 18-5 10-21 5-19-9H27c2 14-14 19-19 9-3-6 0-13 5-18-5-5-8-12-5-18 5-10 21-5 19 9z', '#fff6e0')),
  fern: p('M50 96Q46 60 54 10', 'none', thin('#2f7d3a', 6)) + Array.from({ length: 6 }, (_, i) => [22 + i * 12, 14 + i * 4.4, 50.5 - i * 0.5]).map(([y, long, x]) => p(`M${x} ${y + 6}q-${long * 0.5}-${14}-${long} 2 ${long * 0.5} 10 ${long}-2zM${x} ${y + 6}q${long * 0.5}-${14} ${long} 2-${long * 0.5} 10-${long}-2z`, '#4fae57', thin('#24652e', 2.5))).join(''),
  ammonite: ammonite(0, 0, 100),
  fang: p('M28 10c20-8 38-4 46 4 4 30-8 60-32 78C46 62 42 36 28 10z', '#fff6e0') + p('M40 20c10 14 13 30 11 46', 'none', thin('#d9bd87', 4)),
  star: star(50, 54, 46),
  meat: turn(-35, p('M66 43h20c2-10 14-10 13 0 4 4 4 10 0 14 1 10-11 10-13 0H66z', '#fff6e0') + p('M8 50c0-22 18-32 38-30 18 2 30 12 30 30S64 78 46 80C26 82 8 72 8 50z', '#b5502a') + p('M20 44c4-9 14-13 24-12', 'none', thin('#e08a5a', 6))),
  fish: p('M66 50 94 26v48z', '#2f7fc2') + p('M6 50c16-28 48-30 66 0-18 30-50 28-66 0z', '#4aa3e0') + o(26, 44, 5, '#fff', thin(INK, 3)) + p('M44 34q10 16 0 32', 'none', thin('#1f6bbd', 4)) + p('M10 56q8 4 12 0', 'none', thin(INK, 3)),
  crab: p('M22 56 6 66M24 66 10 80M78 56l16 10M76 66l14 14', 'none', thin(INK, 5)) + p('M30 44C16 42 8 30 14 16l10 10 8-10c6 12 4 22-2 28zM70 44c14-2 22-14 16-28L76 26l-8-10c-6 12-4 22 2 28z', '#e4492c') + p('M50 38c22 0 32 12 32 24S68 86 50 86 18 74 18 62s10-24 32-24z', '#f0603c') + o(40, 34, 6, '#fff', thin(INK, 3)) + o(60, 34, 6, '#fff', thin(INK, 3)) + p('M38 66q12 10 24 0', 'none', thin(INK, 4)),
  berry: p('M50 40Q46 20 60 8', 'none', thin('#2f7d3a', 5)) + p('M56 18q20-14 32 2-16 14-32-2z', '#4fae57') + o(32, 56, 19, '#c9302a') + o(66, 56, 19, '#d83a32') + o(49, 76, 19, '#e4492c') + [[26, 50], [60, 50], [43, 70]].map(([x, y]) => o(x, y, 4, '#ffc4b0', bare)).join(''),
  // Brown and without dots: the red one is poisonous.
  mushroom: p('M38 56h24c-2 14 2 24 6 34H32c4-10 8-20 6-34z', '#fff1d8') + p('M8 58C8 30 28 12 50 12s42 18 42 46z', '#a8642f') + p('M22 44c4-12 12-18 22-21', 'none', thin('#d29a5e', 5)),
  cone: p('M50 6v14', 'none', thin('#6b3f1c', 7)) + p('M50 14c24 0 32 20 30 42-2 20-14 36-30 38-16-2-28-18-30-38-2-22 6-42 30-42z', '#a8672f') + p('M24 36q13 12 26 0 13 12 26 0M21 54q14 13 29 0 15 13 29 0M28 72q11 12 22 0 11 12 22 0', 'none', thin('#5f3714', 4)),
  apple: p('M50 30Q48 16 56 6', 'none', thin('#6b3f1c', 6)) + p('M58 16q14-12 26-2-10 14-26 2z', '#4fae57') + p('M50 30c12-10 38-6 38 24 0 24-16 40-28 40-6 0-6-3-10-3s-4 3-10 3C28 94 12 78 12 54c0-30 26-34 38-24z', '#dc3a2e') + p('M24 50c0-8 4-13 10-15', 'none', thin('#ff9a8a', 6)),
  rock: rock(0, 0, 1),
  volcano: volcano(),
  tree: tree(0, 0, 100),
  pond: p('M50 28c26 0 46 10 46 26S76 82 50 82 4 70 4 54s20-26 46-26z', '#3b93d6') + p('M22 50q8-6 16 0M50 44q8-6 16 0M44 66q8-6 16 0', 'none', thin('#bfe4ff', 4)),
  flower: p('M50 54v40M50 80q-14-14-26-6 8 16 26 8', '#4fae57', thin('#2f7d3a', 5)) + Array.from({ length: 6 }, (_, i) => `<ellipse cx="50" cy="18" rx="11" ry="14" fill="#ff6a7a" transform="rotate(${i * 60} 50 38)"/>`).join('') + o(50, 38, 10, '#ffc93c'),
  grass: [[-26, 18], [-12, 30], [0, 40], [13, 30], [27, 18]].map(([lean, tall]) => p(`M${50 + lean * 0.7 - 7} 92Q${50 + lean} ${80 - tall} ${50 + lean * 1.7} ${66 - tall * 1.3}Q${52 + lean * 1.2} ${84 - tall * 0.4} ${50 + lean * 0.7 + 7} 92z`, '#4fae57', thin('#24652e', 3))).join(''),
  bamboo: [24, 58].map((x, i) => p(`M${x} ${6 + i * 10}h16v${88 - i * 10}h-16z`, '#6fbf5a') + p(`M${x - 2} ${34 + i * 6}h20M${x - 2} ${62 + i * 6}h20`, 'none', thin('#2f7d3a', 5))).join('') + p('M40 34q18-16 26-4-12 10-26 4zM74 60q14-14 22-2-10 8-22 2z', '#4fae57', thin('#24652e', 3)),
  sun: sun(50, 50, 28),
  moon: moon(-4, 0, 1),
  cloud: cloud(0, 0, 1),
  rain: cloud(4, -12, 0.92, '#cfd9e2') + [[26, 64], [46, 69], [66, 64], [36, 80], [58, 83]].map(([x, y]) => p(`M${x} ${y}l-5 12`, 'none', thin('#2f8fdc', 6))).join(''),
  flame: flame(0, 0, 1),
  ice: p('M20 34 50 16l30 18v34L50 86 20 68z', '#bfe9ff') + p('M20 34l30 16 30-16M50 50v36', 'none', thin('#5fb4dc', 4)) + p('M28 44v14', 'none', thin('#fff', 5)),
  drop: p('M50 6c14 24 28 38 28 56a28 28 0 0 1-56 0C22 44 36 30 50 6z', '#4aa8ea') + p('M34 62c0 9 5 15 12 17', 'none', thin('#d6f0ff', 6)),
  wave: p('M4 62C16 24 50 12 78 30c-18-2-26 8-24 18 14-6 30 0 42 14v26H4z', '#3b93d6') + p('M18 62c8-16 20-22 32-22M20 78q14-10 28 0t28 0', 'none', thin('#d6f0ff', 5)),
  river: p('M34 6c30 14-26 28 6 44s-6 28-24 44h62c10-16 26-26 0-42S70 22 60 6z', '#3b93d6') + p('M50 18q8 6 2 12M56 52q10 6 4 14M42 82q8-8 14-10', 'none', thin('#bfe4ff', 4)),
  dragonfly: '<g transform="translate(1 4) scale(.94)">' + turn(35, ['M48 34C26 14 6 16 8 24s20 16 40 14zM52 34c22-20 42-18 40-10S72 40 52 38zM48 42C28 40 10 48 14 55s24 2 34-9zM52 42c20-2 38 6 34 13s-24 2-34-9z'].map(d => p(d, '#cdeeff', thin('#4a86a8', 3))).join('') + p('M47 30h6l2 60q-5 6-10 0z', '#d8431d') + o(50, 25, 9, '#e4561c') + o(45, 22, 3.4, INK, bare) + o(55, 22, 3.4, INK, bare)) + '</g>',
  butterfly: p('M48 48C36 14 6 10 8 32s20 28 40 20zM52 48c12-34 42-38 40-16s-20 28-40 20z', '#ff8a3c') + p('M48 52C26 52 14 66 22 80s24 4 26-24zM52 52c22 0 34 14 26 28s-24 4-26-24z', '#ffc93c') + p('M46 34h8v46q-4 6-8 0z', INK, bare) + p('M48 34Q44 20 36 18M52 34q4-14 12-16', 'none', thin(INK, 3)),
  bird: p('M88 40 74 34c-4-12-20-16-30-6L8 60l22 2c8 16 34 18 44 2 6-8 6-14 4-20z', '#4aa3e0') + p('M34 52c10-6 22-4 28 4-8 10-22 10-28-4z', '#2f7fc2') + p('M76 36 94 42 77 46z', '#ffb01f') + o(64, 36, 3.6, INK, bare) + p('M46 74v14M58 74v14', 'none', thin(INK, 4)),
  turtle: p('M76 60c4-14 20-14 20-2 0 10-10 14-22 10z', '#8cc46a') + p('M20 68c-6 6-8 14-4 18h12l6-14M66 72l4 14h12c2-6-2-14-8-18', '#8cc46a') + p('M12 70C12 40 30 24 48 24s34 16 34 46z', '#5a8f3c') + p('M30 70l6-22h22l8 22M36 48l-10-10M58 48l10-10', 'none', thin('#37601f', 4)) + o(88, 56, 2.6, INK, bare),
  crocodile: p('M4 62c10-12 22-16 38-16l8-10 10 8 36 8c2 6 0 10-4 12H62l-4 14H48l-2-10H28l-4 10H14l0-10z', '#5a9e48') + p('M62 62l4-7 5 7 5-7 5 7 5-7 4 7', '#fff', thin(INK, 2.5)) + o(54, 44, 3.4, INK, bare) + p('M12 58l5-7 5 5 5-7 5 5 5-7', 'none', thin('#37601f', 3)),
  dog: p('M24 34C10 30 6 44 10 60c6 4 12 0 14-8M76 34c14-4 18 10 14 26-6 4-12 0-14-8', '#8a5a2c') + p('M50 18c22 0 30 14 30 34S68 88 50 88 20 72 20 52s8-34 30-34z', '#e0a860') + `<ellipse cx="50" cy="68" rx="17" ry="14" fill="#fff1d8"/>` + o(38, 48, 4, INK, bare) + o(62, 48, 4, INK, bare) + `<ellipse cx="50" cy="61" rx="6.5" ry="4.5" fill="${INK}"/>` + p('M50 66v5q-6 6-11 2M50 71q6 6 11 2', 'none', thin(INK, 3)),
  jeep: p('M30 26h34l12 22H30z', '#bfe4ff') + p('M8 48h84v24H8z', '#4f9b4a') + p('M48 26v22', 'none', thin(INK, 4)) + p('M8 60h84', 'none', thin('#2f6b2c', 4)) + [28, 72].map(x => o(x, 74, 14, '#3a3a3a') + o(x, 74, 5, '#d9d9d9', bare)).join('') + o(88, 54, 4, '#ffd23f', thin(INK, 2)),
  house: house(0, 0, 1),
  map: p('M8 22 36 12l28 10 28-10v66L64 88 36 78 8 88z', '#f5dfa8') + p('M36 12v66M64 22v66', 'none', thin('#c9a25c', 3)) + p('M18 66q10-20 24-14t18-14', 'none', `${thin('#8a5a2c', 4)} stroke-dasharray="6 7"`) + p('M70 32l12 12m0-12L70 44', 'none', thin('#d8261c', 6)),
  ear: p('M34 90c-8-8-4-22-10-34C14 34 28 8 54 8c24 0 34 18 30 36-4 16-18 18-22 32-4 16-20 22-28 14z', '#f7cfa0') + p('M38 46c-2-16 8-24 18-23 14 2 16 18 6 26-10 7-16 8-14 20', 'none', thin('#b5713c', 5)),
  cave: cave(),
  crown: p('M10 78 6 28l22 20L50 14l22 34 22-20-4 50z', '#ffc93c') + p('M10 78h80v12H10z', '#f0a400') + o(50, 60, 7, '#d8261c') + o(27, 64, 5, '#2b86cf') + o(73, 64, 5, '#2b86cf'),
  book: p('M50 22C38 12 22 12 8 16v66c14-4 30-4 42 6 12-10 28-10 42-6V16c-14-4-30-4-42 6z', '#fffaf0') + p('M50 22v66M18 32q12-2 22 3M18 46q12-2 22 3M60 35q10-5 22-3M60 49q10-5 22-3', 'none', thin('#b08a5a', 4)) + eggAt(17, 52, 26) + eggAt(60, 52, 26),
}

/** Pictures that need more than one thing, mostly for kanji and opposites. */
const SCENES: Record<string, string> = {
  ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`eggs${i + 1}`, eggs(i + 1)])),
  ground: p('M0 40h100v60H0z', '#a86a34', bare) + p('M0 40h100', 'none', thin('#4fae57', 9)) + `<svg x="24" y="44" width="52" height="52" viewBox="0 0 100 100">${DRAWN.bone}</svg>` + [[12, 60], [88, 66], [16, 88], [84, 90]].map(([x, y]) => o(x, y, 4, '#7d4a20', bare)).join(''),
  trees2: tree(-4, 14, 60) + tree(44, 14, 60),
  trees3: tree(22, -2, 58) + tree(-6, 36, 60) + tree(46, 36, 60),
  ammoniteRock: rock(0, 0, 1) + ammonite(27, 36, 48, '#d9b98a'),
  skyPtera: cloud(-2, 50, 0.5) + cloud(56, 4, 0.42) + dino('ptera', 4, 6, 92),
  mouth: crop('trex', 318, 62, 112),
  eye: crop('trex', 302, 52, 62),
  claws: crop('therizino', 238, 176, 196),
  tailTip: crop('stego', 8, 110, 100) + ring(26, 38, 22),
  digger: child('#4f9b4a') + p('M78 92 90 44', 'none', thin('#8a5a2c', 6)) + p('M84 36q12-4 14 14l-14 4z', '#c4ccd4'),
  boy: child('#2f7fc2'),
  girl: child('#e85a86', p('M28 40C14 56 16 78 26 84l10-22zM72 40c14 16 12 38 2 44L64 62z', '#6b3f1c')),
  baby: dino('trex', 10, 4, 80) + p('M22 74l8-9 8 9 8-10 8 10 8-10 8 10 8-9c4 20-10 31-28 31S18 94 22 74z', '#fff1d0') + o(40, 86, 5, '#f0762b', bare) + o(60, 88, 4, '#f0762b', bare),
  big: dino('brachio', -4, -2, 92) + dino('raptor', 66, 64, 34),
  small: dino('brachio', 11, -2, 92) + ring(21, 79, 18) + eggAt(7, 64, 28),
  tiny: dino('brachio', -4, -2, 92) + dino('raptor', 61, 59, 38) + ring(79, 79, 18),
  longNeck: crop('brachio', 260, 0, 176),
  shortNeck: crop('ankylo', 262, 90, 172),
  thickLeg: crop('brachio', 100, 240, 130),
  thinLeg: crop('ptera', 160, 268, 90),
  fast: dino('raptor', 14, 14, 84) + p('M5 36h15M3 50h11M7 64h13', 'none', thin('#5aa9dc', 5)),
  slow: dino('ankylo', 4, 10, 92) + p('M16 88h.1M34 88h.1M52 88h.1M70 88h.1', 'none', thin('#a86a34', 8)),
  heavy: p('M10 82h80', 'none', thin('#7d7369', 10)) + p('M24 82l-6 12M50 84v12M76 82l6 12', 'none', thin('#7d7369', 5)) + dino('tricera', 6, -4, 88),
  light: p('M20 88q10-10 20 0t20 0 20 0', 'none', thin('#9ad4f5', 5)) + dino('ptera', 8, -4, 84),
  tall: volcano() + p('M94 86V34', 'none', thin('#e4561c', 5)) + p('M86 42l8-12 6 12', '#e4561c', bare),
  low: p('M0 88h100', 'none', thin('#4fae57', 8)) + rock(28, 52, 0.42) + dino('brachio', 30, -4, 74),
  deep: p('M0 14h100v86H0z', '#1a5f9e', bare) + p('M0 14q12-9 25 0t25 0 25 0 25 0', 'none', thin('#9ad4f5', 5)) + p('M0 92h100v8H0z', '#7d6a4a', bare) + dino('mosa', 10, 34, 84),
  shallow: p('M0 78h100v22H0z', '#7cc4ec', bare) + p('M0 78q12-8 25 0t25 0 25 0 25 0', 'none', thin('#3b93d6', 4)) + `<svg x="24" y="30" width="54" height="54" viewBox="0 0 100 100">${DRAWN.crab}</svg>`,
  above: rock(8, 28, 0.76) + dino('trex', 16, -10, 72),
  below: tree(1, -2, 102) + dino('stego', 40, 46, 56) + ground('#4fae57'),
  treeAbove: tree(4, 18, 82) + dino('ptera', 28, -8, 60),
  resting: tree(-9, -2, 94) + ground('#4fae57') + dino('stego', 34, 36, 68),
  front: dino('para', 2, 6, 96) + ring(76, 34, 20),
  behind: dino('para', 2, 6, 96) + ring(21, 48, 18),
  inside: p('M50 4c25 0 39 36 39 58a39 36 0 0 1-78 0C11 40 25 4 50 4z', '#fff1d0') + p('M50 24c17 0 26 22 26 38a26 25 0 0 1-52 0c0-16 9-38 26-38z', '#ffd98a', bare) + dino('trex', 23, 36, 54),
  hatching: dino('tricera', 14, -6, 72) + p('M12 58l10-10 10 10 9-11 9 11 9-11 9 11 10-10 10 10c2 26-14 38-38 38S10 84 12 58z', '#fff1d0') + o(34, 76, 6, '#f0762b', bare) + o(62, 72, 5, '#f0762b', bare) + o(50, 88, 4, '#f0762b', bare),
  whiteEgg: eggAt(0, 0, 100, '#fff', ''),
  blueEgg: eggAt(0, 0, 100, '#8fd4fb', '#2b86cf'),
  hundred: p('M4 88h92l-8 10H12z', '#a86a34') + [[5, 66], [4, 50], [3, 35], [2, 20]].flatMap(([n, y]) => Array.from({ length: n }, (_, i) => eggAt(50 - n * 8.5 + i * 17, y - 2, 26, '#fff1d0', ''))).join('') + board(56, 2, 42, 24, '100', 19),
  nightSky: p('M0 0h100v100H0z', '#1d2f63', bare) + Array.from({ length: 26 }, (_, i) => star(8 + ((i * 37) % 86), 7 + ((i * 53) % 74), 4 + (i % 3) * 1.6, '#ffe27a', bare)).join('') + p('M0 100V88q30-14 54-4t46-6v22z', '#0f1c3f', bare),
  field: p('M2 24h96v68H2z', '#a7d86a') + p('M4 46h92M4 69h92M34 24v68M66 24v68', 'none', thin('#8a5a2c', 6)) + [[18, 36], [50, 36], [82, 36], [18, 58], [50, 58], [82, 58], [18, 81], [50, 81], [82, 81]].map(([x, y]) => p(`M${x} ${y + 6}v-11M${x} ${y + 4}l-6-8M${x} ${y + 4}l6-8`, 'none', thin('#2f7d3a', 3))).join(''),
  heaven: p('M0 0h100v100H0z', '#8fd0f5', bare) + sun(24, 22, 12) + cloud(52, -4, 0.46) + cloud(-6, 34, 0.4) + dino('brachio', 16, 16, 88),
  sunset: p('M0 0h100v100H0z', '#ff9a4a', bare) + p('M0 0h100v30H0z', '#e8674a', bare) + o(62, 62, 24, '#ffd23f', bare) + p('M0 78h100v22H0z', '#5a2f22', bare) + dino('trex', 0, 24, 70, { dark: true }),
  power: dino('ankylo', 16, 8, 84) + p('M21 26 29 38 43 32 39 46 53 54 39 58 41 74 29 64 17 74 17 58 3 54 15 46 9 32 21 38z', '#ffd23f', thin('#e4561c', 4)),
  king: dino('trex', 2, 14, 96) + `<svg x="66" y="2" width="30" height="30" viewBox="0 0 100 100">${DRAWN.crown}</svg>`,
  leftVolcano: `<svg x="0" y="4" width="62" height="62" viewBox="0 0 100 100">${DRAWN.volcano}</svg>` + arrow(60, 80, 0.6, 180),
  rightSea: `<svg x="38" y="4" width="62" height="62" viewBox="0 0 100 100">${DRAWN.wave}</svg>` + arrow(40, 80, 0.6),
  looking: dino('brachio', -4, 8, 92) + p('M80 26l16-8M82 32h15', 'none', thin('#e4561c', 4)),
  standing: ground('#a86a34') + dino('trex', 0, -2, 100),
  caveOut: cave(dino('raptor', 34, 44, 60)) + arrow(80, 30, 0.42),
  caveIn: cave() + dino('raptor', -2, 46, 56) + arrow(24, 32, 0.42),
  study: ammonite(2, 40, 52) + p('M46 24h48v66H46z', '#fffaf0') + p('M54 38h32M54 50h32M54 62h22', 'none', thin('#b08a5a', 4)) + p('M67 88 89 58l8 6-22 30-10 4z', '#ffc93c'),
  school: p('M6 44h88v48H6z', '#fbe3b0') + p('M30 44 50 26l20 18z', '#c9302a') + p('M36 40h28v52H36z', '#fff1d0') + o(50, 52, 8, '#fff') + p('M50 47v5h4', 'none', thin(INK, 3)) + p('M43 92V72h14v20z', '#8a5a2c') + [14, 72].map(x => p(`M${x} 56h14v12h-14z`, '#9ad4f5')).join('') + p('M50 26V8h18l-5 6 5 6H50', '#e4561c'),
  oldTree: tree(-8, -3, 88) + `<svg x="54" y="54" width="46" height="46" viewBox="0 0 100 100">${p('M16 44v44q34 14 68 0V44z', '#8a5a2c') + `<ellipse cx="50" cy="42" rx="34" ry="20" fill="#f0c88a"/><ellipse cx="50" cy="42" rx="23" ry="13" fill="none" stroke="#b5803c"/><ellipse cx="50" cy="42" rx="12" ry="6.5" fill="none" stroke="#b5803c"/>` + p('M84 60q12-14 12-24-14 4-12 24z', '#4fae57')}</svg>`,
  morning: p('M0 0h100v100H0z', '#ffe0a0', bare) + sun(50, 58, 22) + p('M0 66q50-16 100 0v34H0z', '#6fbf5a', bare) + dino('tricera', 26, 40, 60),
  sleeping: p('M0 0h100v100H0z', '#24366e', bare) + moon(56, 4, 0.36) + star(20, 18, 7, '#ffe27a', bare) + star(40, 32, 5, '#ffe27a', bare) + p('M0 82h100v18H0z', '#1a2650', bare) + dino('stego', 6, 30, 82) + `<text x="66" y="50" font-size="22" fill="#fff" ${bare}>Z</text><text x="82" y="38" font-size="15" fill="#fff" ${bare}>Z</text>`,
  correct: o(50, 50, 40, 'none', thin('#d8261c', 11)),
  lively: dino('trex', 18, 8, 68) + p('M28 74l7-8 7 8 8-9 8 9 7-8 7 8c4 17-8 24-22 24S24 91 28 74z', '#fff1d0') + sparkle(14, 24, 13) + sparkle(88, 18, 10) + sparkle(88, 66, 10) + sparkle(12, 66, 9),
  shell: p('M50 88c-8 0-10-6-16-8C16 74 6 56 10 40c3-4 8-4 10-1-1-12 4-19 12-20 2-7 34-7 36 0 8 1 13 8 12 20 2-3 7-3 10 1 4 16-6 34-24 40-6 2-8 8-16 8z', '#ffd9b0') + p('M50 84V22M44 82 32 28M56 82 68 28M38 78 18 44M62 78 82 44', 'none', thin('#d08a5a', 4)),
  noise: p('M14 62h20l24-24v64L34 78H14z', '#8a5a2c', 'transform="translate(0 -18)"') + p('M68 36q10 16 0 32M80 26q18 26 0 52', 'none', thin('#e4561c', 7)),
  thread: p('M28 22h44v10H28zM28 74h44v10H28z', '#c98f4e') + p('M34 32h32v42H34z', '#e85a86') + p('M34 42l32-6M34 52l32-6M34 62l32-6M34 72l32-6', 'none', thin('#b0325c', 3)) + p('M66 66q24 4 18 22', 'none', thin('#e85a86', 4)),
  meteor: p('M6 9 46 34M22 5 58 28M5 26 34 50', 'none', thin('#ffb52e', 7)) + o(64, 62, 30, '#ff6a1f') + o(66, 64, 21, '#8d4a2a', bare) + o(58, 58, 5, '#5f2f18', bare) + o(74, 68, 6, '#5f2f18', bare) + o(62, 76, 3.5, '#5f2f18', bare),
  circle: o(50, 52, 40, 'none', `${thin('#2f8fdc', 6)} stroke-dasharray="13 11"`) + dino('ptera', 20, 20, 62),
  letter: rock(0, 0, 1) + `<text x="52" y="78" font-size="40" text-anchor="middle" fill="${INK}" ${bare}>あ</text>`,
  paper: p('M20 6h48l14 14v74H20z', '#fffaf0') + p('M30 30h40M30 44h40M30 58h40M30 72h24', 'none', thin('#8a6a4a', 4)) + o(63, 73, 4, 'none', thin('#8a6a4a', 3)),
  nameTag: dino('trex', 14, -10, 74) + board(4, 58, 92, 34, 'ティラノ', 20),
  town: volcano(false).replace('<path', '<path opacity=".5"') + house(-2, 42, 0.44) + house(28, 50, 0.5, '#2f7fc2') + house(58, 42, 0.44, '#4f9b4a') + house(48, 30, 0.3, '#e4a01c'),
  village: tree(-6, 6, 54) + tree(51, 2, 54) + house(4, 48, 0.5, '#b5803c') + house(44, 50, 0.5, '#b5803c'),
  climbUp: volcano() + arrow(80, 44, 0.5, -90),
  climbDown: volcano() + arrow(80, 50, 0.5, 90, '#2b86cf'),
  chest: p('M10 48h80v40H10z', '#a8672f') + p('M10 48c0-26 80-26 80 0z', '#8a4f20') + p('M10 48h80', 'none', thin('#ffc93c', 6)) + p('M42 42h16v18H42z', '#ffc93c'),
  chestOpen: p('M10 40c-2-34 82-34 80 0z', '#8a4f20') + p('M16 40h68v14H16z', '#3a2010', bare) + eggAt(22, 24, 30) + star(64, 38, 12) + o(50, 44, 7, '#d8261c') + p('M10 52h80v38H10z', '#a8672f') + p('M42 50h16v16H42z', '#ffc93c'),
  lost: dino('carno', 10, 11, 78, { turn: 1 }) + [[18, 20, 11], [80, 16, 10], [84, 74, 9]].map(([x, y, r]) => star(x, y, r, '#f0a400', bare)).join(''),
}

/** The picture of this name: a thing, a scene or `dino:trex`. */
export function pic(name: string): string {
  if (name.startsWith('dino:')) return dino(name.slice(5), 0, 0, 100)
  const drawn = (DRAWN as Record<string, string>)[name] ?? SCENES[name]
  if (!drawn) throw new Error(`no picture: ${name}`)
  return drawn
}
/** The same at a place of a larger drawing. */
export const put = (name: string, x: number, y: number, size: number) => `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 100 100" stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${pic(name)}</svg>`
/** A whole picture of its own. */
export const svg = (wide: number, tall: number, inside: string) => `<svg viewBox="0 0 ${wide} ${tall}" aria-hidden="true">${inside.includes('#dark') ? `<defs>${DARK}</defs>` : ''}${inside}</svg>`
export const PICTURES = [...Object.keys(THINGS), ...Object.keys(SCENES)]
