import { Vector3 } from 'three'
import type { App, Life } from '../app.ts'
import { has } from '../core/rewards.ts'
import { ACTS, LANDS, type Act } from '../dino/moves.ts'
import { Dino } from '../dino/rig.ts'
import type { Finish } from '../dino/skin.ts'
import type { Kind } from '../dino/species.ts'
import { LEAD, type Blast } from '../scene/blast.ts'
import type { Meteor } from '../scene/meteor.ts'
import { play, roar } from '../sound.ts'
import { h, picture, shout } from './dom.ts'

/** What floats around an animal of a rare colour. */
const AURA: Record<Finish, [string[], number, 'star' | 'dot'] | null> = {
  plain: null, shadow: [['#c23a8a', '#7a2bd0'], -1.2, 'dot'], gold: [['#fff0a8', '#ffc93c'], -0.3, 'star'], fire: [['#ffd34d', '#ff6a1a'], -2.4, 'dot'], ice: [['#e8fbff', '#8fdcff'], 0.5, 'star'],
  thunder: [['#fff27a', '#ffffff'], 0, 'star'], galaxy: [['#c9a2ff', '#7fd0ff', '#ffffff'], -0.2, 'star'], rainbow: [['#ff7a9c', '#ffd95a', '#7be08a', '#7ab8ff'], -0.3, 'star'],
}
export function aura(app: App, dino: Dino, finish: Finish, dt: number): void {
  const look = AURA[finish]
  if (!look || Math.random() > dt * 14) return
  const { box } = dino.model.head, at = dino.localToWorld(new Vector3(box[0] + Math.random() * (box[3] - box[0]), box[1] + Math.random() * (box[4] - box[1]), (Math.random() - 0.2) * box[5]))
  app.stage.sparks.burst(at, { count: 1, colors: look[0], weight: look[1], speed: 0.4, size: look[2] === 'star' ? 0.34 : 0.26, life: 1.2, shape: look[2], wide: 0.3 })
}

/** How much room an animal needs that is turned by `yaw`, with some air for its jumps. */
export function room(dino: Dino, yaw: number): [wide: number, tall: number] {
  const { box } = dino.model.head, long = 2 * Math.max(-box[0], box[3]), across = box[5] * 2
  return [Math.abs(Math.cos(yaw)) * long + Math.abs(Math.sin(yaw)) * across + 0.5, Math.max(box[4], dino.top) * 1.28 + (dino.stance === 'fly' ? 0.6 : 0)]
}
/** So many milliseconds after a roar begins the head is up and the mouth open. */
export const CRY = ACTS.roar * 320
/** Breath that comes out with a roar. */
export function breath(app: App, dino: Dino): void {
  dino.updateMatrixWorld(true)
  app.stage.sparks.burst(dino.mouth.getWorldPosition(new Vector3()), { count: 10, colors: ['#fff6e0'], speed: 2.4, weight: -0.4, size: 0.9, life: 0.7, wide: 0.2 }, false)
}

/** Partner and enemy face to face with a gap between them. Only the tails may leave the picture. */
export function duel(hero: Dino, foe: Dino | Meteor): { gap: number; yaw: number; middle: () => Vector3 } {
  // The great flyer is taller than the picture. It gets smaller, and its beak reaches out over the gap, so that its wings are seen too.
  const fit = (dino: Dino, size: number) => Math.min(size, 3.5 / dino.model.head.box[4]), nose = (dino: Dino) => dino.model.head.box[3] - (dino.model.head.box[4] > 4 ? 0.6 : 0)
  const dark = foe instanceof Dino ? foe : undefined, small = fit(hero, 0.78), large = dark ? fit(dark, 0.9) : 1.08, gap = 1, yaw = 0.42
  hero.scale.setScalar(small)
  hero.rotation.y = -yaw
  hero.position.set(-gap / 2 - nose(hero) * small * Math.cos(yaw), 0, 0.9)
  foe.scale.setScalar(large)
  foe.position.set(gap / 2 + (dark ? nose(dark) * Math.cos(yaw) : 1.4) * large, 0, -0.9)
  if (dark) dark.rotation.y = Math.PI + yaw
  // The rush ends with the snout a little inside of the enemy.
  hero.reach = (gap + 0.45) / small / Math.cos(yaw)
  if (dark) dark.reach = 1.4
  return { gap, yaw, middle: () => (dark ? new Vector3(foe.position.x, dark.model.head.box[4] * 0.61 * large, foe.position.z) : (foe as Meteor).at().clone()) }
}

/** The great attack of a partner with five medals: light gathers, then it strikes. It is over at the moment it lands. */
export async function special({ stage }: App, life: Life, view: HTMLElement, hero: Dino, kind: Kind, blast: Blast, act: Act, at: () => Vector3, last: boolean): Promise<void> {
  stage.dim(true)
  shout(view, last ? 'とどめだ！' : 'ひっさつわざ！', 'roar', true)
  play('charge')
  blast.gather(hero)
  await life.wait(last ? 950 : 700)
  shout(view, kind.special, 'roar', true)
  roar({ ...kind.voice, seconds: kind.voice.seconds * 0.7 })
  play('whoosh', ACTS[act] * 0.26)
  void hero.play(act)
  await life.wait((ACTS[act] * LANDS - LEAD[blast.way]) * 1000)
  play(blast.way)
  blast.strike(at(), last ? 2 : 1, blast.way === 'beam' ? () => hero.mouth.getWorldPosition(new Vector3()) : undefined)
  await life.wait(LEAD[blast.way] * 1000)
  blast.rest()
  void life.wait(last ? 900 : 450).then(() => stage.dim(false))
}

/** Puts the crown on or takes it off. There is no such button before the crown is won. */
export function crownButton(app: App, id: string, dino: () => Dino | undefined): HTMLElement | false {
  const { save } = app
  if (!has(save.medals, 'crown')) return false
  const button = h('button.round.crown', { onclick: () => {
    save.crown = !save.crown
    app.keep()
    play(save.crown ? 'sparkle' : 'tap')
    draw()
    const on = dino()
    if (!on) return
    app.dress(on, id)
    if (on.crown) app.stage.sparks.burst(on.crown.getWorldPosition(new Vector3()), { count: 30, colors: ['#ffd23f', '#fff6c8'], speed: 3, weight: 2, size: 0.34, life: 0.9, shape: 'star', wide: 0.3 })
  } }, picture('crown'))
  const draw = () => {
    button.setAttribute('aria-pressed', String(save.crown))
    button.setAttribute('aria-label', 'おうかんを かぶる')
  }
  draw()
  return button
}

/** Makes this one the partner, for good. */
export function joinButton(app: App, id: string, rare: boolean, then: () => void): HTMLElement {
  const { save } = app, mine = save.partner.id === id && save.partner.rare === rare
  const join = h('button.big.dig', { disabled: mine, onclick: () => {
    save.partner = { id, rare }
    app.keep()
    play('medal')
    join.disabled = true
    join.textContent = 'ぼくの あいぼう！'
    then()
  } }, mine ? 'ぼくの あいぼう！' : 'あいぼうに する')
  return join
}
