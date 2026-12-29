import { poster, type Screen } from '../app.ts'
import type { Course } from '../core/course.ts'
import { STAGES, type StageId } from '../core/questions.ts'
import { GENRES, type Genre } from '../core/quiz.ts'
import { starsOf } from '../core/save.ts'
import { play } from '../sound.ts'
import { GENRE_ART } from './boards.ts'
import { dig } from './dig.ts'
import { fight } from './fight.ts'
import { drawn, h, picture } from './dom.ts'

export const GENRE_NAMES: Record<Genre | 'all', string> = { calc: 'けいさん', space: 'くうかん', info: 'じょうほう', search: 'たんさく', kanji: 'かんじ', words: 'こくご', all: 'ぜんぶ' }
export const STAGE_NAMES: Record<StageId, [name: string, example: string]> = {
  1: ['10までの たしざん', '3＋4'], 2: ['くりあがりの たしざん', '7＋5'], 3: ['ひきざん', '9－3'], 4: ['ぜんぶ ミックス', '＋－'],
}
type Mode = 'dig' | 'fight'
const enter = (mode: Mode, course: Course) => (mode === 'dig' ? dig : fight)(course)

const stars = (clears: number) => {
  const have = starsOf(clears)
  return h('span.stars', { role: 'img', 'aria-label': `ほし ${have}こ` }, ...[1, 2, 3].map(n => {
    const star = picture('star')
    star.classList.toggle('on', n <= have)
    return star
  }))
}

/** What today? A bit of everything, or one of the six genres. Those that parents have turned off are not there. */
export const genres = (mode: Mode): Screen => (app, root) => {
  const { clears, off } = app.save, on = GENRES.filter(g => !off.includes(g))
  root.dataset.screen = 'genres'
  app.stage.place(mode === 'dig' ? 'mori' : 'kazan')
  app.stage.stop()
  const card = (genre: Genre | 'all') => {
    const button = h('button.genre', { onclick: () => (play('tap'), app.go(genre === 'calc' ? stages(mode) : enter(mode, genre))) },
      drawn('div.look', GENRE_ART[genre], poster), h('span', {}, GENRE_NAMES[genre]), stars(genre === 'calc' ? sums(clears) : clears[genre]))
    button.classList.add(genre)
    return button
  }
  const list = h('div.genres', {}, ...(on.length > 1 ? [card('all')] : []), ...on.map(card))
  list.dataset.count = String(on.length)
  root.append(app.bar(h('h2', {}, 'どれで あそぶ？')), list)
}

/** Which sums? The same four cards for the egg and for the battle. */
export const stages = (mode: Mode): Screen => (app, root) => {
  root.dataset.screen = 'stages'
  app.stage.place(mode === 'dig' ? 'mori' : 'kazan')
  app.stage.stop()
  root.append(
    app.bar(h('h2', {}, 'どれに する？')),
    h('div.levels', {}, ...STAGES.map(id => {
      const [name, example] = STAGE_NAMES[id]
      return h('button.level', { onclick: () => (play('tap'), app.go(enter(mode, id))) }, h('b', {}, example), h('span', {}, name), stars(app.save.clears[id]))
    })),
  )
}

/** Rounds of all four stages: the stars on the card of けいさん. */
const sums = (clears: Record<Course, number>) => STAGES.reduce((n, s) => n + clears[s], 0)
/** Notes a finished round and says whether it brought a new star, on its own card or on the one of けいさん. */
export function finish({ save: { clears } }: Parameters<Screen>[0], course: Course): boolean {
  const shown = () => starsOf(clears[course]) + (typeof course === 'number' ? starsOf(sums(clears)) : 0), before = shown()
  clears[course]++
  return shown() > before
}
