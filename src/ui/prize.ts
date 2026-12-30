import { Quaternion, Vector3 } from 'three'
import { kindOf, poster, titleOf, type App, type Life, type Screen } from '../app.ts'
import { next, unseen, type Reward } from '../core/rewards.ts'
import type { Dino } from '../dino/rig.ts'
import { Blast } from '../scene/blast.ts'
import { Meteor } from '../scene/meteor.ts'
import { play, roar } from '../sound.ts'
import { aura, breath, CRY, duel, joinButton, room, special } from './actors.ts'
import { h, named, picture, shout } from './dom.ts'
import { genres } from './stages.ts'

/** How a reward looks before it is won: a boss is only a dark shape. */
const icon = (r: Reward): Node => (r.what === 'boss' ? h('img', { src: poster(r.id, r.rare), alt: '', draggable: false }) : picture(r.what === 'crown' ? 'crown' : 'bolt'))

/** The way to the next reward, one slot for each medal. */
export function road(medals: number): HTMLElement {
  const to = next(medals)
  if (!to) return h('div.road.master', {}, picture('crown'), h('b', {}, 'バトル マスター！'), picture('medal'))
  const slots = Array.from({ length: to.reward.at - to.from }, (_, i) => {
    const slot = picture('medal')
    slot.classList.toggle('on', i < medals - to.from)
    return slot
  })
  return h('div.road', {}, h('p', {}, 'つぎの ごほうびまで', h('br'), 'メダル あと ', h('b', {}, `${to.left}こ！`)), h('div.slots', { 'aria-hidden': 'true' }, ...slots, picture('right'), h('i', {}, icon(to.reward))))
}

/** The crown comes down from the sky, turning, onto the head of the partner. */
async function crowning(app: App, life: Life, view: HTMLElement, id: string, dino: Dino, glow: (dt: number) => void): Promise<void> {
  const { stage } = app, blast = new Blast(stage, 'gold'), turn = new Quaternion(), at = new Vector3()
  stage.add(dino, blast)
  dino.wear(kindOf(id).crown)
  app.look(view, ...room(dino, dino.rotation.y), true)
  const crown = dino.crown!, home = crown.position.clone(), head = dino.bone('head')
  crown.rotation.order = 'ZYX'
  crown.visible = false
  shout(view, 'ごほうびだ！', 'roar', true)
  await life.wait(900)
  play('charge', 0.35)
  blast.gather(dino, 0.08)
  let t = 0
  await new Promise<void>(done => {
    stage.tick = dt => {
      glow(dt)
      t = Math.min(1, t + dt / 1.5)
      const left = (1 - t) ** 2
      head.getWorldQuaternion(turn).invert()
      crown.position.copy(home).add(at.set(0, 3.2 * left, 0).applyQuaternion(turn))
      crown.rotation.y = 9 * left
      crown.visible = true
      if (Math.random() < dt * 60) stage.sparks.burst(crown.getWorldPosition(at), { count: 1, colors: ['#ffd23f', '#fff6c8'], speed: 0.8, weight: 1.5, size: 0.34, life: 0.8, shape: 'star', wide: 0.35 })
      if (t === 1) (stage.tick = glow), done()
    }
  })
  blast.rest()
  crown.getWorldPosition(at)
  stage.sparks.mark('wave', at, 1.3, 0.6, 0, '#ffd23f')
  stage.sparks.burst(at, { count: 110, colors: ['#ffd23f', '#fff6c8', '#ff9a16'], speed: 6, weight: 3, size: 0.42, life: 1.5, shape: 'star', wide: 0.4 })
  play('sparkle')
}

/** The partner shows its great attack on a meteor. */
async function show(app: App, life: Life, view: HTMLElement, id: string, hero: Dino, glow: (dt: number) => void): Promise<void> {
  const { stage } = app, kind = kindOf(id), rock = new Meteor(stage, true), blast = new Blast(stage, kind.rare.finish), { middle } = duel(hero, rock)
  app.dress(hero, id)
  stage.add(hero, rock, blast)
  stage.tick = glow
  app.look(view, 6.8, 3.7, true)
  shout(view, 'ごほうびだ！', 'roar', true)
  await life.wait(1000)
  await special(app, life, view, hero, kind, blast, blast.way === 'beam' ? 'roar' : kind.moves[0].act, middle, true)
  rock.die()
  play('boom')
  stage.shake(1)
  await life.wait(700)
}

/** A dark shape roars, light strikes, and there is the friend: a boss in its own colours, later in the rare ones. */
async function joining(app: App, life: Life, view: HTMLElement, id: string, rare: boolean, before: Dino, after: Dino): Promise<void> {
  const { stage } = app, kind = kindOf(id), blast = new Blast(stage, kind.rare.finish), frame = room(before, before.rotation.y)
  stage.add(before, blast)
  app.look(view, ...frame, true)
  shout(view, rare ? 'なにかが おきる…！' : 'でんせつの ボスだ！', 'roar', true)
  void before.play('roar')
  roar({ ...kind.voice, pitch: kind.voice.pitch * (rare ? 1 : 0.72) }, 0.3)
  stage.shake(0.8)
  await life.wait(1700)
  play('charge')
  blast.gather(before, 1.6)
  await life.wait(1000)
  play(blast.way)
  const middle = new Vector3(0, before.model.head.box[4] * 0.5, 0)
  blast.strike(middle, 2)
  await life.wait(270)
  stage.shake(1)
  play('boom')
  stage.sparks.mark('flash', middle.setZ(2), Math.max(...frame) * 1.75, 0.7)
  // One changes into the other once the light covers them.
  await life.wait(140)
  stage.sparks.burst(middle, { count: 120, colors: ['#ffd23f', '#ff5a4a', '#4aa8ff', '#4ac26b', '#ffffff'], speed: 8, weight: 3, size: 0.42, life: 1.8, shape: 'star', wide: 1.4 })
  stage.add(after)
  before.visible = false
  blast.rest()
  stage.tick = dt => rare && aura(app, after, kind.rare.finish, dt)
}

/** The oldest reward that has not been celebrated yet gets its own show, then its news. */
export const prize: Screen = (app, root, life) => {
  const { save, stage } = app, [reward, ...more] = unseen(save), boss = reward.what === 'boss' && reward, id = boss ? boss.id : save.partner.id, kind = kindOf(id), rare = boss ? boss.rare : save.partner.rare
  root.dataset.screen = 'born'
  stage.place('kazan')
  stage.dim(true)
  const view = h('div.view'), panel = h('section.panel')
  root.append(app.bar(h('h2', {}, 'ごほうび')), view, panel)
  const glow = (dino: Dino) => (dt: number) => { if (rare) aura(app, dino, kind.rare.finish, dt) }

  void Promise.all([app.meet(id, rare ? 'rare' : 'plain'), boss && app.meet(id, rare ? 'plain' : 'shadow')]).then(async ([dino, before]) => {
    dino.rotation.y = -0.62
    if (before) before.rotation.y = -0.62, await joining(app, life, view, id, rare, before, dino)
    else await (reward.what === 'crown' ? crowning : show)(app, life, view, id, dino, glow(dino))
    const title = boss ? titleOf(id, rare) : reward.what === 'crown' ? 'おうかんを ゲット！' : 'ひっさつわざを おぼえた！'
    const words = boss ? (rare ? 'レアの いろに へんしん できるよ！' : 'でんせつの ボスが なかまに なった！') : reward.what === 'crown' ? 'いつでも つけたり はずしたり できるよ！' : `バトルで ${kind.special}`
    shout(view, boss ? (rare ? 'キラキラ レア！' : 'なかまに なった！') : 'やったー！')
    play('glory', 0.15)
    void dino.play('hop').then(() => {
      if (!life.on) return
      void dino.play('roar')
      roar(kind.voice, 0.3)
      void life.wait(CRY).then(() => breath(app, dino))
    })
    // Only now: whoever leaves during the show sees it again.
    save.cheered = reward.at
    if (reward.what === 'crown') save.crown = true
    app.keep()
    await life.wait(700)
    stage.dim(false)
    app.rest(700)
    const again = more.length > 0 && h('button.big.gift', { onclick: () => (play('tap'), app.go(prize)) }, picture('gift'), 'つぎの ごほうび！')
    panel.append(
      h('div.news', {}, icon(reward), rare && boss && h('p.rare', {}, 'キラキラ レア！'), h('h2', {}, ...named(title)), h('p', {}, words)),
      again ? '' : road(save.medals),
      h('div.next', {},
        boss && joinButton(app, id, rare, () => void dino.play('hop')),
        again || (boss ? h('button.big.book', { onclick: app.goHome }, picture('home'), 'ホームへ') : h('button.big.fight', { onclick: () => (play('tap'), app.go(genres('fight'))) }, picture('claw'), 'バトルへ')),
      ),
    )
    if (reward.what !== 'special') return app.look(view, ...room(dino, dino.rotation.y))
    // The winner comes to the middle, as after a battle.
    const from = dino.position.x, turned = dino.rotation.y, tick = stage.tick, [w, tall] = room(dino, -0.62), size = dino.scale.x
    let walk = 0
    dino.reach = 0
    stage.tick = dt => {
      tick?.(dt)
      const t = (walk = Math.min(1, walk + dt * 1.6)) ** 2 * (3 - 2 * walk)
      dino.position.x = from * (1 - t)
      dino.rotation.y = turned + (-0.62 - turned) * t
    }
    app.look(view, w * size, tall * size)
  })
}
