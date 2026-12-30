import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { brotliDecompressSync } from 'node:zlib'
import { BRAND } from '../src/brand.ts'
import { KANJI } from '../src/core/kanji.ts'
import { KINDS } from '../src/dino/species.ts'

/** The characters a woff2 file can really draw, read from its cmap table. */
function drawn(path: string): Set<number> {
  const file = readFileSync(path), have = new Set<number>()
  let at = 48, start = 0, cmap = -1
  const number = () => {
    let n = 0, byte: number
    do n = (n << 7) | ((byte = file[at++]) & 127)
    while (byte & 128)
    return n
  }
  for (let left = file.readUInt16BE(12); left; left--) {
    const flags = file[at++], tag = flags & 63, outlines = tag === 10 || tag === 11
    if (tag === 63) at += 4
    let size = number()
    if (flags >> 6 !== (outlines ? 3 : 0)) size = number()
    if (tag === 0) cmap = start
    start += size
  }
  const all = brotliDecompressSync(file.subarray(at, at + file.readUInt32BE(20))), table = all.subarray(cmap)
  for (let i = 0; i < table.readUInt16BE(2); i++) {
    const sub = table.subarray(table.readUInt32BE(4 + i * 8 + 4))
    if (sub.readUInt16BE(0) !== 4) continue
    const n = sub.readUInt16BE(6) / 2, get = (row: number, k: number) => 14 + 2 * (row * n + k) + (row ? 2 : 0)
    for (let k = 0; k < n; k++) {
      const last = sub.readUInt16BE(get(0, k)), first = sub.readUInt16BE(get(1, k)), delta = sub.readUInt16BE(get(2, k)), offset = sub.readUInt16BE(get(3, k))
      for (let c = first; c <= last && c < 0xffff; c++) if (offset ? sub.readUInt16BE(get(3, k) + offset + (c - first) * 2) : (c + delta) & 0xffff) have.add(c)
    }
  }
  return have
}

const sources = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.ts')).map(f => join('src', f)).concat('index.html', join('src', 'style.css'))
const words = (text: string) => [...new Set([...text].filter(c => c > ' ' && c !== '\u3000'))]

test('the bundled typeface draws every character of every text', () => {
  const have = drawn('src/assets/fonts/maru.woff2')
  assert.ok(have.size > 250)
  for (const f of sources) assert.deepEqual(words(readFileSync(f, 'utf8')).filter(c => !have.has(c.codePointAt(0)!)), [], `${f}: run tools/make_fonts.py`)
})

test('all 80 kanji of the first school year, every kana and every sign are in the bundled typeface', () => {
  const have = drawn('src/assets/fonts/maru.woff2'), first = '一二三四五六七八九十日月火水木土山川田石空雨天気花草竹林森犬虫貝人口目耳手足大小上下左右中赤青白百千円年王玉金糸音力夕早名文字学校先生本車休見立出入町村正男女子'
  assert.deepEqual([...first].sort(), KANJI.map(k => k.char).sort())
  const kana = [...Array(0x3097 - 0x3041).keys()].flatMap(i => [i + 0x3041, i + 0x30a1]).map(c => String.fromCodePoint(c)).join('')
  assert.deepEqual([...first, ...kana, ...'ー、。「」！？・＋－＝□×％0123456789'].filter(c => !have.has(c.codePointAt(0)!)), [])
})

test('the heavy typeface draws the logo and every shout', () => {
  const have = drawn('src/assets/fonts/dela.woff2')
  const lines = ['quiz', 'fight', 'dig', 'home', 'book', 'prize', 'actors'].flatMap(f => readFileSync(`src/ui/${f}.ts`, 'utf8').split('\n')).filter(l => /shout\(|GOOD =|'roar', '/.test(l))
  const loud = [...lines.flatMap(l => [...l.matchAll(/['`]([^'`]*[ぁ-ヶ][^'`]*)['`]/g)].map(m => m[1])), ...KINDS.flatMap(s => [s.special, ...s.moves.map(m => m.name)]), 'きょうりゅう クエスト', BRAND, '0123456789']
  assert.ok(loud.length > 40, `${loud.length}`)
  assert.deepEqual(words(loud.join('')).filter(c => !have.has(c.codePointAt(0)!)), [])
})

test('a child meets no kanji outside of かんじ, and there only the 80 of the first school year', () => {
  const kanji = /[々〇\u3400-\u9fff\uf900-\ufaff]/gu, first = KANJI.map(k => k.char)
  for (const f of sources) if (f.endsWith('kanji.ts')) assert.deepEqual(readFileSync(f, 'utf8').match(kanji)!.filter(c => !first.includes(c)), [])
  else if (!f.endsWith('grownup.ts')) assert.deepEqual(readFileSync(f, 'utf8').match(kanji), null, f)
})
