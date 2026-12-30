import { Vector3 } from 'three'
import { kindOf, type Screen } from '../app.ts'
import { bossFor, win } from '../core/battle.ts'
import type { Course } from '../core/course.ts'
import { has, unseen } from '../core/rewards.ts'
import { ACTS, LANDS, type Act } from '../dino/moves.ts'
import type { Dino } from '../dino/rig.ts'
import { Blast } from '../scene/blast.ts'
import { Meteor } from '../scene/meteor.ts'
import type { Mark } from '../scene/sparks.ts'
import { play, roar } from '../sound.ts'
import { aura, breath, duel, room, special } from './actors.ts'
import { dig } from './dig.ts'
import { h, picture, shout } from './dom.ts'
import { prize, road } from './prize.ts'
import { quiz } from './quiz.ts'
import { finish } from './stages.ts'

const MARKS: Partial<Record<Act, Mark>> = { bite: 'bite', claw: 'slash', kick: 'slash' }

/** The partner against a meteor or a dark dinosaur. Only the enemy can lose. */
export const fight = (id: Course): Screen => (app, root, life) => {
  const { save, stage } = app, { partner } = save, kind = kindOf(partner.id), boss = bossFor(save.medals, partner.id)
  root.dataset.screen = 'play'
  app.song = 'battle'
  stage.place('kazan')
  const hearts = Array.from({ length: boss.hp }, () => h('i')), view = h('div.view'), panel = h('section.panel')
  root.append(app.bar(h('div.boss', {}, h('b', {}, boss.name), h('div.hearts', { role: 'img', 'aria-label': 'てきの ちから' }, ...hearts))), view, panel)
  app.look(view, 6.8, 3.7, true)

  void Promise.all([app.meet(partner.id, partner.rare ? 'rare' : 'plain'), boss.who === 'meteor' ? undefined : app.meet(boss.who, 'shadow')]).then(async ([hero, dark]) => {
    const foe: Dino | Meteor = dark ?? new Meteor(stage, !!boss.blue), { gap, yaw, middle } = duel(hero, foe)
    const blast = has(save.medals, 'special') ? new Blast(stage, kind.rare.finish) : undefined
    app.dress(hero, partner.id)
    if (blast) stage.add(blast)
    stage.add(hero, foe)
    stage.tick = dt => {
      if (partner.rare) aura(app, hero, kind.rare.finish, dt)
      if (dark?.visible) aura(app, dark, 'shadow', dt)
    }
    /** Where a blow lands: as high as the part that strikes, on the near side of the enemy. */
    const contact = (act: Act) => {
      hero.updateMatrixWorld(true)
      const part = act === 'tail' ? hero.bone('tail5') : act === 'kick' ? hero.bone('footL') : act === 'claw' ? hero.bone('handR') : hero.mouth, at = part.getWorldPosition(new Vector3())
      return at.set(gap / 2 + 0.55, act === 'stomp' ? 0.7 : Math.max(0.6, at.y), 1.4)
    }

    shout(view, boss.legend ? 'でんせつの ボスだ！' : 'てきが あらわれた！', 'roar', true)
    if (dark) void dark.play('roar'), roar({ ...kindOf(boss.who).voice, pitch: kindOf(boss.who).voice.pitch * 0.72 }, 0.3)
    else play('boom')
    stage.shake(0.8)
    await life.wait(1300)

    let turn = Math.floor(Math.random() * kind.moves.length), star = false
    await quiz(app, life, panel, view, id, boss.hp, async nth => {
      // Kept before the show, so that nothing is lost when the child leaves early.
      if (nth === boss.hp) win(save), (star = finish(app, id)), app.keep()
      const move = kind.moves[turn++ % kind.moves.length], act = blast?.way === 'beam' ? 'roar' : move.act, seconds = ACTS[act]
      await life.wait(420)
      if (blast) await special(app, life, view, hero, kind, blast, act, middle, nth === boss.hp)
      else {
        shout(view, move.name, 'roar', true)
        roar({ ...kind.voice, seconds: kind.voice.seconds * 0.7 })
        play('whoosh', seconds * 0.26)
        void hero.play(act)
        await life.wait(seconds * LANDS * 1000)
      }
      const far = act === 'roar' || act === 'gust', at = far ? middle() : contact(act), { sparks } = stage
      if (act === 'roar') breath(app, hero)
      // A roar and a gust work from afar. A beam needs no rings.
      if (far && blast?.way !== 'beam') for (const i of [0, 1, 2]) void life.wait(i * 110).then(() => {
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
    const won = unseen(save).length > 0
    panel.append(
      h('div.news', {}, picture('medal'), h('h2', {}, 'メダルを ゲット！'), h('p', {}, 'キラキラたまごも もらったよ！')),
      star && h('p.prize', {}, picture('star'), 'ほしを ゲット！') || '',
      won ? '' : road(save.medals),
      won ? h('button.big.gift', { onclick: () => (play('tap'), app.go(prize)) }, picture('gift'), 'ごほうびが きたよ！') : h('div.next', {},
        h('button.big.dig', { onclick: () => (play('tap'), app.go(dig(id))) }, picture('egg'), 'たまご はっくつ'),
        h('button.big.fight', { onclick: () => (play('tap'), app.go(fight(id))) }, picture('claw'), 'もういっかい')),
    )
    const [w, h2] = room(hero, -0.62), size = hero.scale.x
    app.look(view, w * size, h2 * size)
    // The show begins by itself.
    if (won) await life.wait(3600), app.go(prize)
  })
}
