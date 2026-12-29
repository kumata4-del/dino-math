import type { App, Screen } from '../app.ts'
import type { Level } from '../core/questions.ts'
import { fresh, hardest, solvedToday } from '../core/save.ts'
import { play } from '../sound.ts'
import { h } from './dom.ts'

const HOLD = 1500
/** Runs `done` after the button was held down long enough. */
function held(button: HTMLButtonElement, done: () => void): HTMLButtonElement {
  let timer = 0
  const stop = () => {
    clearTimeout(timer)
    button.classList.remove('holding')
  }
  const start = () => {
    stop()
    button.classList.add('holding')
    // The back button may have taken the button away from under the finger.
    timer = window.setTimeout(() => (stop(), button.isConnected && done()), HOLD)
  }
  button.style.setProperty('--hold', `${HOLD}ms`)
  button.onpointerdown = start
  button.onpointerup = button.onpointerleave = button.onpointercancel = button.onblur = stop
  button.oncontextmenu = e => e.preventDefault()
  // A handler that returns false would swallow the Tab key.
  button.onkeydown = e => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) start()
  }
  button.onkeyup = stop
  return button
}

/** The small button in the corner. A short touch only says what to do. */
export function gate(app: App): HTMLElement {
  const button = h('button.gate', {}, 'おとな')
  button.onclick = () => {
    button.textContent = 'ながおし'
    setTimeout(() => (button.textContent = 'おとな'), 1600)
  }
  return held(button, () => app.go(grownup))
}

/** For parents, so it is written the way adults read. */
export const grownup: Screen = (app, root) => {
  const { save, stage } = app, now = new Date()
  root.dataset.screen = 'grownup'
  stage.stop()
  const pick = <T extends string | boolean>(name: string, now: T, options: [T, string][], set: (value: T) => void) =>
    h('fieldset', {}, h('legend', {}, name), ...options.map(([value, label]) => h('label', {}, h('input', { type: 'radio', name, checked: value === now, onchange: () => (set(value), app.keep()) }), h('span', {}, label))))
  const worst = hardest(save, 6)
  const wipe = h('div.wipe', {}, h('button.plain', { onclick: () => {
    wipe.replaceChildren(h('p', {}, 'きょうりゅうも記録もすべて消えます。'), h('div.next', {}, h('button.plain', { onclick: () => app.go(grownup) }, 'やめる'), held(h('button.plain.danger', {}, '長押しで消す'), () => {
      Object.assign(save, { ...fresh(), muted: save.muted })
      app.keep()
      play('tap')
      app.goHome()
    })))
    wipe.scrollIntoView({ block: 'end' })
  } }, 'データを初期化'))
  root.append(
    app.bar(h('h2', {}, '保護者の方へ')),
    h('div.sheet', {},
      h('dl', {},
        h('dt', {}, '今日解いた問題'), h('dd', {}, `${solvedToday(save, now)}問`),
        h('dt', {}, 'これまで'), h('dd', {}, `${save.solved}問`),
        h('dt', {}, '連続正解の最高'), h('dd', {}, `${save.best}問`)),
      h('section', {}, h('h3', {}, '苦手な計算'), worst.length
        ? h('ul', {}, ...worst.map(key => h('li', {}, key.replace('+', '＋').replace('-', '－'))))
        : h('p', {}, 'まだありません。まちがえた式がここに出ます。')),
      pick<Level>('むずかしさ', save.level, [['easy', 'やさしい'], ['normal', 'ふつう'], ['hard', 'むずかしい']], v => (save.level = v)),
      pick('時間', save.timer, [[false, 'あんしん（制限なし）'], [true, '20秒でヒント']], v => (save.timer = v)),
      wipe,
    ),
  )
}
