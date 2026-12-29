import { Vector3 } from 'three'
import { kindOf, type Screen } from '../app.ts'
import { bossFor, win } from '../core/battle.ts'
import type { StageId } from '../core/questions.ts'
import { ACTS, LANDS, type Act } from '../dino/moves.ts'
import type { Dino } from '../dino/rig.ts'
import { Meteor } from '../scene/meteor.ts'
import type { Mark } from '../scene/sparks.ts'
import { play, roar } from '../sound.ts'
import { aura, breath, room } from './actors.ts'
import { dig } from './dig.ts'
import { h, picture, shout } from './dom.ts'
import { quiz } from './quiz.ts'
import { finish } from './stages.ts'

const MARKS: Partial<Record<Act, Mark>> = { bite: 'bite', claw: 'slash', kick: 'slash' }

/** The partner against a meteor or a dark dinosaur. Only the enemy can lose. */
export const fight = (id: StageId): Screen => (app, root, life) => {
  const { save, stage } = app, { partner } = save, kind = kindOf(partner.id), boss = bossFor(save.medals, partner.id)
  root.dataset.screen = 'play'
  stage.place('kazan')
  const hearts = Array.from({ length: boss.hp }, () => h('i')), view = h('div.view'), panel = h('section.panel')
  root.append(app.bar(h('div.boss', {}, h('b', {}, boss.name), h('div.hearts', { role: 'img', 'aria-label': 'てきの ちから' }, ...hearts))), view, panel)
  app.look(view, 6.8, 3.7, true)

  void Promise.all([app.meet(partner.id, partner.rare ? 'rare' : 'plain'), boss.who === 'meteor' ? undefined : app.meet(boss.who, 'shadow')]).then(async ([hero, dark]) => {
    // Face to face with a gap between them. Only the tails may leave the picture.
    const foe: Dino | Meteor = dark ?? new Meteor(stage, !!boss.blue), small = 0.78, large = dark ? 0.9 : 1.08, gap = 1, yaw = 0.42
    hero.scale.setScalar(small)
    hero.rotation.y = -yaw
    hero.position.set(-gap / 2 - hero.model.head.box[3] * small * Math.cos(yaw), 0, 0.9)
    foe.scale.setScalar(large)
    foe.position.set(gap / 2 + (dark ? dark.model.head.box[3] * Math.cos(yaw) : 1.4) * large, 0, -0.9)
    if (dark) dark.rotation.y = Math.PI + yaw
    // The rush ends with the snout a little inside of the enemy.
    hero.reach = (gap + 0.45) / small / Math.cos(yaw)
    if (dark) dark.reach = 1.4
    stage.add(hero, foe)
    stage.tick = dt => {
      if (partner.rare) aura(app, hero, kind.rare.finish, dt)
      if (dark?.visible) aura(app, dark, 'shadow', dt)
    }
    const middle = () => (dark ? new Vector3(foe.position.x, dark.model.head.box[4] * 0.55, foe.position.z) : (foe as Meteor).at().clone())
    /** Where a blow lands: as high as the part that strikes, on the near side of the enemy. */
    const contact = (act: Act) => {
      hero.updateMatrixWorld(true)
      const part = act === 'tail' ? hero.bone('tail5') : act === 'kick' ? hero.bone('footL') : act === 'claw' ? hero.bone('handR') : hero.mouth, at = part.getWorldPosition(new Vector3())
      return at.set(gap / 2 + 0.55, act === 'stomp' ? 0.7 : Math.max(0.6, at.y), 1.4)
    }

    shout(view, 'てきが あらわれた！', 'roar', true)
    if (dark) void dark.play('roar'), roar({ ...kindOf(boss.who).voice, pitch: kindOf(boss.who).voice.pitch * 0.72 }, 0.3)
    else play('boom')
    stage.shake(0.8)
    await life.wait(1300)

    let turn = Math.floor(Math.random() * kind.moves.length), star = false
    await quiz(app, life, panel, view, id, boss.hp, async nth => {
      // Kept before the show, so that nothing is lost when the child leaves early.
      if (nth === boss.hp) win(save), (star = finish(app, id)), app.keep()
      const { act, name } = kind.moves[turn++ % kind.moves.length], seconds = ACTS[act]
      await life.wait(420)
      shout(view, name, 'roar', true)
      roar({ ...kind.voice, seconds: kind.voice.seconds * 0.7 })
      play('whoosh', seconds * 0.26)
      void hero.play(act)
      await life.wait(seconds * LANDS * 1000)
      const far = act === 'roar' || act === 'gust', at = far ? middle() : contact(act), { sparks } = stage
      if (act === 'roar') breath(app, hero)
      // A roar and a gust work from afar.
      if (far) for (const i of [0, 1, 2]) void life.wait(i * 110).then(() => {
        sparks.mark('ring', at.clone().setX(-0.6 + i * 0.9), 1.2 + i * 0.4, 0.5)
        if (act === 'gust') sparks.burst(new Vector3(-0.8, 1.2, 1), { count: 26, colors: ['#fff4dc', '#d8c4a8'], speed: 9, weight: -0.5, size: 0.5, life: 0.7, wide: 1.4 }, false)
      })
      sparks.mark('burst', at, 1.35, 0.26, Math.random())
      if (MARKS[act]) sparks.mark(MARKS[act], at.clone().setX(at.x + 0.5), 1.4, 0.42)
      sparks.burst(at, { count: 34, colors: ['#fff3b0', '#ffb52e', '#ff6a1f'], speed: 7, weight: 5, size: 0.36, life: 0.8, shape: 'star', wide: 0.3 })
      play('hit')
      stage.shake(act === 'stomp' || act === 'tail' ? 1 : 0.8)
      hearts[boss.hp - nth].classList.add('gone')
      if (dark) void dark.play('hit')
      else (foe as Meteor).hit(1 - nth / boss.hp)
      await life.wait(seconds * (1 - LANDS) * 1000 + 120)
    }, () => (dark ? void dark.play('hop') : (foe as Meteor).hop()))

    if (dark) void dark.play('faint'), await life.wait(1000)
    else await life.wait(150)
    play('boom')
    stage.shake(1)
    if (dark) {
      stage.sparks.burst(middle(), { count: 110, colors: ['#8a3bd6', '#ff5aa8', '#ffe08a'], speed: 7, weight: 1, size: 0.6, life: 1.4, shape: 'star', wide: 1.2 })
      stage.sparks.burst(middle(), { count: 30, colors: ['#3a1a52'], speed: 2.6, weight: -0.6, size: 2.8, life: 1.1, wide: 1 }, false)
      dark.visible = false
    } else (foe as Meteor).die()
    shout(view, 'やったー！')
    panel.replaceChildren()
    root.dataset.screen = 'born'
    await life.wait(500)
    play('fanfare')
    play('medal', 1.4)
    hero.reach = 0
    // The winner comes to the middle.
    const from = hero.position.x
    let walk = 0
    const before = stage.tick
    stage.tick = dt => {
      before?.(dt)
      const t = (walk = Math.min(1, walk + dt * 1.6)) ** 2 * (3 - 2 * walk)
      hero.position.x = from * (1 - t)
      hero.rotation.y = -yaw + (yaw - 0.62) * t
    }
    void hero.play('hop').then(() => life.on && void hero.play('roar'))
    app.rest(900)
    panel.append(
      h('div.news', {}, picture('medal'), h('h2', {}, 'メダルを ゲット！'), h('p', {}, 'キラキラたまごも もらったよ！')),
      star && h('p.prize', {}, picture('star'), 'ほしを ゲット！') || '',
      h('div.next', {},
        h('button.big.dig', { onclick: () => (play('tap'), app.go(dig(id))) }, picture('egg'), 'たまご はっくつ'),
        h('button.big.fight', { onclick: () => (play('tap'), app.go(fight(id))) }, picture('claw'), 'もういっかい')),
    )
    const [w, h2] = room(hero, -0.62)
    app.look(view, w * small, h2 * small)
  })
}
