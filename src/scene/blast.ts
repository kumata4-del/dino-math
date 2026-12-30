import { BufferAttribute, BufferGeometry, Color, CustomBlending, CylinderGeometry, DoubleSide, Group, Mesh, OneFactor, ShaderMaterial, SrcAlphaFactor, Vector3, ZeroFactor } from 'three'
import type { Dino } from '../dino/rig.ts'
import type { Finish } from '../dino/skin.ts'
import type { Actor, Stage } from './stage.ts'

/** How a great attack strikes: lightning, a rain of meteors, or a beam. */
export type Way = 'bolt' | 'meteor' | 'beam'
/** The rare colour of a species decides how its great attack looks: white hot in the middle, then the colour, then the glow around it. */
const LOOKS: Record<Exclude<Finish, 'plain' | 'shadow'>, { way: Way; colors: [string, string, string] }> = {
  gold: { way: 'bolt', colors: ['#fffbe2', '#ffd23f', '#ff8a12'] }, thunder: { way: 'bolt', colors: ['#ffffff', '#8fe0ff', '#2f6bff'] },
  fire: { way: 'meteor', colors: ['#fff6c8', '#ffb02e', '#ff3d0f'] }, galaxy: { way: 'meteor', colors: ['#ffffff', '#c9a2ff', '#5a35ff'] },
  ice: { way: 'beam', colors: ['#ffffff', '#a8f0ff', '#1f9dff'] }, rainbow: { way: 'beam', colors: ['#ffffff', '#ffe45c', '#ff5a9c'] },
}
/** The strike is called this many seconds before it lands. */
export const LEAD: Record<Way, number> = { bolt: 0.03, meteor: 0.27, beam: 0.1 }

/** Ribbons that face the viewer, at most so many pairs of corners. One draw call holds them all. */
const PAIRS = 110
interface Streak { way: Way; at: number; life: number; wide: number; from: () => Vector3; to: Vector3 }

const RIBBON = /* glsl */ `
uniform vec3 hot, warm, glow; uniform float clock, rainbow; varying vec4 vAt;
vec3 hue(float h) { return clamp(abs(fract(h + vec3(0., 2. / 3., 1. / 3.)) * 6. - 3.) - 1., 0., 1.); }
void main() {
  // x: along from 0 to 1, y: across from -1 to 1, z: 0 bolt, 1 meteor, 2 beam, w: how bright
  float y = min(1., abs(vAt.y)), a, core; vec3 tint = warm;
  if (vAt.z < .5) core = smoothstep(.26, .1, y), a = core + .55 * pow(1. - y, 2.4);
  else if (vAt.z < 1.5) {
    float lick = .82 + .18 * sin(vAt.x * 26. - clock * 46. + vAt.y * 5.), body = y / max(.08, pow(vAt.x, .75) * sqrt(max(0., 1. - pow(max(0., vAt.x - .84) / .16, 2.))) * 1.25);
    core = smoothstep(.62, .2, body) * smoothstep(.35, .85, vAt.x); a = (core + smoothstep(1., .1, body) * vAt.x * lick) * smoothstep(0., .12, vAt.x);
  } else {
    float beat = .86 + .14 * sin(vAt.x * 34. - clock * 60.), edge = y / (beat * smoothstep(-.01, .1, vAt.x));
    core = smoothstep(.46, .2, edge); a = core + .85 * smoothstep(1., .3, edge); a *= smoothstep(0., .03, vAt.x) * smoothstep(1., .8, vAt.x);
    if (rainbow > .5) tint = hue(.86 - (vAt.y * .5 + .5) * .8);
  }
  gl_FragColor = vec4(mix(mix(glow, tint, smoothstep(.0, .6, 1. - y)), hot, core), min(1., a) * vAt.w);
  #include <colorspace_fragment>
}`
const AURA = /* glsl */ `
uniform vec3 hot, warm, glow; uniform float clock, power, rainbow; varying vec2 vUp; varying float vFace;
vec3 hue(float h) { return clamp(abs(fract(h + vec3(0., 2. / 3., 1. / 3.)) * 6. - 3.) - 1., 0., 1.); }
float wave(float n, float s) { return .5 + .5 * sin(vUp.x * n * 6.2832 + s) * sin(vUp.x * (n + 5.) * 6.2832 - s * 1.7 + vUp.y * 4. - clock * 9.); }
void main() {
  // Tongues of light that lick upwards, highest where two waves meet.
  float tall = .32 + .62 * wave(7., clock * 5.), flame = smoothstep(tall, tall * .25, vUp.y) * (.35 + .65 * wave(17., clock * 8.));
  float foot = smoothstep(.16, .0, vUp.y);
  vec3 tint = rainbow > .5 ? hue(vUp.x * 2. + clock * .4) : mix(glow, warm, smoothstep(.5, .0, vUp.y));
  gl_FragColor = vec4(mix(tint, hot, foot * .7), min(1., flame * .62 + foot * .8) * power * smoothstep(.0, .45, vFace) * smoothstep(0., .06, vUp.y) * smoothstep(.15, .8, abs(cos(vUp.x * 6.2832))));
  #include <colorspace_fragment>
}`

/** The great attack of a partner that has won five medals: light gathers around it, then the strike, then a wave that rolls over the ground. */
export class Blast extends Group implements Actor {
  readonly way: Way
  private stage: Stage
  private colors: string[]
  private uniforms
  private ribbon: Mesh<BufferGeometry, ShaderMaterial>
  private aura: Mesh<CylinderGeometry, ShaderMaterial>
  private streaks: Streak[] = []
  private goal = 0
  private who?: Dino
  private bright = 0
  private impact?: { wait: number; land: () => void }
  /** The places of a bolt change this often. */
  private seed = 0
  private flicker = 0

  constructor(stage: Stage, finish: Finish) {
    super()
    const { way, colors } = LOOKS[finish as keyof typeof LOOKS], [hot, warm, glow] = colors.map(c => ({ value: new Color(c) }))
    this.stage = stage
    this.way = way
    this.colors = finish === 'rainbow' ? ['#ff5a7a', '#ffb02e', '#ffe45c', '#5ae08a', '#5ab4ff', '#b48aff'] : colors
    this.uniforms = { hot, warm, glow, clock: { value: 0 }, power: { value: 0 }, rainbow: { value: Number(finish === 'rainbow') } }
    const shape = new BufferGeometry(), faces: number[] = []
    for (const [name, n] of [['position', 3], ['place', 4]] as const) shape.setAttribute(name, new BufferAttribute(new Float32Array(PAIRS * 2 * n), n))
    for (let i = 0; i < PAIRS - 1; i++) faces.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
    shape.setIndex(faces)
    // Light only adds. It leaves the alpha of the canvas alone, or it would grey the landscape behind.
    const light = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: SrcAlphaFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, side: DoubleSide, uniforms: this.uniforms }
    this.ribbon = new Mesh(shape, new ShaderMaterial({ ...light, depthTest: false, fragmentShader: RIBBON, vertexShader: 'attribute vec4 place; varying vec4 vAt; void main() { vAt = place; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }' }))
    this.aura = new Mesh(new CylinderGeometry(1.16, 1, 1, 48, 1, true).translate(0, 0.5, 0), new ShaderMaterial({ ...light, fragmentShader: AURA, vertexShader: 'varying vec2 vUp; varying float vFace; void main() { vUp = uv; vFace = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }' }))
    this.ribbon.frustumCulled = this.aura.frustumCulled = false
    this.ribbon.renderOrder = 7
    this.aura.renderOrder = 4
    this.aura.visible = false
    this.add(this.ribbon, this.aura)
  }

  /** Light gathers around an animal, which begins to shine itself: `bright` 1 is all white. */
  gather(who: Dino, bright = 0.13): void {
    const { box } = who.model.head, size = who.scale.x, long = (box[3] - box[0]) * size, tall = box[4] * size, { sparks } = this.stage
    this.aura.position.set(who.position.x, 0.02, who.position.z)
    this.aura.rotation.y = who.rotation.y
    this.aura.scale.set(long / 2, tall * 1.5, Math.min(1.1, long * 0.24))
    this.who = who
    this.bright = bright
    this.goal = 1
    sparks.mark('ring', this.aura.position.clone(), long * 0.5, 0.6)
    sparks.burst(who.position.clone().setY(tall * 0.5), { count: 42, colors: this.colors, speed: 1.6, weight: -5, size: 0.42, life: 0.9, shape: 'star', wide: long * 0.42 })
  }
  /** The light around it dies down. */
  rest(): void {
    this.goal = 0
  }

  /** It strikes at `to`. A beam comes from `mouth`, or out of the sky without one. `power` 1, or more for the last blow. */
  strike(to: Vector3, power: number, mouth?: () => Vector3): void {
    // From above the upper edge, also on a phone that is held upright.
    const sky = (x: number, y = 14) => new Vector3(to.x + x, y, to.z)
    const add = (way: Way, wide: number, life: number, from: Vector3 | (() => Vector3), end = to, wait = 0) => this.streaks.push({ way, wide, life, at: -wait, from: typeof from === 'function' ? from : () => from, to: end })
    const near = (x: number, y = 0) => to.clone().add(new Vector3(x, y, 0))
    if (this.way === 'bolt') for (let i = 0; i < 2 + power; i++) add('bolt', 0.34 + 0.1 * power, 0.5 + 0.1 * power, sky((i - (1 + power) / 2) * 2.4), i ? near((i % 2 ? 1 : -1) * 0.35 * i, -0.5) : to, i * 0.05)
    else if (this.way === 'meteor') for (let i = 0; i < 2 + 2 * power; i++) add('meteor', 0.42 + 0.12 * power * (i % 3 ? 0.6 : 1), 0.34, sky(-3.4 + (i % 3) * 0.7, 6.4), i ? near(((i * 7) % 5) * 0.32 - 0.64, ((i * 3) % 4) * 0.3 - 0.45) : to, i * 0.085)
    else add('beam', 0.5 + 0.2 * power, 0.55 + 0.15 * power, mouth ?? sky(0))
    this.impact = { wait: LEAD[this.way], land: () => this.land(to, power) }
  }

  /** Light bursts out, and rings of it roll over the ground. */
  private land(to: Vector3, power: number): void {
    const { sparks } = this.stage
    const out = to.clone().setZ(to.z + 1.4)
    sparks.burst(out, { count: 30 + 14 * power, colors: this.colors, speed: 7 + power, weight: 3, size: 0.42, life: 0.9, shape: 'star', wide: 0.4 })
    sparks.burst(out, { count: 3, colors: [this.colors[1]], speed: 0.4, weight: 0, size: 3.4 + power, life: 0.45, wide: 0.2 })
    for (const i of [0, 1, 2].slice(0, 1 + power)) sparks.mark('ring', new Vector3(to.x, 0.06, to.z + 0.6), 1.5 + i * 0.7, 0.55 + i * 0.12)
    sparks.mark('wave', out, 1.1 + 0.5 * power, 0.45, 0, this.colors[1])
  }

  update(dt: number): void {
    const { clock, power } = this.uniforms
    clock.value += dt
    power.value += (this.goal - power.value) * (1 - Math.exp(-dt * 9))
    if (this.who) this.who.glow = power.value * this.bright
    // Seen for a moment at the start, though empty: so the shaders are ready when it matters.
    this.aura.visible = power.value > 0.02 || clock.value < 0.2
    if (this.impact && (this.impact.wait -= dt) <= 0) this.impact.land(), (this.impact = undefined)
    if ((this.flicker -= dt) < 0) (this.flicker = 0.08), this.seed++
    if (this.goal && Math.random() < dt * 40) this.stage.sparks.burst(this.aura.position.clone().add(new Vector3((Math.random() - 0.5) * this.aura.scale.x * 1.8, 0.1, 0.4)), { count: 1, colors: this.colors, speed: 0.5, weight: -6, size: 0.4, life: 0.8, shape: 'star', wide: 0.2 })
    this.streaks = this.streaks.filter(s => (s.at += dt) < s.life)
    const { position, place } = this.ribbon.geometry.attributes as Record<string, BufferAttribute>, p = new Vector3(), side = new Vector3()
    let n = 0
    for (const [i, s] of this.streaks.entries()) {
      if (s.at < 0) continue
      const t = s.at / s.life, from = s.from(), way = s.to.clone().sub(from)
      side.set(-way.y, way.x, 0).normalize()
      const draw = (steps: number, kind: number, spot: (share: number, k: number) => { along: number; off?: number; wide: number; light: number }) => {
        // One more dark pair at each end, so that two ribbons do not hang together.
        for (let j = -1; j <= steps + 1 && n < PAIRS; j++, n++) {
          const k = Math.min(steps, Math.max(0, j)), { along, off = 0, wide, light } = spot(k / steps, k)
          p.copy(from).addScaledVector(way, along)
          for (const y of [-1, 1]) {
            position.setXYZ(n * 2 + (y + 1) / 2, p.x + side.x * (off + wide * y), p.y + side.y * (off + wide * y), p.z)
            place.setXYZW(n * 2 + (y + 1) / 2, k / steps, y, kind, j === k ? light : 0)
          }
        }
      }
      // A bolt zigzags anew every few pictures. It never flickers in brightness: that is bad for some children.
      if (s.way === 'bolt') draw(22, 0, (x, k) => ({ along: x, off: k % 22 ? Math.sin((k * 12.9898 + i * 78.233 + this.seed * 37.719) * 43.7585) * 0.42 : 0, wide: s.wide * (1.25 - 0.4 * x), light: (1 - t) ** 0.6 }))
      else if (s.way === 'meteor') draw(8, 1, x => ({ along: Math.min(1, t * 1.25) - 0.36 * (1 - x), wide: s.wide, light: 1 - Math.max(0, t - 0.8) * 5 }))
      // It goes through the target and fades out behind it.
      else draw(10, 2, x => ({ along: x * 1.3 * Math.min(1, t * 7), wide: s.wide * Math.min(1, t * 9, (1 - t) * 4) * (0.55 + 0.45 * Math.min(1, x * 3.3)), light: 1 }))
    }
    this.ribbon.geometry.setDrawRange(0, Math.max(0, n - 1) * 6)
    position.needsUpdate = place.needsUpdate = true
  }

  dispose(): void {
    this.removeFromParent()
    for (const mesh of [this.ribbon, this.aura]) mesh.geometry.dispose(), mesh.material.dispose()
  }
}
