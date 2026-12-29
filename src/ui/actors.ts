import { Vector3 } from 'three'
import type { App } from '../app.ts'
import type { Dino } from '../dino/rig.ts'
import type { Finish } from '../dino/skin.ts'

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
  return [Math.abs(Math.cos(yaw)) * long + Math.abs(Math.sin(yaw)) * across + 0.5, box[4] * 1.28 + (dino.stance === 'fly' ? 0.6 : 0)]
}
/** Breath that comes out with a roar. */
export function breath(app: App, dino: Dino): void {
  dino.updateMatrixWorld(true)
  app.stage.sparks.burst(dino.mouth.getWorldPosition(new Vector3()), { count: 10, colors: ['#fff6e0'], speed: 2.4, weight: -0.4, size: 0.9, life: 0.7, wide: 0.2 }, false)
}
