import type { App, Screen } from '../app.ts'
import type { Puzzle } from '../core/course.ts'
import { KANJI } from '../core/kanji.ts'
import type { Level } from '../core/questions.ts'
import { GENRES, type Genre } from '../core/quiz.ts'
import { fresh, hardest, solvedToday } from '../core/save.ts'
import { GROUPS } from '../core/words.ts'
import { play, setMusic } from '../sound.ts'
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

const NAMES: Record<Genre, string> = { calc: '計算', space: '空間認識', info: '情報読解', search: '探索', kanji: '漢字', words: '国語' }
const KINDS: Record<Puzzle, string> = {
  'space:blocks': '積み木の数', 'space:piece': '形合わせ', 'space:sky': '上から見た形', 'space:shade': '影当て', 'space:island': '島の地図', 'space:mirror': '鏡うつし',
  'info:row': '並びの決まり', 'info:grow': '数の並び', 'info:clues': '比べっこ推理', 'info:scale': '天びん', 'info:graph': 'グラフ',
  'search:maze': '迷路', 'search:vines': 'あみだくじ', 'search:arrows': '矢印の道', 'search:latin': 'マス目のパズル', 'search:pair': '合わせていくつ',
  'words:blank': '文の穴うめ', 'words:chain': 'しりとり', 'words:story': 'お話の読み取り',
}
/** What went wrong, in the words of an adult. */
export function titleOfTopic(topic: string): string {
  const [genre, kind, more] = topic.split(':')
  if (!kind) return topic.replace('?', '□').replace('+', '＋').replace('-', '－').replace('=', '＝')
  if (genre === 'kanji') return `${kind}（${KANJI.find(k => k.char === kind)!.read}）`
  if (kind === 'opposite') return `「${more}」の反対`
  if (kind === 'group') return `仲間分け（${GROUPS.find(g => g.id === more)!.name}）`
  return KINDS[topic as Puzzle]
}

/** One line for each genre: whether it is asked, how much of it is right, how much was solved. */
function balance({ save, keep }: App): HTMLElement {
  const most = Math.max(1, ...GENRES.map(g => save.tally[g].solved)), bar = (share: number, label: string, look: string) => {
    const box = h('div.meter', {}, h('i'), h('b', {}, label))
    box.classList.add(look)
    box.style.setProperty('--share', String(share))
    return box
  }
  // An old save knows how many sums were solved, not how.
  const { solved, right, wrong } = save.tally.calc, old = solved > right + wrong
  const last = h('p.note', { hidden: true }, '少なくとも1つは残してください。')
  return h('section.balance', {},
    h('div.head', {}, h('h3', {}, '出題するジャンル'), h('h3', {}, '正答率'), h('h3', {}, '解いた数')),
    ...GENRES.map(genre => {
      const { solved, right, wrong } = save.tally[genre], all = right + wrong, share = all ? right / all : 0
      const on = h('input', { type: 'checkbox', checked: !save.off.includes(genre), onchange: () => {
        const off = GENRES.filter(g => (g === genre ? !on.checked : save.off.includes(g)))
        last.hidden = off.length < GENRES.length
        if (!last.hidden) return void (on.checked = true)
        save.off = off
        keep()
      } })
      return h('div.line', {}, h('label', {}, on, h('span', {}, NAMES[genre])), bar(share, all ? `${Math.floor((100 * right) / all)}%` : 'まだ', 'share'), bar(solved / most, `${solved}問`, 'count'))
    }), last, h('p', {}, `正答率は、1回目で正しく答えられた問題の割合です。${old ? '前の版で解いた計算は、解いた数にだけ入っています。' : ''}`))
}

/** For parents, so it is written the way adults read. */
export const grownup: Screen = (app, root) => {
  const { save, stage } = app, now = new Date()
  root.dataset.screen = 'grownup'
  stage.stop()
  const pick = <T extends string | boolean>(name: string, now: T, options: [T, string][], set: (value: T) => void) =>
    h('fieldset', {}, h('legend', {}, name), ...options.map(([value, label]) => h('label', {}, h('input', { type: 'radio', name, checked: value === now, onchange: () => (set(value), app.keep()) }), h('span', {}, label))))
  const worst = GENRES.map(g => [g, hardest(save, g, 4)] as const).filter(([, list]) => list.length)
  const wipe = h('div.wipe', {}, h('button.plain', { onclick: () => {
    wipe.replaceChildren(h('p', {}, 'きょうりゅうも記録も設定もすべて消えます。'), h('div.next', {}, h('button.plain', { onclick: () => app.go(grownup) }, 'やめる'), held(h('button.plain.danger', {}, '長押しで消す'), () => {
      Object.assign(save, { ...fresh(), muted: save.muted, music: save.music })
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
      balance(app),
      h('section.worst', {}, h('h3', {}, '苦手な問題'), worst.length
        ? h('ul', {}, ...worst.map(([genre, list]) => h('li', {}, h('b', {}, NAMES[genre]), h('p', {}, ...list.map(topic => h('span', {}, titleOfTopic(topic)))))))
        : h('p', {}, 'まだありません。まちがえた問題がここに出ます。')),
      pick<Level>('むずかしさ', save.level, [['easy', 'やさしい'], ['normal', 'ふつう'], ['hard', 'むずかしい']], v => (save.level = v)),
      pick('時間', save.timer, [[false, 'あんしん（制限なし）'], [true, '20秒でヒント']], v => (save.timer = v)),
      pick('BGM（おんがく）', save.music, [[true, 'ON'], [false, 'OFF']], v => (setMusic(v), (save.music = v))),
      wipe,
    ),
  )
}
