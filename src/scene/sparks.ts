import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, NormalBlending, PlaneGeometry, Points, ShaderMaterial, SRGBColorSpace, Vector3, type Blending } from 'three'

export interface Burst {
  count: number
  colors: string[]
  /** units a second */
  speed?: number
  /** pulls down (positive) or lets rise (negative) */
  weight?: number
  size?: number
  life?: number
  /** spread of the starting places */
  wide?: number
  shape?: 'dot' | 'star' | 'chip'
}
interface Bit { at: Vector3; go: Vector3; weight: number; age: number; life: number; size: number; color: Color; turn: number }

const MOST = 420, SHAPES = ['dot', 'star', 'chip'] as const

/** One cloud of bits of the same shape. */
class Cloud extends Points<BufferGeometry, ShaderMaterial> {
  bits: Bit[] = []
  constructor(shape: number, blending: Blending) {
    const g = new BufferGeometry()
    for (const [name, n] of [['position', 3], ['tint', 4], ['form', 2]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(MOST * n), n))
    super(g, new ShaderMaterial({
      transparent: true, depthWrite: false, blending, uniforms: { shape: { value: shape } },
      vertexShader: `uniform float viewHeight; attribute vec4 tint; attribute vec2 form; varying vec4 vTint; varying float vTurn;
void main() { vTint = tint; vTurn = form.y; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = form.x * projectionMatrix[1][1] * viewHeight / -p.z; }`,
      fragmentShader: `uniform int shape; varying vec4 vTint; varying float vTurn;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.; float c = cos(vTurn), s = sin(vTurn); p = mat2(c, s, -s, c) * p; float a;
  if (shape == 0) a = pow(max(0., 1. - length(p)), 1.6);
  else if (shape == 1) { vec2 q = abs(p); a = clamp(.06 / (q.x * q.y * 9. + .035) - .55, 0., 1.) * smoothstep(1., .35, length(p)); a += smoothstep(.35, 0., length(p)); }
  else a = step(max(abs(p.x) * 1.1 + p.y * .5, -p.y * 1.4), .52);
  if (a < .01) discard;
  gl_FragColor = vec4(vTint.rgb, vTint.a * min(1., a));
  #include <colorspace_fragment>
}`,
    }))
    this.material.uniforms.viewHeight = { value: 1 }
    this.frustumCulled = false
    this.renderOrder = 5
  }
  update(dt: number, height: number): void {
    this.bits = this.bits.filter(b => (b.age += dt) < b.life)
    const { position, tint, form } = this.geometry.attributes as Record<string, BufferAttribute>
    this.bits.forEach((b, i) => {
      b.go.y -= b.weight * dt
      b.go.multiplyScalar(Math.exp(-dt * 1.3))
      b.at.addScaledVector(b.go, dt)
      if (b.weight > 0 && b.at.y < 0.03) (b.at.y = 0.03), (b.go.y *= -0.35), (b.go.x *= 0.6), (b.go.z *= 0.6)
      const t = b.age / b.life
      position.setXYZ(i, b.at.x, b.at.y, b.at.z)
      tint.setXYZW(i, b.color.r, b.color.g, b.color.b, Math.min(1, t * 12) * (1 - t) ** 0.7)
      form.setXY(i, b.size * (0.6 + 0.4 * (1 - t)), (b.turn += dt * b.go.x))
    })
    this.geometry.setDrawRange(0, this.bits.length)
    for (const a of [position, tint, form]) a.needsUpdate = true
    this.material.uniforms.viewHeight.value = height / 2
  }
}

/** Pictures that flash up where an attack lands, drawn once. */
export type Mark = 'burst' | 'slash' | 'bite' | 'ring' | 'wave' | 'flash'
function drawMark(kind: Mark): CanvasTexture {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!, S = 512
  canvas.width = canvas.height = S
  c.translate(S / 2, S / 2)
  const spikes = (n: number, far: number, near: number, color: string, turn = 0) => {
    c.beginPath()
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 + turn, r = i % 2 ? near : far * (0.78 + 0.22 * Math.abs(Math.sin(i * 2.7)))
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    c.fillStyle = color
    c.fill()
  }
  if (kind === 'burst') spikes(13, 250, 122, '#e8320f', 0.1), spikes(12, 212, 104, '#ff9a16'), spikes(11, 166, 84, '#ffe45c', 0.3), spikes(9, 112, 58, '#fffdf0', 0.1)
  if (kind === 'slash') for (const x of [-110, 0, 110]) for (const [w, color] of [[44, '#ff5a1f'], [30, '#ffd75e'], [16, '#ffffff']] as const) {
    c.beginPath()
    c.moveTo(x + 90, -235)
    c.quadraticCurveTo(x + 10 - w, -10, x - 80, 235)
    c.quadraticCurveTo(x + 10 + w, 10, x + 90, -235)
    c.fillStyle = color
    c.fill()
  }
  if (kind === 'bite') for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const x = -200 + i * 80, y = side * (46 + Math.abs(i - 2.5) * 16), long = 118 - Math.abs(i - 2.5) * 14
    c.beginPath()
    c.moveTo(x - 38, y + side * long * 0.9)
    c.quadraticCurveTo(x - 24, y, x, y - side * 34)
    c.quadraticCurveTo(x + 24, y, x + 38, y + side * long * 0.9)
    c.closePath()
    c.fillStyle = '#fffdf2'
    c.strokeStyle = '#d8371a'
    c.lineWidth = 13
    c.lineJoin = 'round'
    c.stroke()
    c.fill()
  }
  if (kind === 'ring') for (const [r, w, color] of [[220, 34, 'rgba(255,190,80,.7)'], [220, 14, '#fff6d8']] as const) {
    c.beginPath()
    c.arc(0, 0, r, 0, 7)
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
  if (kind === 'wave' || kind === 'flash') {
    const g = c.createRadialGradient(0, 0, 90, 0, 0, 252)
    for (const [at, light] of kind === 'flash' ? [[0, 1], [0.2, 0.96], [0.6, 0.45], [1, 0]] : [[0, 0], [0.55, 0.1], [0.82, 0.55], [0.9, 1], [0.95, 0.4], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${light})`)
    c.fillStyle = g
    c.fillRect(-S / 2, -S / 2, S, S)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** All the small things that fly, glitter and flash. */
export class Sparks extends Group {
  private clouds = SHAPES.flatMap((_, i) => [new Cloud(i, NormalBlending), new Cloud(i, AdditiveBlending)])
  private marks: { mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; age: number; life: number; size: number; grow: number }[] = []
  /** Used again and again: a new material each time would make the graphics chip build its program anew in the middle of an attack. */
  private spare: Mesh<PlaneGeometry, MeshBasicMaterial>[] = []
  private pictures = new Map<Mark, CanvasTexture>()

  constructor() {
    super()
    this.add(...this.clouds)
  }

  burst(at: Vector3, { count, colors, speed = 3, weight = 4, size = 0.22, life = 0.9, wide = 0.1, shape = 'dot' }: Burst, glow = shape !== 'chip'): void {
    const cloud = this.clouds[SHAPES.indexOf(shape) * 2 + Number(glow)]
    for (let i = 0; i < count && cloud.bits.length < MOST; i++) {
      const go = new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()
      cloud.bits.push({
        at: at.clone().addScaledVector(go, wide * Math.random()), go: go.multiplyScalar(speed * (0.35 + Math.random() * 0.65)), weight, age: 0, life: life * (0.6 + Math.random() * 0.6),
        size: size * (0.5 + Math.random() * 0.8), color: new Color(colors[Math.floor(Math.random() * colors.length)]), turn: Math.random() * 6,
      })
    }
  }

  /** A picture that pops up in front of `at` and fades. */
  mark(kind: Mark, at: Vector3, size: number, life = 0.45, turn = 0, color = '#ffffff'): void {
    if (!this.pictures.has(kind)) this.pictures.set(kind, drawMark(kind))
    const map = this.pictures.get(kind)!, mesh = this.spare.pop() ?? new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }))
    mesh.material.map = map
    mesh.material.color.set(color)
    mesh.scale.setScalar(0)
    mesh.position.copy(at)
    mesh.rotation.set(kind === 'ring' ? -1.35 : 0, 0, turn)
    mesh.renderOrder = 6
    this.marks.push({ mesh, age: 0, life, size, grow: kind === 'ring' || kind === 'wave' ? 2.4 : 0.25 })
    this.add(mesh)
  }

  /** `height` of the picture in real pixels, which a slow device lowers. */
  update(dt: number, height: number): void {
    for (const cloud of this.clouds) cloud.update(dt, height)
    this.marks = this.marks.filter(m => {
      const t = (m.age += dt) / m.life
      if (t >= 1) {
        m.mesh.removeFromParent()
        this.spare.push(m.mesh)
        return false
      }
      m.mesh.scale.setScalar(m.size * (Math.min(1, t * 7) + m.grow * t))
      m.mesh.material.opacity = Math.min(1, (1 - t) * 2.2)
      return true
    })
  }
  wipe(): void {
    for (const cloud of this.clouds) cloud.bits = []
    for (const m of this.marks) m.age = m.life
  }
}
