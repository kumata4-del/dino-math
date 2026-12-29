import { BufferAttribute, Color, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Shape, ShapeGeometry, SphereGeometry, Vector3, type IUniform } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { scales } from '../dino/skin.ts'
import type { Actor, Stage } from './stage.ts'

const SIZE = 1.35

/** A burning rock with an angry face. */
export class Meteor extends Group implements Actor {
  readonly middle = new Vector3()
  private stage: Stage
  private rock = new Group()
  private uniforms: Record<string, IUniform> = { grain: { value: scales() }, clock: { value: 0 }, heat: { value: 0.4 }, flash: { value: 0 } }
  private clock = 0
  private back = 0
  private joy = 0
  private gone = -1
  private trash: { dispose(): void }[] = []
  private hue: string[]

  constructor(stage: Stage, blue: boolean) {
    super()
    this.stage = stage
    this.hue = blue ? ['#7ff0ff', '#38a8ff', '#e8fdff'] : ['#ffcf5a', '#ff7a1f', '#fff0b8']
    const body = mergeVertices(new IcosahedronGeometry(SIZE, 22).deleteAttribute('uv').deleteAttribute('normal')), at = body.getAttribute('position') as BufferAttribute, p = new Vector3()
    const pits = Array.from({ length: 26 }, (_, i) => ({ at: new Vector3().setFromSphericalCoords(1, Math.acos(1 - (2 * (i + 0.5)) / 26), i * 2.4), r: 0.2 + ((i * 7) % 5) * 0.05 }))
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i).normalize()
      // Keep the face smooth.
      const front = Math.max(0, p.z - 0.45), calm = 1 - 0.85 * Math.min(1, Math.max(0, p.z - 0.35) * 3)
      let r = 1 + calm * (0.07 * Math.sin(p.x * 5 + 1) * Math.sin(p.y * 4.3) + 0.05 * Math.sin(p.z * 9 + p.x * 7) + 0.03 * Math.sin(p.y * 17 + p.z * 13))
      for (const pit of pits) {
        const d = p.distanceTo(pit.at) / pit.r
        if (d < 1.35) r += (d < 1 ? -0.1 * (1 - d * d) : 0.05 * Math.sin(((d - 1) / 0.35) * Math.PI)) * (front > 0 ? Math.max(0, 1 - front * 5) : 1)
      }
      p.multiplyScalar(SIZE * r)
      at.setXYZ(i, p.x, p.y, p.z)
    }
    body.computeVertexNormals()
    const stone = new MeshStandardMaterial({ roughness: 0.85 })
    const lava = new Color(this.hue[1])
    this.uniforms.lava = { value: lava }
    stone.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms)
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = position;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vOwn; uniform sampler2D grain; uniform float clock, heat, flash; uniform vec3 lava;
vec4 rockAt(float s) { vec3 w = pow(abs(normalize(vOwn)), vec3(5.)); w /= w.x + w.y + w.z; return texture2D(grain, vOwn.zy * s) * w.x + texture2D(grain, vOwn.xz * s) * w.y + texture2D(grain, vOwn.xy * s) * w.z; }`)
        .replace('#include <color_fragment>', `
vec4 plate = rockAt(.2), fine = rockAt(.9);
diffuseColor.rgb = mix(vec3(.035, .022, .025), vec3(.17, .115, .1), plate.g * .6 + fine.g * .4) * mix(.4, 1.1, fine.r);
float lines = 1. - smoothstep(.02, .3 + heat * .25, plate.r + (fine.b - .5) * .12);`)
        .replace('#include <emissivemap_fragment>', `
totalEmissiveRadiance += (lava * 1.5 + vec3(.3, .16, .02) * lines) * lines * (.5 + heat + .2 * sin(clock * 4. + vOwn.x * 3.));
totalEmissiveRadiance += lava * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.) * (.5 + heat * .6);
totalEmissiveRadiance = mix(totalEmissiveRadiance, lava * 1.4 + .25, flash);`)
    }
    const shell = new Mesh(body, stone)
    shell.castShadow = shell.receiveShadow = true
    this.rock.add(shell)
    this.trash.push(body, stone, ...this.face(stone))
    this.add(this.rock)
  }

  /** Slanted burning eyes under heavy brows, and a jagged grin. */
  private face(stone: MeshStandardMaterial): { dispose(): void }[] {
    const fire = new MeshBasicMaterial({ color: this.hue[0], toneMapped: false }), dark = new MeshBasicMaterial({ color: '#160807' })
    const ball = new SphereGeometry(1, 20, 14), chunk = new IcosahedronGeometry(1, 1)
    chunk.computeVertexNormals()
    for (const side of [-1, 1]) {
      const eye = new Mesh(ball, fire), pupil = new Mesh(ball, dark), rim = new Mesh(ball, dark), brow = new Mesh(chunk, stone)
      rim.scale.set(0.34, 0.27, 0.1)
      rim.position.set(side * 0.45, 0.19, SIZE * 0.93 - 0.02)
      eye.scale.set(0.27, 0.2, 0.1)
      eye.position.set(side * 0.45, 0.2, SIZE * 0.93)
      pupil.scale.set(0.055, 0.12, 0.05)
      pupil.position.set(side * 0.4, 0.17, SIZE * 0.93 + 0.085)
      brow.scale.set(0.42, 0.17, 0.24)
      brow.position.set(side * 0.47, 0.4, SIZE * 0.93)
      brow.rotation.z = side * 0.48
      brow.castShadow = true
      this.rock.add(eye, pupil, rim, brow)
    }
    const grin = new Shape()
    const top = [[-0.55, -0.22], [-0.4, -0.36], [-0.27, -0.27], [-0.13, -0.4], [0, -0.29], [0.13, -0.4], [0.27, -0.27], [0.4, -0.36], [0.55, -0.22]], low = [[0.4, -0.56], [0.26, -0.5], [0.13, -0.66], [0, -0.55], [-0.13, -0.66], [-0.26, -0.5], [-0.4, -0.56]]
    top.concat(low).forEach(([x, y], i) => grin[i ? 'lineTo' : 'moveTo'](x, y))
    // Laid onto the round front of the rock, the dark one a little larger behind the bright one.
    const mouth = (out: number, large: number, paint: MeshBasicMaterial) => {
      const shape = new ShapeGeometry(grin).translate(0, 0.42, 0).scale(large, large, 1).translate(0, -0.42, 0), at = shape.getAttribute('position') as BufferAttribute
      for (let i = 0; i < at.count; i++) at.setZ(i, Math.sqrt(Math.max(0, (SIZE * out) ** 2 - at.getX(i) ** 2 - at.getY(i) ** 2)))
      this.rock.add(new Mesh(shape, paint))
      return shape
    }
    return [ball, chunk, fire, dark, mouth(1.05, 1, fire), mouth(1.035, 1.2, dark)]
  }

  hit(left: number): void {
    this.back = 1
    this.uniforms.heat.value = 0.4 + (1 - left) * 0.9
    this.stage.sparks.burst(this.at(), { count: 26, colors: ['#5a4a46', '#3a2e2c', '#80695f'], speed: 6, weight: 10, size: 0.3, life: 1.1, shape: 'chip', wide: 0.8 })
  }
  /** Two jumps of joy, as the dark dinosaurs do. */
  hop(): void {
    this.joy ||= 1
  }
  /** It bursts. */
  die(): void {
    this.gone = 0
    const at = this.at(), { sparks } = this.stage
    sparks.burst(at, { count: 120, colors: ['#5a4a46', '#3a2e2c', this.hue[1]], speed: 9, weight: 9, size: 0.42, life: 1.7, shape: 'chip', wide: 1 })
    sparks.burst(at, { count: 90, colors: this.hue, speed: 8, weight: 1, size: 0.55, life: 1.3, shape: 'star', wide: 1 })
    sparks.burst(at, { count: 26, colors: this.hue, speed: 2.4, weight: -0.6, size: 3.2, life: 0.9, wide: 0.8 })
  }

  /** The middle of the rock in the scene. */
  at(): Vector3 {
    return this.rock.getWorldPosition(this.middle)
  }

  update(dt: number): void {
    this.clock += dt
    this.back = Math.max(0, this.back - dt * 1.6)
    this.joy = Math.max(0, this.joy - dt * 1.1)
    this.uniforms.clock.value = this.clock
    this.uniforms.flash.value = Math.max(0, this.back - 0.8) * 3.5
    this.rock.position.set(this.back * 0.5, SIZE + 0.35 + Math.sin(this.clock * 1.6) * 0.14 + this.back * 0.15 + Math.abs(Math.sin(this.joy * Math.PI * 2)) * 0.4, 0)
    this.rock.rotation.set(Math.sin(this.clock * 0.9) * 0.05, Math.sin(this.clock * 0.7) * 0.14 - this.back * 0.5, Math.sin(this.clock * 1.1) * 0.05 + Math.sin(this.clock * 38) * 0.09 * this.back)
    if (this.gone >= 0) {
      this.gone += dt
      this.rock.visible = this.gone < 0.08
      return
    }
    if (Math.random() < dt * 34) this.stage.sparks.burst(this.at().add(new Vector3((Math.random() - 0.5) * 2, 0.5, -0.8)), { count: 1, colors: this.hue, speed: 0.7, weight: -3.4, size: 0.9, life: 0.8, wide: 0.6 })
  }

  dispose(): void {
    this.removeFromParent()
    for (const x of this.trash) x.dispose()
  }
}
