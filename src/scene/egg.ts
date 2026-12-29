import { BackSide, CanvasTexture, CapsuleGeometry, Color, FrontSide, Group, InstancedMesh, LatheGeometry, Mesh, MeshStandardMaterial, Object3D, PointLight, RepeatWrapping, Vector2, Vector3, type IUniform } from 'three'
import { POWER } from '../core/egg.ts'
import { scales } from '../dino/skin.ts'
import type { Actor, Stage } from './stage.ts'

const TALL = 2.7, WIDE = 1.02, BREAK = 0.56, TEETH = 11
/** Half the width of the egg at a height from 0 to 1: round below, pointed above. */
const girth = (t: number) => WIDE * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * (1.09 - 0.26 * t)
/** The jagged line around the egg where it opens, as a height from 0 to 1. */
const edge = (u: number) => {
  const x = u * TEETH, f = x - Math.floor(x), tall = 0.035 + 0.045 * Math.abs(Math.sin(Math.floor(x) * 5.3 + 1))
  return BREAK + (f < 0.5 ? f * 2 : 2 - f * 2) * tall - 0.03
}

/** A big egg in a nest. Each right answer cracks it a little more, the last one opens it. */
export class Egg extends Group implements Actor {
  readonly middle = new Vector3(0, TALL * 0.55, 0)
  private stage: Stage
  private whole = new Group()
  private upper = new Group()
  private bed: InstancedMesh
  private cracks: CanvasTexture
  private uniforms: Record<string, IUniform>
  private light = new PointLight('#ffb347', 0, 7)
  private power = 0
  private heat = 0
  private jolt = 0
  private clock = 0
  private opened = -1
  private trash: { dispose(): void }[] = []
  private shiny: boolean

  constructor(stage: Stage, spots: string, shiny: boolean) {
    super()
    this.stage = stage
    this.shiny = shiny
    const canvas = document.createElement('canvas')
    canvas.width = 2048
    canvas.height = 1024
    canvas.getContext('2d')!.fillRect(0, 0, 2048, 1024)
    this.cracks = new CanvasTexture(canvas)
    this.cracks.wrapS = RepeatWrapping
    this.cracks.anisotropy = 4
    this.uniforms = { cracks: { value: this.cracks }, grain: { value: scales() }, heat: { value: 0 }, clock: { value: 0 }, spots: { value: new Color(spots) }, shiny: { value: Number(shiny) } }
    const shape = new LatheGeometry(Array.from({ length: 65 }, (_, i) => new Vector2(girth(i / 64), (i / 64) * TALL)), 96).rotateY(Math.PI)
    this.trash.push(shape, this.cracks)
    const lower = new Group()
    for (const [group, part] of [[lower, -1], [this.upper, 1]] as const) for (const side of [FrontSide, BackSide]) {
      const shell = new Mesh(shape, this.shell(part, side === BackSide))
      shell.castShadow = side === FrontSide
      shell.receiveShadow = true
      group.add(shell)
    }
    this.light.position.set(0, TALL * 0.5, 0)
    this.whole.add(lower, this.light)
    this.whole.position.y = 0.06
    this.bed = this.nest()
    this.add(this.whole, this.upper, this.bed)
  }

  private shell(part: number, inside: boolean): MeshStandardMaterial {
    const material = new MeshStandardMaterial({ roughness: 0.55, side: inside ? BackSide : FrontSide })
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms)
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt; varying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = uv; vOwn = position;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec2 vAt; varying vec3 vOwn; uniform sampler2D cracks, grain; uniform float heat, clock, shiny; uniform vec3 spots;
float rim(float u) { float x = u * ${TEETH}., f = fract(x), tall = .035 + .045 * abs(sin(floor(x) * 5.3 + 1.)); return ${BREAK} + (f < .5 ? f * 2. : 2. - f * 2.) * tall - .03; }`)
        .replace('#include <color_fragment>', `
float over = (vAt.y - rim(vAt.x)) * ${part.toFixed(1)};
if (over < 0.) discard;
vec3 w = pow(abs(normalize(vec3(vOwn.x, (vOwn.y - 1.3) * .5, vOwn.z))), vec3(4.)); w /= w.x + w.y + w.z;
vec4 big = texture2D(grain, vOwn.zy * .42) * w.x + texture2D(grain, vOwn.xz * .42) * w.y + texture2D(grain, vOwn.xy * .42) * w.z;
vec4 small = texture2D(grain, vOwn.zy * 1.7) * w.x + texture2D(grain, vOwn.xz * 1.7) * w.y + texture2D(grain, vOwn.xy * 1.7) * w.z;
float spot = smoothstep(.62, .7, big.g) * smoothstep(.12, .4, big.r + (small.r - .5) * .3);
vec3 cream = mix(vec3(.6, .4, .2), vec3(.86, .7, .44), vAt.y);
if (shiny > .5) cream = mix(vec3(.75, .27, .01), vec3(1., .58, .06), vAt.y);
diffuseColor.rgb = mix(cream, spots * .8, spot * .92) * (.86 + .2 * small.g) * (.9 + .1 * small.b);
diffuseColor.rgb = mix(diffuseColor.rgb, spots * .55, smoothstep(.8, .86, small.g) * .35);
vec3 gap = texture2D(cracks, vAt).rgb;
${inside ? 'diffuseColor.rgb = vec3(.95, .82, .62) * .8;' : 'diffuseColor.rgb *= 1. - .9 * gap.r;'}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = shiny > .5 ? .22 : .5 + .25 * small.r;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = shiny > .5 ? .75 : 0.;')
        .replace('#include <emissivemap_fragment>', `
float beat = .75 + .25 * sin(clock * 5.);
${inside ? 'totalEmissiveRadiance += vec3(1., .55, .15) * heat * .5;' : `
totalEmissiveRadiance += (vec3(1.5, .42, .02) * gap.g + vec3(1., .3, .02) * gap.b * .45) * (.5 + heat) * beat + cream * shiny * .16;
totalEmissiveRadiance += vec3(1., .5, .12) * heat * heat * beat * .16;
totalEmissiveRadiance += vec3(1., .85, .55) * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.) * (.35 - shiny * .1);`}`)
    }
    this.trash.push(material)
    // Two shaders that differ only in their text need different names.
    material.customProgramCacheKey = () => `egg${part}${inside}`
    return material
  }

  private nest(): InstancedMesh {
    const twig = new CapsuleGeometry(0.035, 1, 3, 6), wood = new MeshStandardMaterial({ roughness: 0.9 }), nest = new InstancedMesh(twig, wood, 260), o = new Object3D(), color = new Color()
    for (let i = 0; i < nest.count; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.86 + Math.random() * 0.5, up = 0.05 + Math.random() * 0.34 * (1 - Math.abs(r - 1.1))
      o.position.set(Math.cos(a) * r, up, Math.sin(a) * r)
      o.rotation.set((Math.random() - 0.5) * 0.5, -a + (Math.random() - 0.5) * 0.9, 0, 'ZXY')
      o.rotateX(Math.PI / 2)
      o.scale.set(1, 0.5 + Math.random() * 0.6, 1).multiplyScalar(0.7 + Math.random() * 0.7)
      o.updateMatrix()
      nest.setMatrixAt(i, o.matrix)
      nest.setColorAt(i, color.setHSL(0.08 + Math.random() * 0.05, 0.4 + Math.random() * 0.25, 0.16 + Math.random() * 0.24))
    }
    nest.castShadow = nest.receiveShadow = true
    this.trash.push(twig, wood, nest)
    return nest
  }

  /** ビシッ: one more right answer. */
  crack(): void {
    this.power++
    this.jolt = 1
    const c = (this.cracks.image as HTMLCanvasElement).getContext('2d')!, [w, h] = [2048, 1024]
    c.lineCap = c.lineJoin = 'round'
    c.globalCompositeOperation = 'lighter'
    // Blue is the glow around a crack, red the dark gap, green the light in its middle. A crack gets thinner towards its end.
    const draw = (points: [number, number][], thick: number) => {
      for (const [color, wide] of [['#00f', 5], ['#f00', 1.5], ['#0f0', 0.62]] as const) for (let i = 1; i < points.length; i++) {
        const left = 1 - (i - 1) / points.length
        c.beginPath()
        c.moveTo(...points[i - 1])
        c.lineTo(...points[i])
        c.strokeStyle = color
        c.globalAlpha = color === '#00f' ? 0.3 : 1
        c.lineWidth = thick * wide * left
        c.stroke()
      }
      c.globalAlpha = 1
    }
    // It opens along this line, which grows to both sides from the front (u = 0.5).
    const at = (u: number): [number, number] => [u * w, (1 - edge(u)) * h], reach = this.power >= POWER ? 0.5 : this.power * 0.055
    for (const side of [-1, 1]) draw(Array.from({ length: 41 }, (_, i) => at(0.5 + side * (i / 40) * reach)), 9 + this.power)
    // Branches leave the line, each at a place of its own, so that they never cross.
    if (this.power < POWER) for (const side of [-1, 1]) {
      const from = at(0.5 + side * (this.power - 0.55) * 0.055), up = (this.power % 2 ? 1 : -1) * side
      const branch = (x: number, y: number, steps: number, lean: number, thick: number) => {
        const points: [number, number][] = [[x, y]]
        for (let i = 0; i < steps; i++) points.push([(x += (i % 2 ? 20 : -14) + lean + Math.random() * 6), (y -= up * (24 + Math.random() * 16))])
        draw(points, thick)
        return points
      }
      const main = branch(...from, 6, side * 5, 10), knee = main[2]
      branch(...knee, 3, side * 24, 6)
    }
    this.cracks.needsUpdate = true
    const { sparks } = this.stage, front = new Vector3(0, TALL * 0.6, 1)
    sparks.burst(front, { count: 14 + this.power * 5, colors: ['#ffdf8a', '#ffb13d', '#fff6d2'], speed: 3.4, size: 0.24, life: 0.8, shape: 'star', wide: 0.6 })
    sparks.burst(front, { count: 9, colors: ['#efe0b8', '#d9c491'], speed: 3, weight: 9, size: 0.14, life: 1, shape: 'chip', wide: 0.5 })
    this.stage.shake(0.35 + this.power * 0.06)
  }

  /** パカッ: the upper half flies off. */
  open(): void {
    this.opened = 0
    this.heat = 1.6
    const { sparks } = this.stage
    sparks.burst(this.middle, { count: 90, colors: ['#fff3c4', '#ffc94d', '#ff8a2a'], speed: 7, size: 0.4, life: 1.3, weight: 2, shape: 'star', wide: 0.8 })
    sparks.burst(this.middle, { count: 60, colors: ['#f3e6c4', '#d8c394', '#fffaf0'], speed: 6.5, weight: 11, size: 0.24, life: 1.6, shape: 'chip', wide: 0.8 })
    sparks.burst(this.middle, { count: 20, colors: ['#fff0c0'], speed: 1.4, weight: -0.4, size: 2.4, life: 0.7, wide: 0.5 })
    sparks.mark('ring', new Vector3(0, 0.2, 0), 2.6, 0.7)
    this.stage.shake(1)
  }

  update(dt: number): void {
    this.clock += dt
    this.jolt = Math.max(0, this.jolt - dt * 1.5)
    this.heat += ((this.opened >= 0 ? 0.35 : this.power / POWER) - this.heat) * Math.min(1, dt * 3)
    this.uniforms.heat.value = this.heat + this.jolt * 0.5
    this.uniforms.clock.value = this.clock
    this.light.intensity = this.heat * 9 + this.jolt * 14
    // Somebody moves inside, more and more often.
    const kick = Math.max(0, Math.sin(this.clock * (1.1 + this.power * 0.25)) - 0.86) * 7 * (0.4 + this.power * 0.18)
    this.whole.rotation.z = Math.sin(this.clock * 31) * 0.09 * this.jolt + Math.sin(this.clock * 17) * 0.05 * kick * Number(this.opened < 0)
    this.whole.scale.set(1 + this.jolt * 0.04, 1 - this.jolt * 0.05, 1 + this.jolt * 0.04)
    if (this.opened < 0) this.upper.position.copy(this.whole.position), this.upper.rotation.copy(this.whole.rotation), this.upper.scale.copy(this.whole.scale)
    if (this.shiny && this.opened < 0 && Math.random() < dt * 9) this.stage.sparks.burst(this.middle, { count: 1, colors: ['#fff3b8', '#ffd24a'], speed: 0.5, weight: -0.5, size: 0.4, life: 1, wide: 2.6, shape: 'star' })
    if (this.opened >= 0) {
      const t = (this.opened += dt)
      this.upper.position.set(-t * 2.6, 0.06 + t * 6 - t * t * 5.5, -t * 2.2)
      this.upper.rotation.set(-t * 3, 0, t * 5)
      // The rest makes room for the one who stands there now.
      const left = Math.max(0, 1 - Math.max(0, t - 0.25) / 0.45)
      this.whole.scale.multiplyScalar(left)
      this.bed.scale.setScalar(left)
      this.visible = t < 1.2
    }
  }

  dispose(): void {
    this.removeFromParent()
    for (const x of this.trash) x.dispose()
  }
}
