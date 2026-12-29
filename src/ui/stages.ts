import type { Screen } from '../app.ts'
import { starsOf } from '../core/save.ts'
import { STAGES, type StageId } from '../core/questions.ts'
import { play } from '../sound.ts'
import { dig } from './dig.ts'
import { fight } from './fight.ts'
import { h, picture } from './dom.ts'

export const STAGE_NAMES: Record<StageId, [name: string, example: string]> = {
  1: ['10までの たしざん', '3＋4'], 2: ['くりあがりの たしざん', '7＋5'], 3: ['ひきざん', '9－3'], 4: ['ぜんぶ ミックス', '＋－'],
}

/** Which sums today? The same four cards for the egg and for the battle. */
export const stages = (mode: 'dig' | 'fight'): Screen => (app, root) => {
  root.dataset.screen = 'stages'
  app.stage.place(mode === 'dig' ? 'mori' : 'kazan')
  app.stage.stop()
  root.append(
    app.bar(h('h2', {}, 'どれに する？')),
    h('div.levels', {}, ...STAGES.map(id => {
      const [name, example] = STAGE_NAMES[id], stars = starsOf(app.save.clears[id])
      return h('button.level', { onclick: () => (play('tap'), app.go((mode === 'dig' ? dig : fight)(id))) },
        h('b', {}, example), h('span', {}, name),
        h('span.stars', { role: 'img', 'aria-label': `ほし ${stars}こ` }, ...[1, 2, 3].map(n => {
          const star = picture('star')
          star.classList.toggle('on', n <= stars)
          return star
        })))
    })),
  )
}

/** Notes a finished round and says whether it brought a new star. */
export function finish(app: Parameters<Screen>[0], stage: StageId): boolean {
  const before = starsOf(app.save.clears[stage]++)
  return starsOf(app.save.clears[stage]) > before
}
