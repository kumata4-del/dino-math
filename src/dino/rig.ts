import { Bone as Joint, Group, Matrix4, Object3D, Quaternion, Skeleton, SkinnedMesh, Vector3 } from 'three'
import { BONES, PARENTS, type Bone } from './bones.ts'
import { makeCrown, type Seat } from './crown.ts'
import type { Model } from './model.ts'
import { ACTS, pose, type Act, type Pose, type Stance } from './moves.ts'
import type { Skin } from './skin.ts'

const Z = new Vector3(0, 0, 1)
interface Limb { bones: [Joint, Joint, Joint]; hip: Vector3; ankle: Vector3; a: number; b: number; knee: number; first: number; second: number; back: boolean; right: boolean }

/** One living animal: the mesh, its bones and what it is doing. It looks towards +x of this group. */
export class Dino extends Group {
  readonly mesh: SkinnedMesh
  /** Where the roar and the breath come from. */
  readonly mouth = new Object3D()
  /** How far an attack runs. */
  reach = 1
  /** Light that comes out of the whole body, 0 to 1. */
  glow = 0
  crown?: Group
  /** How high the crown reaches while the animal waits. */
  top = 0
  private bones: Joint[]
  private body = new Group()
  private limbs: Limb[] = []
  private clock = Math.random() * 10
  private act?: { name: Act; at: number; done: () => void }
  /** The pose an act was cut short in, and how much of it is left. */
  private cut: { part: Object3D; position: Vector3; turn: Quaternion }[] = []
  private left = 0

  readonly model: Model
  readonly skin: Skin
  readonly stance: Stance

  constructor(model: Model, skin: Skin, stance: Stance) {
    super()
    this.model = model
    this.skin = skin
    this.stance = stance
    const at = (i: number) => new Vector3().fromArray(model.head.bones, i * 3)
    this.bones = BONES.map((name, i) => {
      const bone = new Joint()
      bone.name = name
      bone.position.copy(at(i))
      if (PARENTS[i] >= 0) bone.position.sub(at(PARENTS[i]))
      return bone
    })
    this.bones.forEach((bone, i) => PARENTS[i] >= 0 && this.bones[PARENTS[i]].add(bone))
    this.mesh = new SkinnedMesh(model.geometry, skin)
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.mesh.add(this.bones[0])
    this.mesh.updateMatrixWorld(true)
    this.mesh.bind(new Skeleton(this.bones))
    this.add(this.body.add(this.mesh))
    this.mouth.position.fromArray(model.head.mouth).sub(at(BONES.indexOf('head')))
    this.bone('head').add(this.mouth)
    if (stance === 'biped' || stance === 'quad') {
      for (const side of ['L', 'R'] as const) for (const names of stance === 'quad' ? [['leg', 'shin', 'foot'], ['arm', 'fore', 'hand']] : [['leg', 'shin', 'foot']]) {
        const [hip, knee, ankle] = names.map(n => at(BONES.indexOf(`${n}${side}` as Bone)))
        const one = knee.clone().sub(hip), two = ankle.clone().sub(knee)
        this.limbs.push({
          bones: names.map(n => this.bone(`${n}${side}` as Bone)) as Limb['bones'], hip, ankle, a: Math.hypot(one.x, one.y), b: Math.hypot(two.x, two.y),
          knee: Math.sign(one.x * two.y - one.y * two.x) || 1, first: Math.atan2(one.y, one.x), second: Math.atan2(two.y, two.x), back: names[0] === 'leg', right: side === 'R',
        })
      }
    }
    this.update(0)
  }

  bone(name: Bone): Joint {
    return this.bones[BONES.indexOf(name)]
  }

  /** Puts the crown on, or takes it off. It hangs on the bone of the head and so goes with every movement. */
  wear(seat?: Seat): void {
    this.crown?.removeFromParent()
    this.crown = seat && makeCrown(seat, this.model.head.bones.slice(BONES.indexOf('head') * 3))
    this.top = seat ? seat.at[1] + seat.size * 1.25 : 0
    if (this.crown) this.bone('head').add(this.crown)
  }

  /** Plays an act and resolves when it is over. A new act cuts the old one short and takes over smoothly. */
  play(name: Act): Promise<void> {
    if (this.act) {
      this.cut = [this.body, ...this.bones].map(part => ({ part, position: part.position.clone(), turn: part.quaternion.clone() }))
      this.left = 1
      this.act.done()
    }
    return new Promise(done => (this.act = { name, at: 0, done }))
  }

  update(dt: number): void {
    this.clock += dt
    if (this.act && (this.act.at += dt) >= ACTS[this.act.name] && this.act.name !== 'faint') {
      const { done } = this.act
      this.act = undefined
      done()
    }
    this.show(pose(this.stance, this.clock, this.act?.name, this.act?.at))
    this.left = Math.max(0, this.left - dt * 5)
    const old = this.left ** 2 * (3 - 2 * this.left)
    if (old) for (const { part, position, turn } of this.cut) part.position.lerp(position, old), part.quaternion.slerp(turn, old)
    this.skin.live.clock.value = this.clock
    this.skin.live.flash.value = Math.max(this.glow, this.act?.name === 'hit' ? 0.3 - this.act.at * 1.6 : 0)
  }

  show(p: Pose): void {
    const { head } = this.model, tall = head.box[4]
    for (const name of BONES) this.bone(name).rotation.set(...(p.turn[name] ?? [0, 0, 0]))
    // The jaw was sculpted half open.
    this.bone('jaw').rotation.z += 0.16 - p.jaw * 0.52
    this.bone('head').rotation.z += p.jaw * 0.1
    // What flies or swims rolls around its middle, the others around their feet.
    const middle = this.limbs.length ? 0 : head.bones[1]
    this.body.position.set(p.dash * this.reach, p.up * tall * 0.6 + middle * (1 - Math.cos(p.lean)), -middle * Math.sin(p.lean))
    this.body.rotation.set(p.lean, p.yaw, 0)
    this.body.scale.set(1 / Math.sqrt(p.stretch), p.stretch, 1 / Math.sqrt(p.stretch))
    const hips = this.bones[0]
    hips.position.set(head.bones[0] + p.shift * tall, head.bones[1] + p.dip * tall, 0)
    hips.rotation.z += p.pitch
    this.skin.live.blink.value = p.blink
    this.plant(p)
  }

  /** Keeps the feet on the ground while the body moves over them. */
  private plant(p: Pose): void {
    const hips = this.bones[0], chest = this.bones[1], m = new Matrix4(), turn = new Quaternion(), q = new Quaternion()
    hips.updateMatrix()
    chest.updateMatrix()
    for (const l of this.limbs) {
      m.copy(hips.matrix)
      if (!l.back) m.multiply(chest.matrix)
      turn.setFromRotationMatrix(m)
      const from = l.bones[0].position.clone().applyMatrix4(m), size = l.a + l.b
      // One foot a little ahead of the other looks alive.
      const ahead = (l.right === l.back ? -0.13 : 0.1) * size, lift = Math.max(0, l.right ? -p.step : p.step) * size * 0.3
      // On hind legs the front feet leave the ground with the chest.
      const free = l.back ? 0 : Math.max(0, p.pitch - 0.12) * 1.6
      const x = l.ankle.x + ahead + (l.right ? -1 : 1) * p.step * size * 0.25 - from.x, y = l.ankle.y + lift + free * size - from.y
      const d = Math.min(Math.hypot(x, y), size * 0.999), aim = Math.atan2(y, x)
      const bend = Math.acos(Math.min(1, Math.max(-1, (l.a * l.a + d * d - l.b * l.b) / (2 * l.a * d)))), first = aim - l.knee * bend
      const second = Math.atan2(y - Math.sin(first) * l.a, x - Math.cos(first) * l.a)
      const one = new Quaternion().setFromAxisAngle(Z, first - l.first), two = new Quaternion().setFromAxisAngle(Z, second - l.second)
      l.bones[0].quaternion.copy(q.copy(turn).invert().multiply(one))
      l.bones[1].quaternion.copy(q.copy(one).invert().multiply(two))
      l.bones[2].quaternion.copy(q.copy(two).invert()).multiply(new Quaternion().setFromAxisAngle(Z, -lift * 1.2 - free * 0.6))
    }
  }

  dispose(): void {
    this.removeFromParent()
    this.act?.done()
    this.skin.dispose()
    this.mesh.skeleton.dispose()
  }
}
