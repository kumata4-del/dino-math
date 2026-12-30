/** Shows any question without playing for it: the real board, cards and styles, only the 3D scene is missing. Opened by tools/boards.py. */
import '../src/style.css'
import { Life, poster, type App } from '../src/app.ts'
import { COURSES, makeQuizzes } from '../src/core/course.ts'
import { KANJI, KANJIS } from '../src/core/kanji.ts'
import type { Level, Random } from '../src/core/questions.ts'
import type { Quiz } from '../src/core/quiz.ts'
import { fresh } from '../src/core/save.ts'
import { STORIES } from '../src/core/stories.ts'
import { blank, BLANKS, opposite, OPPOSITES, story } from '../src/core/words.ts'
import { LEGENDS } from '../src/dino/species.ts'
import { drawn, h } from '../src/ui/dom.ts'
import { ask } from '../src/ui/quiz.ts'
import { PICTURES, svg, put } from '../src/ui/things.ts'
import { dice } from '../tests/dice.ts'

const LEVELS: Level[] = ['easy', 'normal', 'hard']
/** Draws until every question of a stock has come up. */
const all = (make: (level: Level, random: Random) => Quiz, keyOf: (q: Quiz) => string, count: number, seed: number) => {
  const found = new Map<string, Quiz>(), random = dice(seed)
  for (let i = 0; found.size < count && i < 60000; i++) {
    const quiz = make('hard', random)
    found.set(keyOf(quiz), quiz)
  }
  if (found.size < count) throw new Error(`only ${found.size} of ${count}`)
  return [...found.values()]
}
const texts = [
  ...KANJIS.flatMap((make, i) => all(make, q => q.key, KANJI.length, 5 + i)), ...all(opposite, q => q.topic, OPPOSITES.length * 2, 7), ...all(blank, q => q.key, BLANKS.length, 8), ...all((level, random) => story(level, random, LEGENDS.map(l => l.id)), q => q.key + q.ask, STORIES.length * 3, 9),
]
const puzzles = (each: number) => LEVELS.flatMap((level, i) => COURSES.filter(c => typeof c === 'string' && c !== 'all' && c !== 'kanji').flatMap(course => {
  const random = dice(100 + i)
  return Array.from({ length: each }, () => makeQuizzes(course, level, 6, random, [], fresh().tally, [])).flat()
}))

const root = document.getElementById('app')!, save = fresh()
let life = new Life()
/** Puts one question on the page, with `help` as after a tap on ヒント. */
function show(q: Quiz, help: boolean, clock = false): void {
  life.on = false
  life = new Life()
  save.timer = clock
  const view = h('div.view'), panel = h('section.panel'), app = { save, keep() {}, refit() {}, rest() {} } as unknown as App
  root.dataset.screen = 'play'
  root.replaceChildren(h('header.bar', {}, h('button.round'), h('div.middle', {}, h('div.pips', {}, ...Array.from({ length: 5 }, () => h('i')))), h('button.round')), view, panel)
  void ask(app, life, panel, view, q, () => {})
  if (help) panel.querySelector<HTMLButtonElement>('.help')!.click()
}
function gallery(names: string[]): void {
  root.replaceChildren(h('div.gallery', {}, ...names.map(name => h('figure', {}, drawn('div', svg(100, 100, put(name, 0, 0, 100)), poster), h('figcaption', {}, name)))))
  document.head.append(h('style', { textContent: '#app{overflow:auto;background:#d6ecb8}.gallery{display:grid;grid-template-columns:repeat(14,1fr);gap:6px;font-size:12px;text-align:center}.gallery svg{width:100%;height:auto}' }))
}
Object.assign(window, { boards: { texts, puzzles, show, gallery, PICTURES } })
await Promise.all(['Maru', 'Dela'].map(name => document.fonts.load(`1em ${name}`, 'あ')))
document.title = 'ready'
