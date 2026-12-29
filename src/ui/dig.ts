import { kindOf, modelOf, titleOf, type Screen } from '../app.ts'
import { hatch, POWER } from '../core/egg.ts'
import type { StageId } from '../core/questions.ts'
import { SPECIES } from '../dino/species.ts'
import { Egg } from '../scene/egg.ts'
import { play, roar } from '../sound.ts'
import { aura, breath, room } from './actors.ts'
import { book } from './book.ts'
import { h, picture, shout } from './dom.ts'
import { quiz } from './quiz.ts'
import { finish } from './stages.ts'

/** Five right answers hatch the egg. */
export const dig = (id: StageId): Screen => (app, root, life) => {
  const { save, stage } = app, shiny = save.shiny > 0
  root.dataset.screen = 'play'
  stage.place('mori')
  const pips = Array.from({ length: POWER }, () => h('i')), view = h('div.view'), panel = h('section.panel')
  root.append(app.bar(h('div.pips', { role: 'img', 'aria-label': 'たまごの パワー' }, ...pips)), view, panel)
  // The spots of the shell give nothing away: any species may lend its colour.
  const egg = new Egg(stage, shiny ? '#ff9a1f' : SPECIES[Math.floor(Math.random() * SPECIES.length)].palette.flank, shiny)
  stage.add(egg)

  let baby: ReturnType<typeof hatch>, star: boolean
  const right = async (nth: number) => {
    // Kept before the show, so that nothing is lost when the child leaves early.
    if (nth === POWER) (baby = hatch(save, Math.random)), (star = finish(app, id)), app.keep()
    await life.wait(260)
    pips[nth - 1].classList.add('on')
    egg.crack()
    play('crack', 0, nth)
    if (nth < POWER) await life.wait(1000)
  }
  const born = async () => {
    const kind = kindOf(baby.id)
    const [dino] = await Promise.all([app.meet(baby.id, baby.rare ? 'rare' : 'plain'), life.wait(900)])
    panel.replaceChildren()
    root.dataset.screen = 'born'
    const yaw = -0.62
    egg.open()
    play('open')
    shout(view, 'パカッ！！')
    dino.rotation.y = yaw
    dino.scale.setScalar(0.01)
    stage.add(dino)
    let age = 0
    stage.tick = dt => {
      age += dt
      const t = Math.min(1, Math.max(0, age - 0.12) / 0.75)
      // Out of the shell, a little too large, then just right.
      dino.scale.setScalar(Math.max(0.01, 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2))
      if (baby.rare) aura(app, dino, kind.rare.finish, dt)
    }
    app.look(view, ...room(dino, yaw))
    await life.wait(650)
    play('fanfare')
    if (baby.rare) play('sparkle', 0.2)
    void dino.play('hop')
    const middle = egg.middle.clone().setY(2)
    stage.sparks.burst(middle, { count: 80, colors: ['#ff5a4a', '#ffd23f', '#4ac26b', '#4aa8ff', '#ff8ac2'], speed: 7, weight: 5, size: 0.24, life: 2.2, shape: 'chip', wide: 2 })
    app.rest(900)
    panel.append(
      h('div.news', {},
        baby.rare && h('p.rare', {}, 'キラキラ レア！'),
        h('h2', {}, titleOf(baby.id, baby.rare)),
        h('p', {}, baby.isNew ? 'うまれたよ！ ずかんに はいった！' : 'また あえたね！')),
      star && h('p.prize', {}, picture('star'), 'ほしを ゲット！') || '',
      h('div.next', {},
        h('button.big.dig', { onclick: () => (play('tap'), app.go(dig(id))) }, picture('egg'), 'もういっかい'),
        h('button.big.book', { onclick: () => (play('tap'), app.go(book)) }, picture('book'), 'ずかん')),
    )
    app.look(view, ...room(dino, yaw))
    await life.wait(1900)
    void dino.play('roar')
    roar(kind.voice, 0.3)
    await life.wait(420)
    breath(app, dino)
    stage.shake(0.6)
    shout(view, 'ガオーッ！', 'roar', true)
  }
  app.look(view, 3.4, 3.3, true)
  void quiz(app, life, panel, view, id, POWER, right, () => {}).then(born)
  // Bring what may be needed soon.
  for (const { id } of SPECIES) if (!save.dinos[id]) void modelOf(id)
}
