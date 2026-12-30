import { ACESFilmicToneMapping, Group, Mesh, Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, WebGLRenderer } from 'three'
import { lightUp, surround } from './light.ts'
import { Sparks } from './sparks.ts'

/** The part of the screen the scene has to itself, and the size of what is to be seen there (in units; a dinosaur is about 5 long). */
export interface Shot { left: number; top: number; width: number; height: number; wide: number; tall: number }
export interface Actor extends Object3D { update(dt: number): void }

/** Where the horizon lies in both backdrops, from the top, and their shape. */
const HORIZON = 0.42, SHAPE = 2560 / 1600
/** How high the viewer's eyes are, and how far away. */
const EYE = 1.75, FAR = 13
export const calm = matchMedia('(prefers-reduced-motion: reduce)')

/** The one 3D picture behind all screens. */
export class Stage {
  readonly scene = new Scene()
  readonly sparks: Sparks
  private renderer: WebGLRenderer
  private camera = new PerspectiveCamera(30, 1, 1, 60)
  private actors = new Group()
  private now = { x: 0, y: 0, unit: 60 }
  private goal = { x: 0, y: 0, unit: 60 }
  private shaking = 0
  private last = 0
  private slow = 0
  /** At most so many pixels for each one of the page. */
  private ratio = 2
  private on = false
  private canvas: HTMLCanvasElement
  private backdrop: HTMLElement
  /** Called on every frame, for screens that move things themselves. */
  tick: ((dt: number) => void) | undefined

  constructor(canvas: HTMLCanvasElement, backdrop: HTMLElement) {
    this.canvas = canvas
    this.backdrop = backdrop
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    lightUp(this.scene, this.renderer)
    canvas.addEventListener('webglcontextrestored', () => surround(this.scene, this.renderer))
    // It writes no depth, or it would cut off every light that reaches below the ground.
    const ground = new Mesh(new PlaneGeometry(60, 30), new ShadowMaterial({ opacity: 0.5, color: '#120a05', depthWrite: false }))
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    this.sparks = new Sparks()
    this.scene.add(ground, this.actors, this.sparks)
    addEventListener('resize', () => this.resize())
    document.addEventListener('visibilitychange', () => (this.last = 0))
    this.resize()
  }

  add(...actors: Actor[]): void {
    this.actors.add(...actors)
  }
  clear(): void {
    this.tick = undefined
    this.dim(false)
    for (const actor of [...this.actors.children]) (actor as Partial<{ dispose(): void }>).dispose?.() ?? actor.removeFromParent()
    this.sparks.wipe()
  }

  place(name: 'mori' | 'kazan'): void {
    this.backdrop.dataset.place = name
  }

  /** The landscape gets dark, so that light stands out. */
  dim(on: boolean): void {
    this.backdrop.toggleAttribute('data-dim', on)
  }

  /** Points the camera so that the shot is filled. `cut` jumps there, otherwise it glides. */
  frame(shot: Shot, cut = false): void {
    const unit = Math.min(shot.width / shot.wide, shot.height / shot.tall)
    // The feet stand near the lower edge of the free part.
    const feet = shot.top + shot.height / 2 + (shot.tall / 2) * unit * 0.86
    this.goal = { x: shot.left + shot.width / 2, y: feet - EYE * unit, unit }
    if (cut || calm.matches) this.now = { ...this.goal }
    this.aim()
  }

  shake(strength = 1): void {
    if (!calm.matches) this.shaking = Math.max(this.shaking, strength)
  }

  start(): void {
    if (this.on) return
    this.on = true
    this.last = 0
    this.canvas.hidden = false
    this.renderer.setAnimationLoop(time => this.draw(time))
  }
  stop(): void {
    this.on = false
    this.renderer.setAnimationLoop(null)
    this.canvas.hidden = true
  }

  private draw(time: number): void {
    const dt = this.last ? Math.min(0.05, (time - this.last) / 1000) : 1 / 60, late = this.last ? time - this.last : 0
    this.last = time
    // A weak phone gets fewer pixels instead of a stutter. Thirty pictures a second are fine: some screens show no more.
    this.slow = late > 40 && late < 250 ? this.slow + 1 : Math.max(0, this.slow - 0.5)
    if (this.slow > 45 && this.renderer.getPixelRatio() > 1) {
      this.ratio = Math.max(1, this.renderer.getPixelRatio() - 0.5)
      this.slow = 0
      this.resize()
    }
    const ease = 1 - Math.exp(-dt * 6)
    for (const key of ['x', 'y', 'unit'] as const) this.now[key] += (this.goal[key] - this.now[key]) * ease
    this.shaking = Math.max(0, this.shaking - dt * 2.4)
    this.aim(time)
    for (const actor of this.actors.children as Actor[]) actor.update?.(dt)
    this.tick?.(dt)
    this.sparks.update(dt, this.canvas.height)
    this.renderer.render(this.scene, this.camera)
  }

  private aim(time = 0): void {
    const w = innerWidth, h = innerHeight, { unit } = this.now, power = this.shaking ** 2 * 9
    const x = this.now.x + Math.sin(time * 0.071) * power, y = this.now.y + Math.sin(time * 0.093 + 1) * power
    // A level camera whose picture is shifted keeps upright things upright and the horizon where it belongs.
    this.camera.fov = (2 * Math.atan(h / 2 / (unit * FAR)) * 180) / Math.PI
    this.camera.aspect = w / h
    this.camera.position.set(0, EYE, FAR)
    this.camera.setViewOffset(w, h, w / 2 - x, h / 2 - y, w, h)
    this.camera.updateMatrixWorld()
    // The backdrop covers the screen with its horizon behind the one of the camera.
    const high = Math.max(w / SHAPE, (y + 12) / HORIZON, (h - y + 12) / (1 - HORIZON), (2 * Math.max(x, w - x)) / SHAPE), wide = high * SHAPE
    this.backdrop.style.backgroundSize = `${wide}px ${high}px`
    this.backdrop.style.backgroundPosition = `${x - wide / 2}px ${y - high * HORIZON}px`
  }

  private resize(): void {
    this.renderer.setPixelRatio(Math.min(this.ratio, devicePixelRatio))
    this.renderer.setSize(innerWidth, innerHeight, false)
    this.aim()
  }
}
