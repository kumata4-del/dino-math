import { poster, type App, type Life } from '../app.ts'
import { makeQuizzes, type Course } from '../core/course.ts'
import { hintFor } from '../core/hint.ts'
import type { Question } from '../core/questions.ts'
import type { Choice, Quiz } from '../core/quiz.ts'
import { asked, missed, solved } from '../core/save.ts'
import { play } from '../sound.ts'
import { drawBoard, drawLook, FLOWER } from './boards.ts'
import { drawn, glued, h, shout } from './dom.ts'

const GOOD = ['せいかい！', 'すごい！', 'やったね！', 'そのとおり！', 'かっこいい！']
/** With the clock on: seconds until the hint comes to help. Nothing is lost when it runs out. */
const PATIENCE = 20

const sign = (op: Question['op']) => (op === '+' ? '＋' : '－')

/** The egg boxes. Each egg that is touched gets the next number. */
function eggs(q: Question): HTMLElement {
  const { boxes, words } = hintFor(q)
  let n = 0, goes = 0
  const boxed = boxes.map(box => h('div.box', {}, ...box.map(slot => {
    if (slot === 'empty') return h('span.slot')
    if (slot === 'known') return h('span.slot.known')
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
export async function quiz(app: App, life: Life, panel: HTMLElement, view: HTMLElement, course: Course, count: number, right: (nth: number) => Promise<void>, wrong: () => void): Promise<void> {
  const { save } = app
  for (const [i, q] of makeQuizzes(course, save.level, count, Math.random, save.recent, save.tally, save.off, Object.keys(save.dinos)).entries()) {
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

/** 3＋4＝？ or, with a hole, ？＋3＝8 */
const sumLine = ({ a, op, b, hole }: Question, answer: HTMLElement) => (hole ? [answer, h('i', {}, sign(op)), h('span', {}, String(b)), h('i', {}, '＝'), h('span', {}, String(a + b))] : [h('span', {}, String(a)), h('i', {}, sign(op)), h('span', {}, String(b)), h('i', {}, '＝'), answer])

/** What is on a card: a word, a picture, or a picture with its name. All four have letters of one size. */
function face(choices: Choice[]): (choice: Choice, nth: number) => HTMLButtonElement {
  const words = choices.flatMap(({ text = '' }) => [...text.split(' '), text.slice(0, Math.ceil(text.length / 2))]), letters = Math.max(2, ...words.map(w => w.length)), rows = Math.max(...choices.map(c => (c.text ?? '').split(' ').length))
  return ({ text, look, say }, nth) => {
    const card = h('button.card', {}, look && drawn('div.look', drawLook(look), poster), text !== undefined && (look ? h('span', {}, text) : text))
    if (look) card.classList.add('pic')
    if (text === undefined) card.setAttribute('aria-label', say ?? `${nth + 1}ばん`)
    card.style.setProperty('--letters', String(letters))
    card.style.setProperty('--rows', String(rows))
    return card
  }
}

/** One question. Exported for tools/boards.ts, which looks at all of them. */
export function ask(app: App, life: Life, panel: HTMLElement, view: HTMLElement, q: Quiz, wrong: () => void): Promise<number> {
  return new Promise(done => {
    let misses = 0, over = false
    const sum = q.scene.kind === 'sum' ? q.scene.sum : undefined, answer = h('b.answer', {}, '？')
    const help = h('button.help', { onclick: () => hint() }, 'ヒント')
    const board = h('div.board', {}, h('p.ask', {}, glued(q.ask)), help)
    const draw = (hint: boolean) => {
      board.querySelector('.art')?.remove()
      board.append(drawn('div.art', drawBoard(q.scene, hint), poster))
    }
    const hint = () => {
      if (over || view.querySelector('.hint')) return
      help.disabled = true
      play('hint')
      if (sum) view.append(eggs(sum))
      else draw(true), view.append(h('div.hint', {}, h('p', {}, glued(q.hint))))
      app.refit()
    }
    const make = face(q.choices), cards = q.choices.map((choice, i) => {
      const card = make(choice, i)
      card.onclick = () => choose(i, card)
      return card
    })
    const choose = (n: number, card: HTMLButtonElement) => {
      if (over) return
      if (n === q.right) {
        over = true
        answer.textContent = q.choices[n].text!
        answer.classList.add('right')
        card.classList.add('right')
        cards.forEach(c => (c.disabled = true))
        help.disabled = true
        clearTimeout(alarm)
        // What comes now needs the room.
        view.querySelector('.hint')?.remove()
        app.refit()
        if (!sum) {
          board.append(drawn('div.flower', FLOWER, poster))
          // On a low screen the board gives its place to the show.
          void life.wait(650).then(() => (panel.classList.add('done'), app.refit()))
        }
        return done(misses)
      }
      misses++
      missed(app.save, q, misses === 1)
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
    if (!sum) board.dataset.kind = q.scene.kind, draw(false)
    app.rest(250)
    panel.classList.remove('done')
    panel.replaceChildren(...(sum ? [h('div.sum', { role: 'group', 'aria-label': q.ask }, ...sumLine(sum, answer)), help] : [board]), ...(clock ? [clock] : []), h('div.cards', {}, ...cards))
    app.refit()
  })
}
