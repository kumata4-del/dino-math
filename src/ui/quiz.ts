import type { App, Life } from '../app.ts'
import { hintFor } from '../core/hint.ts'
import { choicesFor, makeRound, type Question, type StageId } from '../core/questions.ts'
import { asked, missed, solved } from '../core/save.ts'
import { play } from '../sound.ts'
import { h, shout } from './dom.ts'

const GOOD = ['せいかい！', 'すごい！', 'やったね！', 'そのとおり！', 'かっこいい！']
/** With the clock on: seconds until the eggs come to help. Nothing is lost when it runs out. */
const PATIENCE = 20

const sign = (op: Question['op']) => (op === '+' ? '＋' : '－')

/** The egg boxes. Each egg that is touched gets the next number. */
function eggs(q: Question): HTMLElement {
  const { boxes, words } = hintFor(q)
  let n = 0, goes = 0
  const boxed = boxes.map(box => h('div.box', {}, ...box.map(slot => {
    if (slot === 'empty') return h('span.slot')
    if (slot === 'gone') {
      const egg = h('span.slot.gone')
      egg.style.setProperty('--wait', `${0.5 + goes++ * 0.16}s`)
      return egg
    }
    const egg = h('button.slot', { 'aria-label': 'たまご', onclick: () => {
      if (egg.textContent) return
      egg.textContent = String(++n)
      play('count', 0, n)
    } })
    egg.classList.add(slot)
    return egg
  })))
  return h('div.hint', {}, h('div.boxes', {}, ...boxed), h('p', {}, words))
}

/**
 * Asks `count` questions one after the other. There is no way to lose: a wrong card only drops out.
 * `right` plays what a right answer does and is done when the next question may come.
 */
export async function quiz(app: App, life: Life, panel: HTMLElement, view: HTMLElement, stage: StageId, count: number, right: (nth: number) => Promise<void>, wrong: () => void): Promise<void> {
  const { save } = app
  for (const [i, q] of makeRound(stage, save.level, count, Math.random, save.recent).entries()) {
    asked(save, q)
    app.keep()
    const misses = await ask(app, life, panel, view, q, wrong)
    solved(save, q, misses, new Date())
    app.keep()
    play('right')
    shout(view, save.streak && save.streak % 5 === 0 ? `${save.streak}れんぞく！` : GOOD[Math.floor(Math.random() * GOOD.length)], 'good')
    await right(i + 1)
  }
}

function ask(app: App, life: Life, panel: HTMLElement, view: HTMLElement, q: Question, wrong: () => void): Promise<number> {
  return new Promise(done => {
    let misses = 0, over = false
    const answer = h('b.answer', {}, '？')
    const help = h('button.help', { onclick: () => hint() }, 'ヒント')
    const hint = () => {
      if (over || view.querySelector('.hint')) return
      help.disabled = true
      play('hint')
      view.append(eggs(q))
      app.refit()
    }
    const cards = choicesFor(q, Math.random).map(n => {
      const card = h('button.card', { onclick: () => choose(n, card) }, String(n))
      return card
    })
    const choose = (n: number, card: HTMLButtonElement) => {
      if (over) return
      if (n === q.answer) {
        over = true
        answer.textContent = String(n)
        answer.classList.add('right')
        card.classList.add('right')
        cards.forEach(c => (c.disabled = true))
        help.disabled = true
        clearTimeout(alarm)
        // What comes now needs the room.
        view.querySelector('.hint')?.remove()
        app.refit()
        return done(misses)
      }
      misses++
      missed(app.save, q)
      app.keep()
      card.classList.add('wrong')
      card.disabled = true
      play('wrong')
      shout(view, 'おしい！ もういっかい！', 'soft')
      wrong()
      // A short rest, so that a finger does not run through all cards.
      cards.forEach(c => c.classList.contains('wrong') || (c.disabled = true))
      void life.wait(550).then(() => over || cards.forEach(c => c.classList.contains('wrong') || (c.disabled = false)))
      if (misses === 2) void life.wait(500).then(hint)
    }
    const clock = app.save.timer && h('div.clock', { 'aria-hidden': 'true' })
    if (clock) clock.style.setProperty('--time', `${PATIENCE}s`)
    const alarm = clock ? setTimeout(() => life.on && hint(), PATIENCE * 1000) : 0
    app.rest(250)
    panel.replaceChildren(
      h('div.sum', { role: 'group', 'aria-label': `${q.a} ${q.op === '+' ? 'たす' : 'ひく'} ${q.b} は？` }, h('span', {}, String(q.a)), h('i', {}, sign(q.op)), h('span', {}, String(q.b)), h('i', {}, '＝'), answer),
      help, ...(clock ? [clock] : []), h('div.cards', {}, ...cards),
    )
    app.refit()
  })
}
