/**
 * Bakes the two pictures the animals stand in front of. Opened by tools/backdrop.py.
 * One picture is the mean of many frames. Each frame moves the eye inside the lens, the sun inside its disc, and takes the
 * light of another spot of the sky, all with real shadow maps. So soft shadows, sky light and depth of field come for free.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Camera, DepthTexture, DoubleSide, FloatType, HalfFloatType, InstancedBufferAttribute, InstancedMesh, LessEqualCompare,
  LinearFilter, Matrix4, Mesh, NearestFilter, NoBlending, OrthographicCamera, PlaneGeometry, Quaternion, RedFormat, RepeatWrapping, Scene, ShaderMaterial, UnsignedByteType, UnsignedIntType,
  Vector2, Vector3, WebGL3DRenderTarget, WebGLRenderer, WebGLRenderTarget, type Texture,
} from 'three'

const query = new URLSearchParams(location.search), id = query.get('id') as 'mori' | 'kazan'
const W = Number(query.get('w') ?? 1280), H = W * 0.625, FRAMES = Number(query.get('frames') ?? 24)
/** Eye height, height of the picture one unit away (30 degrees), and the horizon from the top. */
const EYE = 2, TALL = 2 * Math.tan(Math.PI / 12), WIDE = TALL * 1.6, HORIZON = 0.42
const TAU = Math.PI * 2, UP = new Vector3(0, 1, 0)

// ---------------------------------------------------------------- numbers

let seed = id === 'mori' ? 11 : 29
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const between = (a: number, b: number) => a + (b - a) * random()
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z)
const ball = () => {
  const y = between(-1, 1), a = random() * TAU, r = Math.sqrt(1 - y * y)
  return v3(r * Math.cos(a), y, r * Math.sin(a))
}

const PERM = new Uint8Array(512)
for (let i = 0; i < 256; i++) PERM[i] = i
for (let i = 255; i > 0; i--) {
  const j = Math.floor(random() * (i + 1)), t = PERM[i]
  PERM[i] = PERM[j]
  PERM[j] = t
}
PERM.copyWithin(256, 0, 256)
const corner = (h: number, x: number, y: number, z: number) => {
  const g = h & 15, u = g < 8 ? x : y, v = g < 4 ? y : g === 12 || g === 14 ? x : z
  return (g & 1 ? -u : u) + (g & 2 ? -v : v)
}
/** Gradient noise, about -1 to 1. */
function noise(x: number, y: number, z = 0): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z)
  x -= X
  y -= Y
  z -= Z
  const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10)
  const a = PERM[X & 255] + (Y & 255), b = PERM[(X + 1) & 255] + (Y & 255), k = Z & 255
  const at = (i: number, dz: number) => PERM[(PERM[i & 255] + k + dz) & 255]
  return mix(
    mix(mix(corner(at(a, 0), x, y, z), corner(at(b, 0), x - 1, y, z), u), mix(corner(at(a + 1, 0), x, y - 1, z), corner(at(b + 1, 0), x - 1, y - 1, z), u), v),
    mix(mix(corner(at(a, 1), x, y, z - 1), corner(at(b, 1), x - 1, y, z - 1), u), mix(corner(at(a + 1, 1), x, y - 1, z - 1), corner(at(b + 1, 1), x - 1, y - 1, z - 1), u), v), w)
}
function fbm(x: number, y: number, z = 0, octaves = 4): number {
  let sum = 0, a = 0.5
  for (let i = 0; i < octaves; i++) (sum += a * noise(x, y, z)), (x = x * 2.03 + 17.3), (y = y * 2.03 + 5.1), (z *= 2.03), (a *= 0.5)
  return sum
}
/** Sharp crests, 0 to 1. */
function crest(x: number, y: number, z = 0, octaves = 4): number {
  let sum = 0, a = 0.5
  for (let i = 0; i < octaves; i++) (sum += a * (1 - Math.abs(noise(x, y, z)) * 1.6)), (x = x * 2.1 + 9.2), (y = y * 2.1 + 3.7), (z *= 2.1), (a *= 0.5)
  return sum
}

// ---------------------------------------------------------------- shapes

type Tint = [along: number, open: number, chance: number]

/** Collects triangles. Tint: how far from the root to the tip, how open to the sky, a random number. */
class Shape {
  readonly p: number[] = []
  readonly n: number[] = []
  readonly t: number[] = []
  readonly i: number[] = []
  add(p: Vector3, n: Vector3, t: Tint): number {
    this.p.push(p.x, p.y, p.z)
    this.n.push(n.x, n.y, n.z)
    this.t.push(t[0], t[1], t[2])
    return this.p.length / 3 - 1
  }
  /** A grid of points. With `wrap` the last column meets the first. Its normal is row direction x column direction. */
  sheet(rows: number, columns: number, wrap: boolean, at: (i: number, j: number) => Vector3, tint: (i: number, j: number) => Tint): this {
    const base = this.p.length / 3, points: Vector3[] = [], a = v3(0, 0, 0), b = v3(0, 0, 0)
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) points.push(at(i, j))
    const get = (i: number, j: number) => points[clamp(i, 0, rows - 1) * columns + (wrap ? (j + columns) % columns : clamp(j, 0, columns - 1))]
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
      a.subVectors(get(i + 1, j), get(i - 1, j))
      b.subVectors(get(i, j + 1), get(i, j - 1))
      this.add(get(i, j), a.cross(b).normalize(), tint(i, j))
      if (i + 1 < rows && (wrap || j + 1 < columns)) {
        const q = base + i * columns, k = (j + 1) % columns
        this.i.push(q + j, q + k, q + columns + j, q + k, q + columns + k, q + columns + j)
      }
    }
    return this
  }
  tube(line: Vector3[], radius: (s: number) => number, sides: number, tint: (s: number) => Tint): this {
    const last = line.length - 1, side = v3(0.31, 0.2, 0.93), rings = line.map((_, i) => {
      const along = line[Math.min(last, i + 1)].clone().sub(line[Math.max(0, i - 1)]).normalize()
      side.addScaledVector(along, -side.dot(along)).normalize()
      return [side.clone(), side.clone().cross(along)]
    })
    return this.sheet(line.length, sides, true, (i, j) => {
      const a = (j / sides) * TAU, r = radius(i / last)
      return line[i].clone().addScaledVector(rings[i][0], Math.cos(a) * r).addScaledVector(rings[i][1], Math.sin(a) * r)
    }, i => tint(i / last))
  }
  /** Two triangles: enough for a leaf of a few pixels. */
  chip(from: Vector3, along: Vector3, normal: Vector3, length: number, width: number, tint: Tint, shade = normal): this {
    const side = along.clone().cross(normal).normalize().multiplyScalar(width / 2), mid = from.clone().addScaledVector(along, length * 0.42)
    const a = this.add(from, shade, [0, tint[1], tint[2]]), b = this.add(mid.clone().add(side).addScaledVector(normal, width * 0.12), shade, [0.4, tint[1], tint[2]])
    const c = this.add(mid.sub(side).addScaledVector(normal, width * 0.12), shade, [0.4, tint[1], tint[2]]), d = this.add(from.clone().addScaledVector(along, length).addScaledVector(normal, -length * 0.1), shade, [1, tint[1], tint[2]])
    this.i.push(a, b, c, b, d, c)
    return this
  }
  /** A long leaf with a fold in the middle that bends down towards its tip. */
  blade(from: Vector3, along: Vector3, normal: Vector3, length: number, width: number, droop: number, tint: Tint, cuts = 4, fold = 0.25): this {
    const side = along.clone().cross(normal).normalize(), base = this.p.length / 3
    for (let k = 0; k <= cuts; k++) {
      const s = k / cuts, half = (width / 2) * (0.18 + 0.82 * Math.sin(Math.PI * Math.min(1, s * 0.85 + 0.12)) ** 0.8) * (k === cuts ? 0 : 1)
      const mid = from.clone().addScaledVector(along, length * s).addScaledVector(UP, -droop * length * s * s), n = normal.clone().addScaledVector(along, droop * s * 1.4).normalize()
      this.add(mid.clone().addScaledVector(side, half).addScaledVector(normal, half * fold), n.clone().addScaledVector(side, -fold).normalize(), [s, tint[1], tint[2]])
      this.add(mid, n, [s, tint[1] * 0.85, tint[2]])
      this.add(mid.clone().addScaledVector(side, -half).addScaledVector(normal, half * fold), n.clone().addScaledVector(side, fold).normalize(), [s, tint[1], tint[2]])
      if (k < cuts) for (const q of [base + k * 3, base + k * 3 + 1]) this.i.push(q, q + 1, q + 3, q + 1, q + 4, q + 3)
    }
    return this
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.p), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.n), 3))
    g.setAttribute('tint', new BufferAttribute(new Float32Array(this.t), 3))
    g.setIndex(new BufferAttribute(new Uint32Array(this.i), 1))
    return g
  }
}

/** Ground seen from the eye: columns fan out, rows are given by their distance. */
function land(columns: number, rows: number[], height: (x: number, d: number) => number, tint: (x: number, d: number) => Tint): BufferGeometry {
  const p = new Float32Array(columns * rows.length * 3), t = new Float32Array(p.length), index = new Uint32Array((columns - 1) * (rows.length - 1) * 6)
  let k = 0, q = 0
  rows.forEach((d, i) => {
    for (let j = 0; j < columns; j++, k += 3) {
      const x = (j / (columns - 1) - 0.5) * WIDE * 1.12 * d, at = i * columns + j
      p[k] = x
      p[k + 1] = height(x, d)
      p[k + 2] = -d
      t.set(tint(x, d), k)
      if (i + 1 < rows.length && j + 1 < columns) index.set([at, at + 1, at + columns, at + 1, at + columns + 1, at + columns], q), (q += 6)
    }
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(p, 3))
  g.setAttribute('tint', new BufferAttribute(t, 3))
  g.setIndex(new BufferAttribute(index, 1))
  g.computeVertexNormals()
  return g
}
/** Rows that are even on the screen near the eye and even in log(distance) far away. */
const rowsTo = (near: number, turn: number, far: number, a: number, b: number) => [
  ...Array.from({ length: a }, (_, i) => 1 / mix(1 / near, 1 / turn, i / a)), ...Array.from({ length: b }, (_, i) => turn * (far / turn) ** (i / (b - 1)))]

/** A stone: a ball cut by flat planes, then worn. */
function rock(cuts: number, wear: number, detail: number): BufferGeometry {
  const planes = Array.from({ length: cuts }, () => ({ n: ball(), d: between(0.55, cuts > 20 ? 0.8 : 0.95) })), o = random() * 90
  return new Shape().sheet(detail, detail * 2, true, (i, j) => {
    const a = (j / detail / 2) * TAU, b = (i / (detail - 1)) * Math.PI, n = v3(Math.sin(b) * Math.cos(a), -Math.cos(b), Math.sin(b) * Math.sin(a))
    let r = 1.05
    for (const c of planes) r = Math.min(r, c.d / Math.max(0.05, n.dot(c.n)))
    return n.clone().multiplyScalar(r * (1 + wear * fbm(n.x * 2 + o, n.y * 2, n.z * 2, 4)))
  }, i => [i / detail, mix(0.45, 1, smooth(0.1, 0.6, i / detail)), 0.5]).geometry()
}

/** A frond one unit long that leaves its root along +x, rises and bends down. With `split` every side leaf is a small frond. */
function frond(o: { rise: number; bend: number; pairs: number; wide: number; slim: number; split?: number; lift?: number; droop?: number; stem?: number }): BufferGeometry {
  const s = new Shape(), line: Vector3[] = [], n = 36, droop = o.droop ?? 0.25, lift = o.lift ?? 0
  for (let k = 0, x = 0, y = 0; k <= n; k++) {
    line.push(v3(x, y, noise(k * 0.13, o.rise * 9) * 0.03))
    const a = o.rise - o.bend * (k / n) ** 1.25
    x += Math.cos(a) / n
    y += Math.sin(a) / n
  }
  s.tube(line, t => 0.011 * (1 - t * 0.85), 5, t => [t * 0.3, 0.7, 0])
  for (let i = 0; i < o.pairs; i++) for (const hand of [-1, 1]) {
    const t = mix(o.stem ?? 0.1, 0.99, (i + 0.5 + hand * 0.12) / o.pairs), k = Math.min(n - 1, Math.floor(t * n)), from = line[k].clone().lerp(line[k + 1], t * n - k)
    const along = line[k + 1].clone().sub(line[k]).normalize(), up = v3(-along.y, along.x, 0), a = mix(1.35, 0.75, t) + between(-0.06, 0.06)
    const length = o.wide * (Math.sin(Math.PI * mix(0.12, 1, t) ** 0.72) ** 0.75 + 0.04) * between(0.92, 1.08)
    const out = along.clone().multiplyScalar(Math.cos(a)).add(v3(0, 0, hand * Math.sin(a))).addScaledVector(up, lift).normalize(), chance = random()
    const normal = up.clone().addScaledVector(out, -up.dot(out)).normalize()
    if (!o.split) s.blade(from, out, normal, length, o.slim, droop, [0, 1, chance], 3)
    else {
      const side = out.clone().cross(normal).normalize()
      for (let q = 0; q < o.split; q++) for (const leg of [-1, 1]) {
        const u = (q + 0.6) / o.split, root = from.clone().addScaledVector(out, length * u).addScaledVector(UP, -droop * length * u * u)
        s.chip(root, side.clone().multiplyScalar(leg).addScaledVector(out, 0.55).normalize(), normal.clone().addScaledVector(out, droop * u).normalize(), (length * 1.9 * (1 - u) ** 0.55) / o.split + 0.006, (length * 0.85) / o.split, [u, 1, chance])
      }
      s.blade(from, out, normal, length, o.slim * 0.3, droop, [0, 0.9, chance], 3)
    }
  }
  return s.geometry()
}

/** A leafy tree about ten units high: wood and leaves. */
function leafy(o: { clumps: number; leaves: number; leaf: number; high: number; reach: number; flat: number; close?: boolean }): [BufferGeometry, BufferGeometry] {
  const wood = new Shape(), green = new Shape(), bend = between(-0.6, 0.6), trunk = (s: number) => v3(Math.sin(s * 3) * bend, s * o.high * 0.86, Math.sin(s * 2.2 + 1) * bend - 0.84 * bend)
  wood.tube(Array.from({ length: 12 }, (_, i) => trunk(i / 11)), s => 0.3 * (1 - s * 0.75) + 0.3 * Math.exp(-s * 18), 9, s => [s, mix(0.9, 0.35, s), 0.5])
  for (let c = 0; c < o.clumps; c++) {
    const a = c * 2.4 + between(-0.3, 0.3), q = Math.sqrt((c + 0.4) / o.clumps), size = o.reach * between(0.2, 0.46) * (1.15 - q * 0.35)
    const middle = v3(Math.cos(a) * q * o.reach * 0.8, o.high * (1 - o.flat * q * q) - size * 0.4 + between(-1.1, 0.5), Math.sin(a) * q * o.reach * 0.8), from = trunk(between(0.5, 0.85))
    wood.tube(Array.from({ length: 6 }, (_, i) => from.clone().lerp(middle, i / 5).add(v3(0, Math.sin((i / 5) * Math.PI) * -0.35, 0))), s => 0.11 * (1 - s * 0.7), 5, s => [s, 0.45, 0.5])
    for (let i = 0; i < o.leaves; i++) {
      const d = ball()
      if (d.y < -0.45) d.y *= -0.7
      const r = size * between(0.72, 1.06) * (1 + 0.22 * noise(d.x * 2.2 + c * 7, d.y * 2.2, d.z * 2.2)), at = middle.clone().add(v3(d.x * r, d.y * r * 0.66, d.z * r))
      const normal = ball().multiplyScalar(0.7).add(d).add(v3(0, 0.5, 0)).normalize(), along = ball().add(v3(0, -0.5, 0)).addScaledVector(d, 0.6)
      along.addScaledVector(normal, -along.dot(normal)).normalize()
      const open = clamp((0.35 + 0.65 * smooth(-0.7, 0.8, d.y)) * mix(0.6, 1, smooth(o.high * 0.55, o.high, at.y)))
      if (o.close) green.blade(at, along, normal, o.leaf * between(0.7, 1.3), o.leaf * 0.36, 0.3, [0, open, random()], 4)
      else green.chip(at, along, normal, o.leaf * between(0.7, 1.3), o.leaf * 0.55, [0, open, random()], normal.clone().lerp(d, 0.45).normalize())
    }
  }
  return [wood.geometry(), green.geometry()]
}

/** A conifer like a monkey puzzle tree: a bare stem and a crown of scaly ropes. `old` trees carry an umbrella, young ones a cone. */
function conifer(old: boolean, detail: number): [BufferGeometry, BufferGeometry] {
  const wood = new Shape(), green = new Shape(), high = 15, bend = between(-0.35, 0.35), trunk = (s: number) => v3(Math.sin(s * 2.4) * bend, s * high, Math.cos(s * 3) * bend * 0.5)
  wood.tube(Array.from({ length: 14 }, (_, i) => trunk(i / 13)), s => 0.27 * (1 - s * 0.8) + 0.2 * Math.exp(-s * 20), 9, s => [s, mix(1, 0.5, s), 0.5])
  const whorls = old ? 11 : 17, start = old ? 0.58 : 0.24
  for (let w = 0; w < whorls; w++) {
    const s = mix(start, 0.985, w / (whorls - 1)), q = w / (whorls - 1), reach = old ? 3.9 * Math.sin(Math.PI * mix(0.2, 0.9, q)) ** 0.7 * mix(0.75, 1, q) : 3.1 * (1 - q) ** 0.8 + 0.25
    const arms = Math.round(mix(6, 5, q))
    for (let b = 0; b < arms; b++) {
      const a = (b / arms) * TAU + w * 1.1 + between(-0.25, 0.25), out = v3(Math.cos(a), 0, Math.sin(a)), length = reach * between(0.8, 1.12), from = trunk(s), rise = old ? 0.32 : 0.1
      const at = (t: number) => from.clone().addScaledVector(out, length * t).add(v3(0, length * (rise * t * t * t + (old ? 0.1 : -0.12) * t), 0))
      wood.tube([0, 0.3, 0.6, 0.95].map(at), t => 0.055 * (1 - t * 0.7), 4, t => [t, 0.4, 0.5])
      const ropes = Math.max(3, Math.round(length * 2.6))
      for (let r = 0; r <= ropes; r++) for (const hand of r === ropes ? [0] : [-1, 1]) {
        const t = mix(0.3, 1, r / ropes), root = at(t), side = v3(-out.z, 0, out.x), dir = out.clone().multiplyScalar(0.75).addScaledVector(side, hand * 0.8).add(v3(0, 0.28, 0)).normalize(), long = between(0.7, 1.15) * (hand ? 1.25 - t * 0.55 : 0.8)
        const u = dir.clone().cross(UP).normalize(), v = u.clone().cross(dir)
        for (let k = 0; k < detail; k++) {
          const e = k / detail, p = root.clone().addScaledVector(dir, long * e).add(v3(0, 0.22 * long * e * e, 0)), c = k * 2.4, away = u.clone().multiplyScalar(Math.cos(c)).addScaledVector(v, Math.sin(c))
          const along = dir.clone().multiplyScalar(0.8).addScaledVector(away, 0.75).normalize()
          green.chip(p, along, away.clone().addScaledVector(dir, -0.5).normalize(), 0.3 * (1.1 - e * 0.5), 0.15 * (24 / detail) ** 0.5, [0, 0.5 + 0.5 * smooth(-0.6, 0.6, away.y) * t, random()], away.clone().add(v3(0, 0.6, 0)).normalize())
        }
      }
    }
  }
  return [wood.geometry(), green.geometry()]
}

// ---------------------------------------------------------------- shaders

const NOISE = /* glsl */ `
precision highp float; precision highp sampler3D;
uniform sampler3D grain;
vec4 N(vec3 p) { return texture(grain, p); }
float chance(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`
/** The colour of the empty air in a direction. The far sky and the haze in front of things share it, so far things melt away. */
const AIR = {
  mori: /* glsl */ `
uniform vec3 toSun;
uniform vec2 crater;
float forward(vec3 dir, float g) { return (1. - g * g) / pow(1. + g * g - 2. * g * dot(dir, toSun), 1.5); }
vec3 coolAir(vec3 dir) { return mix(vec3(.44, .56, .66), vec3(.22, .40, .68), smoothstep(-.35, .3, dir.x)) * .78; }
vec3 warmAir(vec3 dir) { return vec3(1.40, .90, .40) * (forward(dir, .72) * .115 + .03); }
vec3 air(vec3 dir) {
  float v = max(0., dir.y / -dir.z);
  vec3 c = mix(coolAir(dir) * 1.15, vec3(.035, .18, .46), 1. - exp(-v * 9.));
  return c + warmAir(dir) * mix(1.1, .40, smoothstep(0., .22, v));
}`,
  kazan: /* glsl */ `
uniform vec3 toSun;
uniform vec2 crater;
float forward(vec3 dir, float g) { return (1. - g * g) / pow(1. + g * g - 2. * g * dot(dir, toSun), 1.5); }
vec3 coolAir(vec3 dir) { return vec3(.17, .085, .16); }
vec3 warmAir(vec3 dir) {
  vec2 q = dir.xy / -dir.z - crater * vec2(1., .35);
  return vec3(1.1, .34, .09) * (.42 * exp(-dot(q, q) * 16.) + forward(dir, .5) * .05);
}
vec3 air(vec3 dir) {
  float v = max(0., dir.y / -dir.z), w = v + .05 * dir.x;
  vec3 c = mix(vec3(1.25, .42, .10), vec3(.75, .16, .10), smoothstep(.0, .075, w));
  c = mix(c, vec3(.27, .070, .16), smoothstep(.05, .145, w));
  c = mix(c, vec3(.060, .038, .130), smoothstep(.11, .22, w));
  return c + warmAir(dir) * .5;
}`,
}[id]

const VERTEX = /* glsl */ `
attribute vec3 tint;
varying vec3 vP, vN, vT; varying vec4 vL;
#ifdef USE_INSTANCING
attribute vec4 look;
#endif
void main() {
  mat4 m = modelMatrix; vL = vec4(.5, 1., 0., .5);
  #ifdef USE_INSTANCING
  m = m * instanceMatrix; vL = look;
  #endif
  vec4 w = m * vec4(position, 1.);
  vP = w.xyz; vN = mat3(m) * normal; vT = tint;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

/** The light on every surface: sun and one spot of the sky with shadow maps, light through leaves, light from the ground. */
const LIGHT = /* glsl */ `
precision highp sampler2DShadow;
varying vec3 vP, vN, vT; varying vec4 vL;
uniform vec3 eye, sunColor, skyDir, skyColor, bounce;
uniform sampler2DShadow sunNear, sunWide, skyMap;
uniform mat4 sunNearAt, sunWideAt, skyAt;
struct Surface { vec3 color, n, through, glow; float rough, open, gloss; };
float seen(sampler2DShadow map, mat4 at, vec3 p, float bias) {
  vec3 q = (at * vec4(p, 1.)).xyz;
  return any(greaterThan(abs(q - .5), vec3(.499))) ? -1. : texture(map, vec3(q.xy, q.z - bias));
}
float shine(vec3 n, vec3 v, vec3 l, float rough) {
  vec3 h = normalize(l + v); float a = rough * rough, a2 = a * a, nh = max(dot(n, h), 0.), nl = max(dot(n, l), 0.), nv = max(dot(n, v), .05), d = nh * nh * (a2 - 1.) + 1.;
  float f = .04 + .96 * pow(1. - max(dot(h, v), 0.), 5.);
  return min(6., a2 / (d * d) * f * nl / (4. * mix(nl, 1., a * .5) * mix(nv, 1., a * .5) + .02));
}
`
const LIT = /* glsl */ `
void main() {
  Surface s = Surface(vec3(.2), normalize(vN), vec3(0.), vec3(0.), .8, 1., 1.);
  #ifdef THIN
  if (!gl_FrontFacing) s.n = -s.n;
  #endif
  surface(s);
  vec3 v = normalize(eye - vP);
  float off = .012 + .0009 * distance(vP, eye), sun = seen(sunNear, sunNearAt, vP + s.n * off, .0004);
  if (sun < 0.) sun = seen(sunWide, sunWideAt, vP + s.n * off * 2.5, .0004);
  if (sun < 0.) sun = smoothstep(.35, .95, s.open);
  float sky = seen(skyMap, skyAt, vP + s.n * off * 3., .0008);
  if (sky < 0.) sky = s.open;
  #ifdef FAR
  // The mountains get their sun more from the side: it draws their shape.
  vec3 l = normalize(vec3(-.80, .42, .10));
  #else
  vec3 l = toSun;
  #endif
  float f = dot(s.n, l), g = dot(s.n, skyDir);
  vec3 c = sunColor * sun * (s.color * max(f, 0.) + s.through * (max(-f, 0.) * .85 + .15) + s.gloss * shine(s.n, v, l, s.rough));
  c += skyColor * 2. * sky * (s.color * max(g, 0.) + s.through * max(-g, 0.) + s.gloss * shine(s.n, v, skyDir, max(s.rough, .4)));
  c += s.color * bounce * (.55 - .45 * s.n.y) * s.open * (.35 + .65 * sky);
  gl_FragColor = vec4(min(c + s.glow, vec3(24.)), 1.);
}`

const lamp = {
  grain: { value: null as Texture | null }, toSun: { value: v3(0, 1, 0) }, sunColor: { value: v3(0, 0, 0) }, skyDir: { value: v3(0, 1, 0) }, skyColor: { value: v3(0, 0, 0) }, bounce: { value: v3(0, 0, 0) },
  eye: { value: v3(0, EYE, 0) }, crater: { value: new Vector2() },
  sunNear: { value: null as Texture | null }, sunWide: { value: null as Texture | null }, skyMap: { value: null as Texture | null },
  sunNearAt: { value: new Matrix4() }, sunWideAt: { value: new Matrix4() }, skyAt: { value: new Matrix4() },
}
type Values = Record<string, { value: unknown }>
/** `surface` is GLSL that fills in a Surface. */
const paint = (surface: string, values: Values = {}, flag = '') =>
  new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: `${flag && `#define ${flag}\n`}${NOISE}${AIR}${LIGHT}${surface}${LIT}`, uniforms: { ...lamp, ...values }, side: DoubleSide })

const BUMP = /* glsl */ `
vec3 bump(vec3 n, vec3 p, float size, float deep, int k) {
  float e = .012, h = N(p * size)[k];
  vec3 g = vec3(N((p + vec3(e / size, 0., 0.)) * size)[k], N((p + vec3(0., e / size, 0.)) * size)[k], N((p + vec3(0., 0., e / size)) * size)[k]) - h;
  return normalize(n - (g - n * dot(g, n)) * deep / e);
}
`
const leafPaint = (a: Vector3, b: Vector3, through: number, thin: boolean, rough = 0.5) => paint(/* glsl */ `
uniform vec3 leafA, leafB; uniform float through, rough;
void surface(inout Surface s) {
  vec3 c = mix(leafA, leafB, clamp(vL.x + (vT.z - .5) * .55, 0., 1.));
  c = mix(c, vec3(.20, .11, .035), clamp(vL.z + step(.975, vT.z) * .5, 0., 1.));
  s.color = c * vL.y * mix(.7, 1.1, vT.x); s.open = vT.y; s.rough = rough;
  s.through = s.color * vec3(1.75, 1.45, .30) * through * vT.y; s.gloss = .22;
}`, { leafA: { value: a }, leafB: { value: b }, through: { value: through }, rough: { value: rough } }, thin ? 'THIN' : '')

const stonePaint = (dark: Vector3, light: Vector3, moss: number) => paint(/* glsl */ `
uniform vec3 dark, light; uniform float moss;
${BUMP}
void surface(inout Surface s) {
  vec4 a = N(vP * .19 + vL.w * 7.), b = N(vP * .9);
  s.n = bump(bump(s.n, vP, .35, .035, 2), vP, 1.7, .006, 0);
  s.color = mix(dark, light, smoothstep(.3, .75, a.x * .6 + b.z * .45)) * (.65 + .6 * b.x) * vL.y;
  float m = moss * smoothstep(.35, .62, s.n.y * .42 + a.w * .5 + b.x * .22);
  s.color = mix(s.color, mix(vec3(.040, .065, .012), vec3(.13, .16, .035), b.y * .7 + a.x * .3), m);
  s.open = vT.y; s.rough = mix(.62, .9, m);
}`, { dark: { value: dark }, light: { value: light }, moss: { value: moss } })

const barkPaint = (dark: Vector3, light: Vector3, moss: number) => paint(/* glsl */ `
uniform vec3 dark, light; uniform float moss;
${BUMP}
void surface(inout Surface s) {
  vec3 p = vP * vec3(1., .16, 1.); vec4 a = N(p * .8 + vL.w * 5.), b = N(p * 2.7), m = N(vP * .22 + vL.w);
  s.n = bump(bump(s.n, p, .8, .05, 2), p, 2.7, .012, 0);
  s.color = mix(dark, light, smoothstep(.35, .8, a.z * .6 + b.x * .4)) * (.55 + .8 * b.z) * vL.y;
  float g = moss * smoothstep(.42, .60, m.x * .55 + m.w * .35 + b.x * .16 + s.n.y * .25 + s.n.z * .06);
  s.color = mix(s.color, mix(vec3(.035, .060, .010), vec3(.12, .155, .030), b.y * .6 + a.x * .5), g);
  s.open = vT.y; s.rough = .85;
}`, { dark: { value: dark }, light: { value: light }, moss: { value: moss } })

// ---------------------------------------------------------------- world

const world = new Scene()
/** Which passes a thing takes part in: 1 sun close by, 2 sun and sky further away. The picture itself is 0. */
function add(mesh: Mesh, ...casts: number[]): void {
  mesh.frustumCulled = false
  for (const layer of casts) mesh.layers.enable(layer)
  world.add(mesh)
}
const near = [1, 2], wide = [2]

/** Many copies of one thing made of several parts. */
class Crowd {
  readonly parts: [BufferGeometry, ShaderMaterial][]
  readonly places: Matrix4[] = []
  readonly looks: number[] = []
  constructor(...parts: [BufferGeometry, ShaderMaterial][]) {
    this.parts = parts
  }
  /** Turned by `yaw`, then tipped over by `lean` towards the compass direction `to`. */
  put(at: Vector3, size: number | Vector3, yaw = random() * TAU, lean = 0, to = 0, look: Partial<{ hue: number; light: number; dry: number }> = {}): this {
    const turn = new Quaternion().setFromAxisAngle(v3(Math.sin(to), 0, -Math.cos(to)), -lean).multiply(new Quaternion().setFromAxisAngle(UP, yaw))
    this.places.push(new Matrix4().compose(at, turn, typeof size === 'number' ? v3(size, size, size) : size))
    this.looks.push(look.hue ?? random(), look.light ?? between(0.75, 1.2), look.dry ?? 0, random())
    return this
  }
  show(casts: number[]): void {
    if (!this.places.length) return
    const looks = new InstancedBufferAttribute(new Float32Array(this.looks), 4)
    for (const [shape, material] of this.parts) {
      const g = shape.clone(), mesh = new InstancedMesh(g, material, this.places.length)
      g.setAttribute('look', looks)
      this.places.forEach((m, i) => mesh.setMatrixAt(i, m))
      add(mesh, ...casts)
    }
  }
}
const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]

interface Light { sun: Vector3; disc: number; color: Vector3; bounce: Vector3; sky: (dir: Vector3) => Vector3; exposure: number; lens: number; bloom: number }

/** A mountain with a crater. Tint: distance to the nearest lava stream, how open, random. */
function volcano(o: { x: number; d: number; high: number; slope: number; mouth: number; reach: number; rough: number; stream?: (r: number, a: number) => number }): BufferGeometry {
  const rows = 460, columns = 1000
  return new Shape().sheet(rows, columns, false, (i, j) => {
    const r = o.reach * (i / (rows - 1)) ** 1.35 + 0.01, a = mix(-1.9, 1.9, j / (columns - 1)), c = Math.cos(a), s = Math.sin(a), k = r / o.slope
    const gully = crest(s * 2.6 + fbm(k * 3, a * 2) * 0.35, c * 2.6, k * 0.55, 5), fine = fbm((s * r) / o.slope * 9, (c * r) / o.slope * 9, k * 4, 5)
    const rim = 1 + 0.045 * noise(s * 2.2 + 4, c * 2.2) + 0.02 * noise(s * 7, c * 7) - 0.05 * Math.exp(-((a + 0.25) ** 2) * 18)
    const on = smooth(o.mouth, o.mouth * 2.4, r), wall = Math.exp(-Math.max(0, r - o.mouth) / o.slope)
    const y = (r < o.mouth ? o.high * rim * (0.90 + 0.10 * (r / o.mouth) ** 3) : o.high * mix(rim, 1, on) * wall) + o.high * o.rough * on * (gully - 0.62) * (wall * 0.8 + 0.25) + o.high * o.rough * 0.45 * fine * (0.3 + on)
    return v3(o.x + r * s, y, -o.d + r * c)
  }, (i, j) => {
    const r = o.reach * (i / (rows - 1)) ** 1.35, a = mix(-1.9, 1.9, j / (columns - 1)), k = r / o.slope
    return [o.stream ? o.stream(r, a) : 9, smooth(0.45, 0.8, crest(Math.sin(a) * 2.6 + fbm(k * 3, a * 2) * 0.35, Math.cos(a) * 2.6, k * 0.55, 3)) * 0.6 + 0.4, r / o.reach]
  }).geometry()
}

/** A far mountain range: a face that leans back. `top` is its height at x. */
function range(d: number, top: (x: number) => number, lean: number, rough: number, size: number): BufferGeometry {
  const rows = 150, columns = 900
  return new Shape().sheet(rows, columns, false, (i, j) => {
    const x = (j / (columns - 1) - 0.5) * WIDE * 1.15 * d, h = top(x), v = i / (rows - 1), g = crest(x / size, v * 0.9, d, 5) - 0.6
    return v3(x, mix(-d * 0.03, h, v), -d + (1 - v) * h * lean + g * rough * h * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.05)))
  }, (i, j) => [i / (rows - 1), 0.5 + 0.5 * crest(j * 0.03, i * 0.02), 0.5]).geometry()
}

// ---------------------------------------------------------------- mori: a clearing in the jungle

function mori(): Light {
  const az = (-33 * Math.PI) / 180, el = (24 * Math.PI) / 180, sun = v3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el))
  const trail = (d: number) => 0.045 * d + 0.8 * Math.sin(d * 0.13 + 0.6) * smooth(4, 16, d)
  const steps = Array.from({ length: 22 }, (_, i) => ({ d: 7.4 + i * 1.35 + i * i * 0.05, hand: i % 2 ? 1 : -1 }))
  /** How far a spot is outside the open ground: 0 in the clearing, 1 deep in the jungle. */
  const outside = (x: number, d: number) => Math.max(smooth(0.25, 0.42, Math.abs(x) / d + noise(x * 0.11, d * 0.07) * 0.05), smooth(100, 122, d + noise(x * 0.08, 3) * 12))
  const height = (x: number, d: number) => {
    let y = fbm(x * 0.13, d * 0.13, 0, 4) * 0.34 - 0.03
    if (d < 80) y -= 0.05 * Math.exp(-(((x - trail(d)) / 0.75) ** 2)) * (1 - 0.5 * noise(x * 1.7, d * 1.7))
    if (d < 60) for (const s of steps) {
      const u = x - trail(s.d) - s.hand * 0.3, w = d - s.d
      if (Math.abs(u) > 0.5 || Math.abs(w) > 0.6) continue
      let print = 0
      for (const toe of [-0.6, 0, 0.6]) for (let k = 0; k < 4; k++) print = Math.max(print, Math.exp(-(((u - Math.sin(toe) * k * 0.1) ** 2 + (w - Math.cos(toe) * k * 0.1 + 0.1) ** 2) / 0.0035)))
      y -= print * 0.06
    }
    y += outside(x, d) * (0.25 + 0.012 * d) * smooth(0, 60, d + 20)
    const far = smooth(112, 230, d)
    if (far) y += far * ((d - 112) * 0.02 + (d - 112) * (0.035 + 0.30 * smooth(0.12, 0.5, Math.abs(x / d - 0.03))) * (crest(x * 0.0052, d * 0.0052, 0, 4) - 0.38))
    return y
  }
  const meadow = (x: number, d: number) => 0.5 + fbm(x * 0.17 + 7, d * 0.13, 0, 3) * 1.1 + outside(x, d) * 0.3 - 0.34 * Math.exp(-(((x - trail(d)) / 1.3) ** 2))
  const rows = rowsTo(4.6, 70, 1000, Math.round(H * 0.36), 260)
  add(new Mesh(land(Math.round(W * 0.45), rows, height, (x, d) => [Math.exp(-(((x - trail(d)) / 0.9) ** 2)), outside(x, d), meadow(x, d)]), paint(/* glsl */ `
${BUMP}
void surface(inout Surface s) {
  vec4 a = N(vP * .021 + .31), b = N(vP * .083 + .1), c = N(vP * .37), e = N(vP * 1.55); float path = vT.x * (.5 + .7 * c.x);
  float moss = smoothstep(.40, .58, vT.z + (c.w - .5) * .55 + (e.x - .5) * .25);
  vec3 earth = mix(vec3(.085, .045, .022), vec3(.25, .150, .078), smoothstep(.32, .68, b.w * .5 + c.x * .5) * .8 + path * .35) * (.80 + .40 * e.x) * (.62 + .75 * N(vP * 6.3).z);
  vec3 green = mix(vec3(.030, .068, .010), vec3(.125, .175, .030), c.x * .55 + e.y * .45);
  s.color = mix(earth, green, moss * .92);
  s.n = bump(bump(bump(s.n, vP, .37, .024 * smoothstep(70., 12., -vP.z), 0), vP, 1.55, mix(.005, .016, moss), 1), vP, 6.3, .0035 * (1. - moss), 2);
  s.open = 1.; s.rough = mix(.72, .92, moss);
}`)), 2)

  // Mountains.
  const D = 2400, vx = 0.056 * D
  const rockFar = paint(/* glsl */ `
uniform float treeLine;
${BUMP}
void surface(inout Surface s) {
  vec3 p = vP; float far = -p.z; vec4 a = N(p * 3.2 / far), b = N(p * 14. / far), c = N(p * 45. / far);
  s.n = normalize(s.n + (vec3(b.x, c.x, c.z) - .5) * .9);
  float forest = smoothstep(.0, .25, s.n.y * .9 + a.x * .5 - .55 - (p.y - treeLine) / treeLine * .55);
  vec3 stone = mix(vec3(.10, .075, .07), vec3(.30, .23, .19), smoothstep(.3, .7, a.z * .5 + b.x * .5));
  s.color = mix(stone, mix(vec3(.030, .055, .014), vec3(.10, .13, .035), c.x), forest); s.open = vT.y; s.rough = .9;
}`, { treeLine: { value: 150 } }, 'FAR')
  add(new Mesh(volcano({ x: vx, d: D, high: 338, slope: 330, mouth: 38, reach: 1200, rough: 0.16 }), rockFar))
  lamp.crater.value.set(vx / (D - 30), (338 * 0.955 - EYE) / (D - 30))
  const table = (x: number, at: number, half: number) => smooth(half, half * 0.72, Math.abs(x - at) + 18 * noise(x * 0.02, at))
  const cliffs = (x: number) => 26 + 26 * (0.5 + fbm(x * 0.006, 5)) + 104 * table(x, -330, 92) + 96 * table(x, -186, 92) + 60 * table(x, 330, 90) + 6 * noise(x * 0.07, 1) + 3 * noise(x * 0.23, 2)
  add(new Mesh(range(1150, cliffs, 0.12, 0.16, 46), paint(/* glsl */ `
void surface(inout Surface s) {
  vec3 p = vP; vec4 a = N(p * vec3(.012, .0022, .012)), b = N(p * vec3(.05, .008, .05)), c = N(p * .035);
  s.n = normalize(s.n + (vec3(b.x, c.x * .5, b.z) - vec3(.5, .25, .5)) * 1.1);
  vec3 stone = mix(vec3(.16, .11, .085), vec3(.46, .33, .23), a.x * .6 + b.x * .5) * mix(.75, 1.1, N(vec3(.3, p.y * .02, .3)).x);
  float talus = smoothstep(.42, .22, vT.x + (c.w - .5) * .3), top = smoothstep(.965, .99, vT.x), ledge = smoothstep(.60, .74, c.x * .7 + b.y * .3);
  s.color = mix(stone, mix(vec3(.03, .055, .013), vec3(.10, .13, .035), c.x), max(max(talus, top), ledge * .8)); s.open = .75;
  for (int i = 0; i < 3; i++) {
    float x = i == 0 ? -152. : i == 1 ? -214. : -300., w = i == 0 ? 4.5 : 2.4, foot = i == 2 ? .30 : .2;
    float fall = smoothstep(w, w * .3, abs(p.x - x - 2. * sin(p.y * .05)) - (1. - vT.x) * w * 1.3) * smoothstep(foot, foot + .06, vT.x);
    s.color = mix(s.color, vec3(.95) * (.7 + .5 * N(vec3(p.x * .12, p.y * .012, 0.)).x), fall); s.glow += vec3(.32, .34, .36) * fall;
  }
}`, {}, 'FAR')))
  for (const [d, top, size, n] of [[1750, 0.052, 150, 3], [3300, 0.092, 420, 7], [4600, 0.118, 700, 12]])
    add(new Mesh(range(d, x => d * TALL * top * (0.55 + 0.75 * crest(x / size, n, 0, 4)) * (0.65 + 0.55 * smooth(0, 0.42, Math.abs(x / d - 0.05))), 1.1, 0.14, size * 0.4), rockFar))

  // Leaves, bark and stone.
  const fern = leafPaint(v3(0.022, 0.072, 0.010), v3(0.075, 0.180, 0.014), 0.95, true, 0.5), tough = leafPaint(v3(0.014, 0.052, 0.018), v3(0.055, 0.120, 0.026), 0.6, true, 0.38)
  const canopy = leafPaint(v3(0.020, 0.062, 0.010), v3(0.105, 0.175, 0.018), 1.0, false, 0.6), needles = leafPaint(v3(0.010, 0.040, 0.018), v3(0.040, 0.085, 0.024), 0.4, false, 0.6)
  const grass = leafPaint(v3(0.045, 0.095, 0.012), v3(0.150, 0.200, 0.036), 1.1, true, 0.7), big = leafPaint(v3(0.012, 0.060, 0.014), v3(0.045, 0.140, 0.022), 0.9, true, 0.32)
  const bark = barkPaint(v3(0.045, 0.030, 0.020), v3(0.19, 0.135, 0.09), 1), bare = barkPaint(v3(0.05, 0.035, 0.025), v3(0.20, 0.15, 0.11), 0.25), stone = stonePaint(v3(0.055, 0.050, 0.045), v3(0.21, 0.19, 0.165), 1), gravel = stonePaint(v3(0.075, 0.060, 0.050), v3(0.26, 0.215, 0.175), 0.25)
  // Far jungle, tree by tree.
  const small = [0, 1, 2].map(() => leafy({ clumps: 15, leaves: 34, leaf: 1.0, high: 9, reach: 3.6, flat: 0.55 }))
  const middle = [[34, 10, 4.2, 0.5], [30, 9, 3.6, 0.65], [26, 14, 5.4, 0.13], [22, 12.5, 4.2, 0.2], [34, 13, 3.2, 0.6]].map(([clumps, high, reach, flat]) => leafy({ clumps, leaves: 220, leaf: 0.38, high, reach, flat }))
  const bushes = [0, 1, 2].map(() => new Crowd([leafy({ clumps: 16, leaves: 170, leaf: 0.34, high: 3.2, reach: 2.9, flat: 0.85 })[1], canopy]))
  const tallTrees = [conifer(true, 26), conifer(true, 26), conifer(false, 22)], tallFar = [conifer(true, 9), conifer(false, 8)]
  const farLeafy = small.map(([w, l]) => new Crowd([w, bare], [l, canopy])), farTall = tallFar.map(([w, l]) => new Crowd([w, bare], [l, needles]))
  for (let i = 0; i < 6200; i++) {
    const d = mix(150, 960, random() ** 0.62), x = between(-0.5, 0.5) * WIDE * 1.1 * d, y = height(x, d)
    if (random() < 0.05) pick(farTall).put(v3(x, y - 0.5, -d), between(0.8, 1.25))
    else pick(farLeafy).put(v3(x, y - 1.5, -d), between(0.7, 1.35))
  }
  for (const c of [...farLeafy, ...farTall]) c.show([])

  // The edge of the clearing at the far end and the walls left and right.
  const close = [[30, 11, 5.2, 0.3], [32, 10, 4.4, 0.5]].map(([clumps, high, reach, flat]) => leafy({ clumps, leaves: 420, leaf: 0.27, high, reach, flat, close: true })).map(([w, l]) => new Crowd([w, bark], [l, canopy]))
  const wall = middle.map(([w, l]) => new Crowd([w, bark], [l, canopy])), giants = tallTrees.map(([w, l]) => new Crowd([w, bare], [l, needles]))
  for (let i = 0; i < 190; i++) {
    const d = between(112, 170), u = between(-0.52, 0.52), x = u * WIDE * d, low = smooth(0.36, 0.1, Math.abs(u - 0.02))
    pick(wall).put(v3(x, height(x, d) - 0.6, -d), between(0.45, 1.0) * mix(1.2, 0.62, low))
  }
  for (let i = 0; i < 230; i++) {
    const d = between(110, 140), x = between(-0.52, 0.52) * WIDE * d
    pick(bushes).put(v3(x, height(x, d) - 0.5, -d), v3(1, between(0.7, 1.5), 1).multiplyScalar(between(0.3, 0.8)))
  }
  for (let i = 0; i < 34; i++) {
    const d = between(108, 160), u = between(-0.5, 0.5)
    giants[2].put(v3(u * WIDE * d, height(u * WIDE * d, d) - 0.3, -d), between(0.3, 0.62) * (Math.abs(u) < 0.12 ? 0.7 : 1))
  }
  for (let i = 0; i < 190; i++) {
    const d = between(26, 110), hand = i % 2 ? 1 : -1, x = hand * d * between(0.36, 0.58)
    pick(bushes).put(v3(x, height(x, d) - 0.3, -d), v3(1, between(0.8, 1.3), 1).multiplyScalar(between(0.4, 1.0)))
  }
  // Very tall trees back left: the sun comes through between them in shafts.
  for (const [x, d, s] of [[-35, 98, 1.9], [-43, 88, 2.0], [-31, 114, 1.75], [-49, 104, 2.1], [-41, 122, 2.0], [-55, 126, 2.1], [-28, 82, 1.7], [-60, 100, 2.1], [44, 96, 1.7], [38, 84, 1.6]]) wall[2 + Math.round(random())].put(v3(x, height(x, d) - 0.4, -d), s)
  for (const [u, d, s, k] of [[-0.40, 112, 1.35, 0], [-0.325, 128, 1.12, 1], [-0.255, 140, 1.0, 0], [-0.155, 150, 0.72, 2], [0.265, 138, 0.95, 1], [0.335, 120, 1.25, 0], [0.42, 108, 1.4, 1], [-0.47, 92, 1.4, 2], [0.475, 88, 1.35, 0], [0.225, 165, 0.8, 2]])
    giants[k].put(v3(u * WIDE * d, height(u * WIDE * d, d) - 0.3, -d), s)
  for (let i = 0; i < 120; i++) {
    const d = between(24, 112), hand = i % 2 ? 1 : -1, x = hand * d * between(0.345, 0.62)
    if (d < 45 && Math.abs(x) / d < 0.40) continue
    pick(d < 62 ? close : wall).put(v3(x, height(x, d) - 0.3, -d), between(0.6, 1.25))
  }
  // Trees out of the picture that let the sun through in patches.
  for (const [x, d, s] of [[-13.5, 27, 1.05], [-18, 36, 1.2], [-15.5, 44, 1.3], [-24, 40, 1.3], [-22, 56, 1.4], [-30, 66, 1.5], [-9.8, 31, 1.45], [-34, 88, 1.6], [-26, 50, 1.9], [-17, 30, 1.7], [-12, 20, 1.3], [-20, 64, 1.7], [-26, 78, 1.7]]) pick(close).put(v3(x, 0, -d), s)
  for (const c of [...wall, ...giants, ...bushes, ...close]) c.show(wide)

  // Tree ferns and cycads.
  const arch = [frond({ rise: 0.75, bend: 1.55, pairs: 30, wide: 0.30, slim: 0.03, split: 9 }), frond({ rise: 0.45, bend: 1.35, pairs: 30, wide: 0.28, slim: 0.03, split: 9 }), frond({ rise: 1.05, bend: 1.8, pairs: 28, wide: 0.27, slim: 0.03, split: 9 })]
  const dead = frond({ rise: -0.7, bend: 0.75, pairs: 22, wide: 0.16, slim: 0.025, droop: 0.9 }), stiff = frond({ rise: 0.95, bend: 1.0, pairs: 44, wide: 0.17, slim: 0.017, lift: 0.45, droop: 0.05, stem: 0.16 })
  const soft = arch.map(g => new Crowd([g, fern])), brown = new Crowd([dead, fern]), sharp = new Crowd([stiff, tough]), stems = new Crowd()
  const stem = new Shape().sheet(70, 18, true, (i, j) => {
    const a = (j / 18) * TAU, s = i / 69, r = 0.5 + 0.5 * Math.exp(-s * 9) + 0.14 * noise(j * 1.7, i * 0.9) + 0.10 * noise(j * 1.1, i * 0.31, 4)
    return v3(Math.cos(a) * r, s, Math.sin(a) * r)
  }, i => [i / 69, mix(1, 0.4, (i / 69) ** 4), 0.5]).geometry()
  stems.parts.push([stem, bark])
  const treeFern = (x: number, d: number, tall: number, reach: number) => {
    const y = height(x, d) - 0.1, to = random() * TAU, lean = between(0, 0.12), top = v3(x + Math.cos(to) * Math.sin(lean) * tall, y + tall * Math.cos(lean), -d + Math.sin(to) * Math.sin(lean) * tall), hue = random()
    stems.put(v3(x, y, -d), v3(0.26, tall, 0.26), random() * TAU, lean, to)
    const n = 22
    for (let i = 0; i < n; i++) soft[i % 3].put(top, reach * between(0.85, 1.1), i * 2.4 + between(-0.2, 0.2), between(-0.1, 0.1), random() * TAU, { hue: clamp(hue * 0.6 + random() * 0.4), light: between(0.8, 1.15) })
    for (let i = 0; i < 7; i++) brown.put(top.clone().add(v3(0, -0.12, 0)), reach * between(0.4, 0.62), random() * TAU, 0, 0, { dry: 0.85, light: 0.7 })
  }
  const cycad = (x: number, d: number, tall: number, reach: number) => {
    const y = height(x, d) - 0.1, top = v3(x, y + tall, -d), hue = random()
    stems.put(v3(x, y, -d), v3(0.36, tall, 0.36))
    for (let i = 0; i < 30; i++) sharp.put(top, reach * between(0.8, 1.1), i * 2.4, between(-0.3, 0.12), i * 2.4, { hue: hue * 0.5 + random() * 0.3 })
  }
  for (const [x, d, t, r] of [[-7.7, 20.5, 3.3, 2.5], [-11.6, 31, 4.6, 2.9], [-9.6, 33, 2.4, 2.3], [-17.5, 48, 5.4, 3.0], [-15.2, 53, 3.0, 2.6], [6.9, 17.8, 2.5, 2.2], [9.0, 25, 4.2, 2.7], [12.6, 34, 5.0, 2.9], [11.2, 38, 2.6, 2.4], [18.0, 50, 5.2, 3.1], [15.7, 55, 3.2, 2.6]]) treeFern(x, d, t, r)
  for (let i = 0; i < 46; i++) {
    const d = between(40, 116), hand = i % 2 ? 1 : -1, x = hand * d * between(0.30, 0.46)
    if (random() < 0.7) treeFern(x, d, between(1.6, 5), between(2, 2.9))
    else cycad(x, d, between(0.5, 1.6), between(1.4, 2))
  }
  for (let i = 0; i < 74; i++) {
    const d = between(103, 117), x = between(-0.36, 0.36) * d
    if (random() < 0.6) treeFern(x, d, between(1.2, 3.2), between(1.9, 2.6))
    else cycad(x, d, between(0.5, 1.4), between(1.5, 2.2))
  }
  for (const [x, d, t, r] of [[5.0, 13.4, 0.75, 1.5], [-5.6, 15.4, 0.6, 1.45], [8.0, 23, 0.9, 1.7], [-9.4, 26, 1.0, 1.7], [-12.4, 40, 1.4, 1.9], [13.4, 42, 1.2, 1.9]]) cycad(x, d, t, r)

  // Ferns, grass, broad leaves, stones.
  const lowFerns = [frond({ rise: 1.05, bend: 1.5, pairs: 32, wide: 0.24, slim: 0.03, split: 14 }), frond({ rise: 0.8, bend: 1.25, pairs: 32, wide: 0.22, slim: 0.03, split: 14 })].map(g => new Crowd([g, fern]))
  const plainFerns = [frond({ rise: 1.0, bend: 1.5, pairs: 20, wide: 0.24, slim: 0.05 }), frond({ rise: 0.75, bend: 1.2, pairs: 20, wide: 0.22, slim: 0.05 })].map(g => new Crowd([g, fern]))
  const fernAt = (x: number, d: number, size: number) => {
    const y = height(x, d), hue = random(), n = Math.round(between(9, 14))
    for (let i = 0; i < n; i++) pick(d < 34 ? lowFerns : plainFerns).put(v3(x, y, -d), size * between(0.75, 1.1), i * 2.4 + between(-0.3, 0.3), between(-0.15, 0.2), i * 2.4, { hue: clamp(hue * 0.7 + random() * 0.3), dry: random() < 0.05 ? 0.7 : 0 })
  }
  for (let i = 0; i < 560; i++) {
    const d = mix(6, 104, random() ** 1.5), hand = i % 2 ? 1 : -1, u = between(0.27, 0.56), x = hand * d * u
    if (outside(x, d) > between(0.05, 0.55)) fernAt(x, d, between(0.5, 1.05) * mix(0.75, 1.25, smooth(0.3, 0.45, u)))
  }
  for (let i = 0; i < 160; i++) {
    const d = between(100, 116), x = between(-0.32, 0.32) * d
    fernAt(x, d, between(0.7, 1.5))
  }
  const rib = (s: number, q: number) => Math.abs(Math.sin(Math.PI * (s * 6.5 - Math.abs(q) * 1.7)))
  const ear = new Shape().sheet(66, 45, false, (i, j) => {
    const s = i / 65, q = j / 22 - 1, half = 0.40 * Math.sin(Math.PI * mix(0.12, 1, s) ** 0.60) ** 0.9 + 0.005, back = s < 0.25 ? (0.25 - s) * Math.abs(q) ** 1.5 * -1.3 : 0
    return v3(s + back, 0.16 * Math.abs(q) ** 0.7 * half * 2 + 0.030 * rib(s, q) * (1 - q * q) + 0.035 * Math.sin(s * 19 + q * 2) * q * q - 0.46 * s ** 2.2, q * half * (1 + 0.03 * rib(s, q)))
  }, (i, j) => [mix(0.6, 1, i / 65), 1, 0.5 + 0.45 * Math.max(smooth(0.35, 0.05, rib(i / 65, j / 22 - 1)), Math.abs(j - 22) < 1 ? 1 : 0)]).tube([0, 1, 2, 3, 4].map(k => v3(-0.75 + k * 0.19, -0.85 + Math.sin(k / 2.6) * 0.86, 0)), () => 0.018, 5, () => [0.3, 0.6, 0.5]).geometry()
  const ears = new Crowd([ear, big])
  for (const [x, d, s] of [[-3.55, 8.6, 0.8], [-4.4, 10.3, 1.0], [-5.1, 11.6, 0.9], [3.75, 9.2, 0.75], [4.75, 11.2, 0.95], [-7.0, 17, 1.1], [7.0, 16, 1.1], [-8.6, 23, 1.2], [9.7, 24, 1.2]])
    for (let i = 0; i < 9; i++) ears.put(v3(x, height(x, d) + s * 0.75, -d), s * between(0.65, 1.1), i * 2.4 + between(-0.3, 0.3), between(-0.35, 0.25), i * 2.4)
  const tuft = new Shape()
  for (let i = 0; i < 15; i++) {
    const a = random() * TAU, tilt = between(0.12, 0.7), out = v3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt))
    tuft.blade(v3(Math.cos(a) * 0.07 * random(), 0, Math.sin(a) * 0.07 * random()), out, v3(-out.y * Math.cos(a), Math.sin(tilt), -out.y * Math.sin(a)).normalize(), between(0.55, 1.1), 0.045, between(0.1, 0.45), [0, 1, random()], 3, 0.1)
  }
  const lawn = new Crowd([tuft.geometry(), grass])
  for (let i = 0; i < 110000; i++) {
    const d = 1 / mix(1 / 5.6, 1 / 116, random() ** 0.62), x = between(-0.5, 0.5) * WIDE * 1.05 * d, out = outside(x, d), patch = smooth(0.46, 0.66, meadow(x, d))
    if (random() < Math.max(out * 0.8, patch * 0.7)) lawn.put(v3(x, height(x, d) - 0.01, -d), mix(between(0.04, 0.13), between(0.25, 0.6), out ** 0.7), random() * TAU, 0, 0, { hue: random() * 0.8 + 0.2 * (1 - out), dry: random() < 0.05 ? 0.5 : 0 })
  }
  const stones = Array.from({ length: 6 }, () => new Crowd([rock(12, 0.12, 26), stone])), pebbles = Array.from({ length: 4 }, () => new Crowd([rock(10, 0.05, 10), gravel]))
  for (const [x, d, s] of [[-5.9, 13.8, 0.8], [-5.1, 14.6, 0.42], [6.4, 15.6, 1.15], [5.5, 16.2, 0.5], [-9.6, 28, 1.3], [-8.4, 29.5, 0.6], [11.4, 31, 1.5], [3.3, 7.6, 0.28], [-3.1, 7.9, 0.22], [-13, 44, 1.6], [15, 47, 1.7], [-22, 82, 2.4], [24, 86, 2.2]])
    pick(stones).put(v3(x, height(x, d) + s * 0.15, -d), v3(s * between(0.9, 1.3), s * between(0.65, 0.9), s), random() * TAU, between(-0.2, 0.2))
  for (let i = 0; i < 24000; i++) {
    const d = 1 / mix(1 / 5.4, 1 / 60, random() ** 0.7), x = between(-0.47, 0.47) * WIDE * d
    if (meadow(x, d) < 0.56 && fbm(x * 0.45, d * 0.3 + 40, 0, 3) > between(-0.05, 0.5)) pick(pebbles).put(v3(x, height(x, d) - 0.003, -d), v3(1, between(0.4, 0.7), between(0.7, 1)).multiplyScalar(0.006 + 0.011 * random() + 0.06 * random() ** 18))
  }
  const fallen = new Crowd([new Shape().blade(v3(-0.5, 0.05, 0), v3(1, 0, 0), UP, 1, 0.42, 0.12, [0, 1, 0.5], 4, 0.3).geometry(), fern])
  for (let i = 0; i < 900; i++) {
    const d = 1 / mix(1 / 5.6, 1 / 50, random() ** 0.8), x = between(-0.45, 0.45) * WIDE * d
    fallen.put(v3(x, height(x, d) + 0.008, -d), between(0.05, 0.13), random() * TAU, between(-0.25, 0.25), random() * TAU, { dry: between(0.5, 1), light: between(0.4, 0.95) })
  }

  // Big trunks, lianas and boughs that frame the picture.
  const giant = (x: number, d: number, r: number, leanX: number, fins: number, o: number) => {
    const y = height(x, d) - 0.3, heads = Array.from({ length: fins }, (_, i) => (i / fins) * TAU + between(-0.35, 0.35))
    const at = (h: number, a: number) => {
      let q = r * (1 - 0.022 * h) * (1 + 0.10 * noise(Math.cos(a) * 1.4 + o, h * 0.22, Math.sin(a) * 1.4))
      for (const f of heads) q += Math.max(0, Math.cos(a - f + 0.25 * noise(h * 0.8, f))) ** 14 * r * 1.7 * Math.exp(-h / (r * 1.7))
      q += r * (0.055 * (crest(Math.cos(a) * 3.2 + o, h * 0.35, Math.sin(a) * 3.2, 4) - 0.6))
      return v3(x + leanX * h * (0.6 + 0.04 * h) + Math.cos(a) * q, y + h, -d + Math.sin(a) * q)
    }
    add(new Mesh(new Shape().sheet(260, 180, true, (i, j) => at(17 * (i / 259) ** 1.7, (j / 180) * TAU), i => [i / 259, mix(0.5, 1, smooth(0, 0.3, i / 259)), 0.5]).geometry(), bark), ...near)
    for (let i = 0; i < 11; i++) {
      const h = between(1.2, 8.5), a = between(0.3, Math.PI - 0.3), p = at(h, a), n = Math.round(between(5, 9)), s = between(0.35, 0.8)
      for (let k = 0; k < n; k++) lowFerns[1].put(p, s * between(0.7, 1.1), -a + between(-1.1, 1.1), between(-0.1, 0.2), a, {})
    }
    return at
  }
  const left = giant(-6.35, 14.6, 0.72, 0.012, 6, 3), left2 = giant(-10.9, 25.5, 0.8, 0.035, 7, 8), right = giant(6.15, 13.8, 0.8, -0.01, 6, 14), right2 = giant(9.9, 23.5, 0.72, -0.03, 6, 21)
  giant(-17.6, 42, 1.0, 0.02, 7, 33)
  giant(18.4, 41, 1.05, -0.02, 7, 41)
  const vineLeaf = new Shape(), clump = new Shape()
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4, out = v3(Math.cos(a), -0.55, Math.sin(a)).normalize()
    vineLeaf.blade(v3(Math.sin(i * 0.5) * 0.02, -i / 46, 0), out, v3(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5).normalize(), between(0.05, 0.10) * (1.15 - i / 70), 0.05, 0.4, [0, 1, random()], 2)
  }
  for (let i = 0; i < 480; i++) {
    const n = ball(), along = ball().add(v3(0, -0.7, 0)).addScaledVector(n, 0.8), normal = ball().multiplyScalar(0.5).add(v3(0, 1, 0)).normalize()
    along.addScaledVector(normal, -along.dot(normal)).normalize()
    clump.blade(n.clone().multiplyScalar(between(0.35, 0.95)).multiply(v3(1, 0.6, 1)), along, normal, between(0.15, 0.28), 0.085, 0.35, [0, mix(0.5, 1, smooth(-0.8, 0.5, n.y)), random()], 3)
  }
  const strings = new Crowd([vineLeaf.geometry(), big]), clumps = new Crowd([clump.geometry(), big])
  const vine = (a: Vector3, b: Vector3, sag: number, r: number) => {
    const line = Array.from({ length: 40 }, (_, i) => a.clone().lerp(b, i / 39).add(v3(noise(i * 0.21, a.x) * 0.12, -sag * Math.sin((i / 39) * Math.PI) + noise(i * 0.3, b.x) * 0.08, noise(i * 0.17, a.y) * 0.12)))
    add(new Mesh(new Shape().tube(line, () => r, 7, () => [0.5, 0.9, 0.5]).geometry(), bark), ...near)
    for (let i = 3; i < 38; i += 2) if (random() < 0.45) strings.put(line[i], v3(1, between(0.25, 0.9), 1), random() * TAU, 0, 0, { light: 0.85 })
  }
  vine(left(7.2, 0.6), left2(9.6, 1.2), 2.0, 0.035)
  vine(left(5.6, 0.9), left2(6.6, 1.0), 1.7, 0.028)
  vine(left2(8.6, 0.4), v3(-6.6, 9.8, -31), 1.6, 0.04)
  vine(right(6.4, 2.3), right2(8.2, 2.0), 1.9, 0.036)
  vine(right2(9.4, 2.6), v3(5.4, 9.6, -26), 1.5, 0.034)
  const bough = (from: Vector3, to: Vector3, sag: number, r: number, leaves: number) => {
    const line = Array.from({ length: 26 }, (_, i) => from.clone().lerp(to, i / 25).add(v3(0, sag * Math.sin((i / 25) * Math.PI) + noise(i * 0.35, from.x) * 0.12, noise(i * 0.3, to.x) * 0.2)))
    add(new Mesh(new Shape().tube(line, s => r * (1 - s * 0.8), 10, () => [0.5, 0.8, 0.5]).geometry(), bark), ...near)
    for (let i = 0; i < leaves; i++) {
      const s = mix(0.25, 1, random() ** 0.7), p = line[Math.floor(s * 25)].clone().add(ball().multiply(v3(0.55, 0.35, 0.55)))
      clumps.put(p, between(0.32, 0.6), random() * TAU, between(-0.3, 0.3), random() * TAU, { light: between(0.75, 1.1) })
      if (random() < 0.5) strings.put(p, v3(1.1, between(0.5, 1.9), 1.1), random() * TAU)
    }
  }
  bough(left(5.9, 0.3), v3(-2.9, 6.1, -13.2), 0.5, 0.17, 26)
  bough(left(7.0, 0.5), v3(-1.6, 6.9, -15.5), 0.4, 0.2, 24)
  bough(right(5.7, 2.6), v3(3.1, 5.6, -12.4), 0.4, 0.16, 24)
  bough(right(7.0, 2.8), v3(2.2, 7.2, -16.5), 0.3, 0.2, 24)
  bough(left2(9.4, 0.2), v3(-5.2, 9.6, -25), 0.5, 0.2, 20)
  bough(right2(9.2, 3.0), v3(5.6, 9.2, -23), 0.4, 0.2, 20)
  for (const c of [...soft, brown, sharp, stems, ...lowFerns, ...plainFerns, ears, lawn, ...stones, strings, clumps]) c.show(near)
  for (const c of [...pebbles, fallen]) c.show([1])

  return {
    sun, disc: 0.026, color: v3(5.6, 3.35, 1.35), bounce: v3(0.30, 0.24, 0.10), exposure: 1.0, lens: 0.0085, bloom: 0.10,
    sky: d => v3(0.48, 0.70, 1.05).multiplyScalar(0.62 + 0.25 * d.y).addScaledVector(v3(0.62, 0.66, 0.62), Math.max(0, d.z)).add(v3(1.5, 0.90, 0.38).multiplyScalar(0.9 * Math.max(0, d.dot(sun)) ** 3)),
  }
}

const SKY = {
  mori: /* glsl */ `
const float DEEP = .5; const int STEPS = 44;
const vec3 SUNWARD = vec3(-.62, .60, .15), SUNLIGHT = vec3(2.5, 1.75, 1.0), SHADE = vec3(.30, .38, .54);
float dens(vec3 p) {
  vec2 q = p.xy / p.z; float s = 0.;
  // Towers of cloud behind the mountains, higher to the right.
  vec4 n = N(p * 1.9 + vec3(.2, .1, 0.)), m = N(p * 5.7);
  float top = .055 + .080 * smoothstep(-.02, .26, q.x) + .050 * smoothstep(-.04, -.30, q.x) + .26 * (N(vec3(q.x * .85 + .37, .2, p.z * .7)).w - .5);
  s = smoothstep(.0, .020, top - q.y + (n.y - .52) * .13 + (m.y - .5) * .060 + (N(p * 15.).y - .5) * .022) * smoothstep(-.02, .02, q.y) * 1.3;
  // The thin plume of the volcano, carried off by the wind.
  vec2 c = q - crater; float up = max(0., c.y), bend = c.x - .55 * pow(up, .75) * up * 4. - .05 * up + .012 * (N(vec3(c.y * 5., .5, .1)).x - .5) * smoothstep(.0, .03, up), wide = .0035 + up * .22;
  float puff = exp(-bend * bend / (wide * wide)) * smoothstep(-.004, .004, c.y) * exp(-up * 11.) * exp(-pow((p.z - 1.12) / (.02 + wide), 2.));
  s += 1.1 * max(0., puff * (.1 + 1.9 * (N(p * 6. + .3).y * .55 + N(p * 15.).y * .45)) - .42);
  return s;
}
vec3 toLight(vec3 p) { return SUNWARD; }
vec3 own(vec3 p) { return vec3(0.); }
vec3 behind(vec3 dir) {
  vec2 q = dir.xy / -dir.z;
  // High, thin ice clouds.
  float wisp = smoothstep(.50, .78, N(vec3(q.x * .9 + q.y * .5, q.y * 3.2, .4)).x * .65 + N(vec3(q.x * 2.4 - q.y, q.y * 8., .7)).x * .35) * smoothstep(.05, .2, q.y);
  return air(dir) + (warmAir(dir) * .6 + vec3(.20, .19, .18)) * wisp * .55;
}
float veil(vec2 q) { return mix(.62, .12, smoothstep(0., .2, q.y)); }`,
  kazan: /* glsl */ `
const float DEEP = .7; const int STEPS = 60;
const vec3 SUNWARD = vec3(-.75, -.25, .15), SUNLIGHT = vec3(.13, .034, .030), SHADE = vec3(.030, .024, .044);
float dens(vec3 p) {
  vec2 q = p.xy / p.z, c = q - crater; float up = max(0., c.y), s = 0.;
  float a = N(p * 1.6 + .2).y, b = N(p * 4.3).y, e = N(p * 11.).y, lumps = a * .44 + b * .34 + e * .22;
  // The column over the crater, wider and leaning as it climbs.
  float wide = .012 + .34 * up + 1.1 * up * up, bend = c.x - .22 * up - 1.6 * up * up;
  float r = length(vec2(bend, (p.z - 1.2) * .8)) / wide;
  s = smoothstep(.0, .05, 1.0 - r + (lumps - .78) * 4.2) * smoothstep(-.003, .003, c.y) * 2.6;
  // The roof of ash it feeds.
  float roof = q.y - .198 - .05 * smoothstep(.05, .42, abs(q.x - crater.x - .10)) - .12 * (N(vec3(q.x * .8, .3, p.z * .6)).w - .5);
  s = max(s, smoothstep(.0, .025, roof * .8 + (lumps - .78) * .62) * 1.4);
  // Torn bands low over the horizon.
  float band = N(vec3(q.x * 1.3, q.y * 7., p.z)).x * .6 + N(vec3(q.x * 4., q.y * 16., p.z)).x * .4;
  return max(s, smoothstep(.55, .72, band) * .35 * smoothstep(.02, .05, q.y) * smoothstep(.17, .10, q.y));
}
// The smoke is lit by the fire below it, further away by the last light in the west.
vec3 toLight(vec3 p) { vec3 l = vec3(crater * 1.2 - p.xy, 1.16 - p.z); return mix(normalize(l), normalize(SUNWARD), smoothstep(.10, .34, length(l))); }
vec3 own(vec3 p) {
  vec2 q = p.xy / p.z - crater; float r = length(vec2(q.x * .9, q.y));
  return vec3(3.0, .80, .12) * (.30 * exp(-r * 11.) + exp(-r * 32.) * 1.7) + vec3(1., .16, .05) * .03 * exp(-r * 3.5);
}
vec3 behind(vec3 dir) { return air(dir); }
float veil(vec2 q) { return mix(.65, .06, smoothstep(0., .14, q.y)); }`,
}[id]

// ---------------------------------------------------------------- kazan: the plain below the volcano

/** A tower of stone cut by steep planes, one unit high. */
function spire(cuts: number): BufferGeometry {
  // Every plane leans in and meets the middle at its own height, so the top is a crooked point.
  const o = random() * 90, planes = Array.from({ length: cuts }, (_, i) => ({ a: (i / cuts) * TAU + between(-0.4, 0.4), d: between(0.11, 0.26), top: between(1, 1.9) }))
  planes[0].top = 1
  return new Shape().sheet(190, 84, true, (i, j) => {
    const y = i / 189, a = (j / 84) * TAU, step = y + 0.05 * noise(o + y * 9, Math.cos(a), Math.sin(a))
    let r = 0.45
    for (const p of planes) r = Math.min(r, (p.d * (1 - step / p.top)) / Math.max(0.1, Math.cos(a - p.a)))
    const worn = 0.030 * noise(o, y * 13 + Math.cos(a + o) * 1.2) + 0.075 * (crest(Math.cos(a) * 1.9 + o, y * 2.6, Math.sin(a) * 1.9, 5) - 0.62)
    r = Math.max(0, r) + worn * smooth(0, 0.09, r)
    return v3(Math.cos(a) * r + 0.10 * y * y * Math.cos(o), y, Math.sin(a) * r)
  }, i => [i / 189, mix(0.4, 1, smooth(0, 0.35, i / 189)), 0.5]).geometry()
}

function kazan(): Light {
  const az = (-58 * Math.PI) / 180, el = (13 * Math.PI) / 180, sun = v3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el))
  const D = 900, vx = 0.045 * D, high = 136, mouth = 13
  lamp.crater.value.set(vx / (D - 6), (high * 0.95 - EYE) / (D - 6))
  const flows = [{ a: -0.28, w: 1.9, m: 0.20, o: 1 }, { a: 0.36, w: 1.25, m: 0.24, o: 5 }, { a: -0.95, w: 1.1, m: 0.2, o: 9 }, { a: 0.95, w: 0.8, m: 0.2, o: 13 }, { a: 0.05, w: 0.8, m: 0.3, o: 17 }]
  const stream = (r: number, a: number) => {
    let best = 9
    for (const f of flows) {
      const c = f.a + f.m * noise(r * 0.018, f.o) + 0.10 * noise(r * 0.07, f.o + 3), w = f.w * (1 + r * 0.006)
      best = Math.min(best, (Math.abs(a - c) * Math.max(r, 6)) / w)
      // Every stream splits half way down.
      const split = c + f.m * 1.1 * smooth(60, 190, r) * (f.o % 4 === 1 ? 1 : -1)
      best = Math.min(best, (Math.abs(a - split) * Math.max(r, 6)) / (w * 0.6))
    }
    return Math.min(9, r < mouth ? Math.min(best, 1) : best)
  }
  const spot = { value: v3(vx, high * 1.05, -D) }, river = [[40, 560], [-30, 330], [-49, 215], [-41, 150], [-28, 104], [-20, 74], [-15, 54], [-12.4, 40], [-10.6, 31], [-10.4, 24]], brook = [[70, 600], [96, 380], [66, 210], [52, 130], [38, 86], [31, 62]]
  const toLine = (line: number[][], x: number, d: number) => {
    let best = 1e9
    for (let i = 0; i + 1 < line.length; i++) {
      const [ax, ad] = line[i], [bx, bd] = line[i + 1], t = clamp(((x - ax) * (bx - ax) + (d - ad) * (bd - ad)) / ((bx - ax) ** 2 + (bd - ad) ** 2))
      best = Math.min(best, Math.hypot(x - mix(ax, bx, t), d - mix(ad, bd, t)))
    }
    return best
  }
  const flow = (x: number, d: number) => Math.min(toLine(river, x + 0.03 * d * noise(d * 0.06, 2), d) / (0.6 + d * 0.021), toLine(brook, x + 3 * noise(d * 0.05, 8), d) / (1 + d * 0.014))
  const aside = (x: number, d: number) => smooth(0.26, 0.42, Math.abs(x) / d + 0.05 * noise(x * 0.13, d * 0.1))
  const height = (x: number, d: number) => {
    const out = aside(x, d), f = d > 20 ? flow(x, d) : 9
    let y = fbm(x * 0.12, d * 0.12, 0, 5) * 0.3 + out * (0.35 + 0.012 * d) * (0.6 + noise(x * 0.09, d * 0.09)) + out * 0.35 * (crest(x * 0.4, d * 0.4, 0, 4) - 0.55)
    y += smooth(120, 420, d) * d * 0.035 * (crest(x * 0.012, d * 0.012, 0, 5) - 0.35) * (0.35 + 2.2 * Math.min(0.5, Math.abs(x / d - 0.045)))
    return mix(y, -0.35, smooth(2.2, 0.9, f))
  }
  const HOT = /* glsl */ `
uniform vec3 spot;
/** Colour of glowing stone: 0 is nearly cold, 1 is white hot. */
vec3 hot(float t) { return mix(mix(vec3(.55, .035, .004), vec3(3.4, .55, .045), smoothstep(.0, .55, t)), vec3(9., 3.6, .60), smoothstep(.5, 1., t)); }
vec3 fromCrater(vec3 p, vec3 n) { vec3 l = spot - p; float d = length(l); return vec3(1.25, .34, .07) * max(0., dot(n, l / d) * .85 + .15) * min(3., 700. / d); }
`
  const rows = rowsTo(4.6, 60, 880, Math.round(H * 0.36), 260)
  add(new Mesh(land(Math.round(W * 0.45), rows, height, (x, d) => [aside(x, d), d > 20 ? flow(x, d) : 9, 0.5]), paint(/* glsl */ `
${BUMP}${HOT}
vec2 dot2(vec2 p) { return vec2(chance(p), chance(p + 71.7)); }
/** Distance to the nearest crack between plates of stone, and a number for the plate. */
vec2 plates(vec2 x) {
  vec2 c = floor(x), f = fract(x), mg = vec2(0.), mr = vec2(0.); float best = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), r = g + .1 + .8 * dot2(c + g) - f; float d = dot(r, r); if (d < best) { best = d; mr = r; mg = g; } }
  best = 8.;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(i, j), r = g + .1 + .8 * dot2(c + g) - f; if (dot(mr - r, mr - r) > 1e-5) best = min(best, dot(.5 * (mr + r), normalize(r - mr))); }
  return vec2(best, chance(c + mg + 5.));
}
void surface(inout Surface s) {
  vec4 a = N(vP * .027 + .2), b = N(vP * .11), c = N(vP * .43), e = N(vP * 1.7);
  vec2 warp = (vec2(b.x, b.w) - .5) * 2.2 + (vec2(c.x, c.w) - .5) * .5 + (vec2(e.x, e.w) - .5) * .16, p = vP.xz + warp;
  vec2 large = plates(p * .42), little = plates(p * 1.35 + 9.);
  float side = vT.x, wear = smoothstep(.40, .62, a.x * .5 + b.w * .5);
  float gap = .010 + .016 * c.x + .055 * c.x * side, deep = smoothstep(gap + .012, gap * .5, large.x), fine = smoothstep(.030, .006, little.x) * mix(.25, .8, wear);
  vec3 ash = mix(vec3(.100, .094, .084), vec3(.225, .208, .180), smoothstep(.3, .7, b.x * .5 + c.x * .5));
  vec3 crust = mix(vec3(.024, .022, .025), vec3(.075, .066, .064), c.x * .6 + e.x * .4);
  vec4 grit = N(vP * 6.3);
  s.color = mix(ash, crust, smoothstep(.15, .85, side + (c.w - .5) * .7)) * (.86 + .28 * e.x) * (.70 + .6 * grit.z) * (.84 + .32 * large.y) * (.93 + .14 * little.y);
  s.color *= 1. - .70 * deep - .50 * fine;
  s.n = bump(bump(bump(s.n, vP, .43, .014, 2), vP, 3.3, .006, 2), vP, 11., .0022, 2);
  s.n = normalize(s.n + vec3(large.y - .5, 0., fract(large.y * 7.) - .5) * .22 * (.3 + side));
  s.rough = mix(.85, .5, side * c.x); s.open = 1.;
  // The cracks glow towards the sides, the rock next to them is lit by them.
  float heat = smoothstep(.12, .8, side + (a.w - .5) * .9) * smoothstep(.36, .60, b.w * .55 + a.x * .5);
  s.glow = hot(clamp(1.1 - large.x / gap, 0., 1.) * (.25 + .6 * c.x)) * deep * heat * .8 * smoothstep(.30, .55, grit.z * .5 + e.x * .5);
  s.glow += s.color * vec3(4.2, .75, .10) * exp(-large.x * 9.) * heat * .55;
  // Streams of lava with a dark skin.
  float f = vT.y + (c.x - .5) * .5 + (e.x - .5) * .15;
  float raft = plates((vP.xz + warp * .8) * vec2(.55, .22)).x, skin = smoothstep(.05, .22, raft) * smoothstep(.25, .75, f + c.w - .1);
  s.glow = mix(s.glow, hot(mix(.72, .02, skin) * smoothstep(1.2, .8, f)) * mix(.8, .18, skin), smoothstep(1.2, 1.0, f));
  s.color = mix(s.color, vec3(.02), smoothstep(1.35, 1.0, f));
  s.glow += s.color * vec3(5., .95, .13) * exp(-max(0., f - 1.) * 1.1) * .8 * smoothstep(8.9, 6., vT.y);
  s.glow += s.color * fromCrater(vP, s.n) * .28;
}`, { spot })), 2)

  add(new Mesh(volcano({ x: vx, d: D, high, slope: 135, mouth, reach: 460, rough: 0.20, stream }), paint(/* glsl */ `
${BUMP}${HOT}
void surface(inout Surface s) {
  vec4 a = N(vP * .011), b = N(vP * .045), c = N(vP * .16);
  s.n = normalize(s.n + (vec3(b.x, c.x, b.w) - .5) * .8 + (vec3(c.z, c.w, c.x) - .5) * .5);
  s.color = mix(vec3(.030, .024, .030), vec3(.115, .085, .090), smoothstep(.3, .7, a.z * .5 + b.x * .5)) * (.6 + .8 * c.x);
  s.open = vT.y; s.rough = .8;
  float f = vT.x + (b.x - .5) * 1.1 + (c.x - .5) * .7, down = vT.z * 460.;
  float skin = smoothstep(.45, .65, N(vec3(vP.x * .05, vP.y * .02, vP.z * .02)).x * .7 + c.x * .3) * smoothstep(20., 130., down);
  s.glow = hot(mix(1., .30, skin) * smoothstep(1.2, .3, f) * mix(1., .45, smoothstep(30., 200., down))) * smoothstep(1.25, .95, f) * smoothstep(330., 170., down);
  s.glow *= mix(1., .25, smoothstep(120., 300., down));
  s.glow += (s.color + .012) * vec3(6., 1.0, .13) * exp(-max(0., f - .8) * .9) * mix(.8, .1, smoothstep(60., 240., down)) * smoothstep(8.9, 5., vT.x);
  s.glow += s.color * fromCrater(vP, s.n) * .8 * exp(-down / 40.) * vec3(3., 2.4, 2.);
}`, { spot })))

  const ranges = paint(/* glsl */ `
${HOT}
void surface(inout Surface s) { vec4 b = N(vP * .03), c = N(vP * .11); s.n = normalize(s.n + (vec3(b.x, c.x, c.w) - .5) * .9); s.color = mix(vec3(.016, .014, .022), vec3(.050, .040, .048), b.z); s.open = vT.y; s.glow = s.color * fromCrater(vP, s.n) * .4; }`, { spot })
  for (const [d, top, size, n] of [[760, 0.040, 60, 4], [1300, 0.085, 150, 9], [2000, 0.11, 300, 15]])
    add(new Mesh(range(d, x => d * TALL * top * (0.35 + 1.0 * crest(x / size, n, 0, 5)) * (0.25 + 1.1 * smooth(0.05, 0.40, Math.abs(x / d - 0.045))), 0.9, 0.2, size * 0.35), ranges))

  // Spires and stones.
  const black = (heat: number) => paint(/* glsl */ `
uniform float heat;
${BUMP}${HOT}
void surface(inout Surface s) {
  vec4 a = N(vP * .14 + vL.w * 5.), b = N(vP * .7), c = N(vP * vec3(.25, 1.9, .25));
  s.n = bump(bump(bump(s.n, vP, .30, .06, 2), vP, 1.3, .014, 2), vP, 4.7, .004, 2);
  s.color = mix(vec3(.014, .013, .017), vec3(.095, .082, .084), smoothstep(.35, .8, a.x * .35 + b.z * .35 + c.x * .3)) * (.6 + .8 * b.x) * vL.y;
  s.color = mix(s.color, vec3(.17, .145, .135) * (.7 + .5 * b.x), smoothstep(.70, .98, s.n.y + (b.x - .5) * .5) * .45);
  s.open = vT.y; s.rough = .48 + .3 * a.x;
  float low = exp(-max(0., vP.y) * mix(.5, .16, smoothstep(15., 80., -vP.z)));
  s.glow = s.color * vec3(3.4, .62, .09) * low * heat * smoothstep(.38, .66, N(vP * .05 + .6).w * .6 + a.w * .4) * max(0., .42 - .75 * s.n.y);
  s.glow += s.color * fromCrater(vP, s.n) * .55;
}`, { heat: { value: heat }, spot }), hotRock = black(1.3), gritRock = black(0.25)
  const towers = Array.from({ length: 6 }, (_, i) => new Crowd([spire(6 + (i % 4)), hotRock]))
  const cluster = (x: number, d: number, tall: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = random() * TAU, q = i ? between(0.22, 0.55) * tall * 0.75 : 0, h = i ? tall * between(0.22, 0.68) : tall, X = x + Math.cos(a) * q, Z = d + Math.sin(a) * q
      pick(towers).put(v3(X, Math.min(height(X, Z), 1) - h * 0.05, -Z), v3(h * between(0.75, 1.05), h, h * between(0.75, 1.05)), random() * TAU, between(0, 0.16), Math.atan2(Z - d, X - x) * -1)
    }
  }
  for (const [x, d, t, n] of [[-8.0, 17.5, 8.5, 7], [-17.6, 36, 13, 8], [-25.5, 57, 17, 9], [-36, 86, 24, 9], [-47, 122, 26, 9], [-58, 170, 34, 9], [-52, 215, 17, 8], [9.6, 21, 6.6, 7], [15.8, 37, 13, 8], [22.5, 55, 9, 7], [31, 74, 22, 9], [41, 106, 17, 8], [50, 128, 31, 9], [64, 180, 28, 9], [-6.6, 13.2, 1.9, 5], [6.9, 14.6, 2.4, 6], [48, 205, 14, 7]]) cluster(x, d, t, n)
  for (let i = 0; i < 30; i++) {
    const d = between(170, 420), u = between(-0.5, 0.5)
    if (Math.abs(u - 0.05) > 0.16) cluster(u * WIDE * d, d, d * between(0.02, 0.075), 5)
  }
  const stones = Array.from({ length: 6 }, () => new Crowd([rock(30, 0.07, 40), hotRock])), pebbles = Array.from({ length: 4 }, () => new Crowd([rock(24, 0.03, 12), gritRock]))
  for (let i = 0; i < 230; i++) {
    const d = mix(6.5, 110, random() ** 1.7), hand = i % 2 ? 1 : -1, u = between(0.28, 0.5), x = hand * d * u, s = between(0.10, 0.5) * (0.6 + d * 0.02) * (random() < 0.12 ? 1.8 : 1)
    if (d < 20 || flow(x, d) > 1.5) pick(stones).put(v3(x, height(x, d) + s * 0.1, -d), v3(s * between(0.8, 1.4), s * between(0.6, 1), s), random() * TAU, between(-0.4, 0.4), random() * TAU)
  }
  for (let i = 0; i < 26000; i++) {
    const d = 1 / mix(1 / 5.4, 1 / 80, random() ** 0.7), x = between(-0.48, 0.48) * WIDE * d
    if (fbm(x * 0.3, d * 0.3 + 40, 0, 3) + aside(x, d) * 0.3 > between(-0.1, 0.5)) pick(pebbles).put(v3(x, height(x, d) + 0.002, -d), v3(1, between(0.5, 0.85), between(0.7, 1)).multiplyScalar(0.007 + 0.016 * random() + 0.09 * random() ** 14))
  }
  for (const c of [...towers, ...stones]) c.show(near)
  for (const c of pebbles) c.show([1])

  // Sparks near the eye and the fountain over the crater.
  const fire = paint(/* glsl */ `${HOT}\nvoid surface(inout Surface s) { s.color = vec3(0.); s.glow = hot(vL.x) * vL.y; }`, { spot }), bead = new Crowd([rock(8, 0, 6), fire])
  for (let i = 0; i < 300; i++) {
    const d = mix(5, 70, random() ** 1.6), side = random() < 0.72, u = side ? (random() < 0.5 ? -1 : 1) * between(0.24, 0.5) : between(-0.25, 0.25), v = side ? between(-0.35, 0.40) : between(-0.02, 0.40), s = (0.0006 + 0.0019 * random() ** 4) * d ** 0.75
    const y = EYE + v * TALL * d
    if (y > 0.1) bead.put(v3(u * WIDE * d, y, -d), v3(s, s * between(1, 2.6), s), 0, between(-0.9, 0.9), 0, { hue: between(0.15, 0.7), light: between(0.5, 1.6) })
  }
  for (let i = 0; i < 1100; i++) {
    const a = random() * TAU, out = between(0, 1) ** 1.3 * 13, up = between(18, 44) * (1 - out / 30), t = between(0.05, 1.7) * (up / 40), s = between(0.25, 0.85) * (1.15 - t * 0.35), y = high * 0.93 + up * t - 12 * t * t
    bead.put(v3(vx + Math.cos(a) * (3 + out * t), y, -D + Math.sin(a) * (3 + out * t)), v3(s, s * 1.7, s), 0, Math.cos(a) * 0.5 * t, 0, { hue: clamp(1.05 - t * 0.42 + between(-0.15, 0.1)), light: 1.5 })
  }
  bead.show([])

  return {
    sun, disc: 0.05, color: v3(3.0, 1.15, 0.50), bounce: v3(0.16, 0.10, 0.08), exposure: 1.15, lens: 0.0085, bloom: 0.12,
    sky: d => v3(0.40, 0.38, 0.56).multiplyScalar(0.75 + 0.5 * d.y).addScaledVector(v3(0.30, 0.24, 0.34), Math.max(0, d.z)).add(v3(0.95, 0.40, 0.16).multiplyScalar(1.0 * (1 - d.y) ** 3 * (0.6 - 0.4 * d.z))),
  }
}

// ---------------------------------------------------------------- drawing

const renderer = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
renderer.setPixelRatio(1)
renderer.setSize(W, H)
renderer.autoClear = false
renderer.setClearColor(0x000000, 1)
document.body.append(renderer.domElement)
renderer.getContext().getExtension('EXT_float_blend')

const quad = new Mesh(new PlaneGeometry(2, 2)), flat = new Scene().add(quad), still = new Camera()
quad.frustumCulled = false
const screen = (fragmentShader: string, uniforms: Values, sum = false) => new ShaderMaterial({
  vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 at;\n${fragmentShader}`, uniforms, depthTest: false, depthWrite: false, blending: sum ? AdditiveBlending : NoBlending,
  premultipliedAlpha: true,
})
function draw(material: ShaderMaterial, target: WebGLRenderTarget | null, layer = 0): void {
  quad.material = material
  renderer.setRenderTarget(target, layer)
  renderer.render(flat, still)
}
const board = (w: number, h: number, type: typeof FloatType | typeof HalfFloatType = HalfFloatType) => new WebGLRenderTarget(w, h, { type, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false })

/** A block of noise that repeats. x: soft, y: billows, z: crests, w: large and soft. */
function grain(): Texture {
  const size = 128, block = new WebGL3DRenderTarget(size, size, size, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false })
  block.texture.wrapS = block.texture.wrapT = block.texture.wrapR = RepeatWrapping
  const slice = { value: 0 }, material = screen(/* glsl */ `
precision highp float; uniform float slice;
vec3 pcg(ivec3 c, int period) {
  uvec3 v = uvec3((c % period + period) % period) * 1664525u + 1013904223u + uint(period) * 7919u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) / 4294967295.;
}
float soft(vec3 p, int period) {
  p *= float(period); ivec3 c = ivec3(floor(p)); vec3 f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.); float r[8];
  for (int i = 0; i < 8; i++) { ivec3 o = ivec3(i & 1, (i >> 1) & 1, i >> 2); r[i] = dot(normalize(pcg(c + o, period) - .5), f - vec3(o)); }
  return mix(mix(mix(r[0], r[1], u.x), mix(r[2], r[3], u.x), u.y), mix(mix(r[4], r[5], u.x), mix(r[6], r[7], u.x), u.y), u.z);
}
float cell(vec3 p, int period) {
  p *= float(period); ivec3 c = ivec3(floor(p)); vec3 f = fract(p); float best = 4.;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { ivec3 o = ivec3(i, j, k); vec3 r = vec3(o) + pcg(c + o, period) - f; best = min(best, dot(r, r)); }
  return 1. - min(1., best);
}
void main() {
  vec3 p = vec3(at, slice); vec4 c = vec4(.5, 0., 0., .5); float a = .5;
  for (int i = 0; i < 4; i++) {
    int k = 1 << i;
    c.x += a * .95 * soft(p, 4 * k); c.w += a * .95 * soft(p + .37, 2 * k); c.z += a * (1. - abs(soft(p + .71, 5 * k)) * 1.9); if (i < 3) c.y += a * 1.143 * cell(p, 5 * k); a *= .5;
  }
  gl_FragColor = clamp(c, 0., 1.);
}`, { slice })
  for (let i = 0; i < size; i++) (slice.value = (i + 0.5) / size), draw(material, block, i)
  return block.texture
}

/** Waits until the graphics card is done. A picture from a lost card would be black, so stop instead. */
async function settle(target: WebGLRenderTarget): Promise<void> {
  renderer.readRenderTargetPixels(target, 0, 0, 1, 1, target.texture.type === FloatType ? new Float32Array(4) : new Uint16Array(4))
  await new Promise(done => setTimeout(done))
  if (renderer.getContext().isContextLost()) throw new Error('the graphics card gave up')
}

interface Shade { target: WebGLRenderTarget; camera: OrthographicCamera; middle: Vector3; half: number; layer: number; at: Matrix4 }
function shade(size: number, middle: Vector3, half: number, layer: number, at: Matrix4): Shade {
  const target = new WebGLRenderTarget(size, size, { format: RedFormat, type: UnsignedByteType, minFilter: NearestFilter, magFilter: NearestFilter }), depth = new DepthTexture(size, size, UnsignedIntType)
  depth.compareFunction = LessEqualCompare
  depth.minFilter = depth.magFilter = LinearFilter
  target.depthTexture = depth
  const camera = new OrthographicCamera(-half, half, half, -half, 0.1, half * 5)
  camera.layers.set(layer)
  return { target, camera, middle, half, layer, at }
}
const blind = new ShaderMaterial({
  vertexShader: 'void main() { mat4 m = modelMatrix;\n#ifdef USE_INSTANCING\nm = m * instanceMatrix;\n#endif\ngl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.); }', side: DoubleSide, colorWrite: false,
})
const HALF = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
function castFrom(s: Shade, dir: Vector3): void {
  s.camera.position.copy(s.middle).addScaledVector(dir, s.half * 2.5)
  s.camera.lookAt(s.middle)
  s.camera.updateMatrixWorld()
  s.at.copy(HALF).multiply(s.camera.projectionMatrix).multiply(s.camera.matrixWorldInverse)
  world.overrideMaterial = blind
  renderer.setRenderTarget(s.target)
  renderer.clear()
  renderer.render(world, s.camera)
  world.overrideMaterial = null
}

const notes: string[] = []
async function bake(): Promise<string> {
  const start = performance.now(), log = (what: string) => notes.push(`${id} ${((performance.now() - start) / 1000).toFixed(1)} s: ${what}`)
  lamp.grain.value = grain()
  const light = id === 'mori' ? mori() : kazan(), scale = W >= 2000 ? 1 : 0.5
  let triangles = 0
  world.traverse(o => o instanceof Mesh && (triangles += ((o.geometry.index?.count ?? 0) / 3) * (o instanceof InstancedMesh ? o.count : 1)))
  log(`${(triangles / 1e6).toFixed(1)} million triangles built`)
  lamp.sunColor.value.copy(light.color)
  lamp.bounce.value.copy(light.bounce)
  const sunNear = shade(8192 * scale, v3(0, 4, -26), 30, 1, lamp.sunNearAt.value), sunWide = shade(8192 * scale, v3(0, 6, -78), 100, 2, lamp.sunWideAt.value), dome = shade(4096 * scale, v3(0, 5, -64), 76, 2, lamp.skyAt.value)
  lamp.sunNear.value = sunNear.target.depthTexture
  lamp.sunWide.value = sunWide.target.depthTexture
  lamp.skyMap.value = dome.target.depthTexture

  // The sky does not change from frame to frame: the mean of a few looks at it is enough.
  const half = v3(WIDE / 2, HORIZON * TALL, (1 - HORIZON) * TALL), sky = board(W, H), turn = { value: 0 }, LOOKS = 12
  const heaven = screen(`${NOISE}${AIR}${SKY}
uniform vec3 half3; uniform float turn;
void main() {
  vec2 q = vec2(mix(-half3.x, half3.x, at.x), mix(-half3.z, half3.y, at.y)) * 1.03; vec3 dir = normalize(vec3(q, -1.)), back = behind(dir), sum = vec3(0.);
  float left = 1., dt = DEEP / float(STEPS), t = 1. + dt * fract(chance(gl_FragCoord.xy) + turn * .61803);
  float phase = .55 + .5 * forward(dir, .45);
  if (q.y > -.03) for (int i = 0; i < STEPS && left > .01; i++, t += dt) {
    vec3 p = vec3(q * t, t); float d = dens(p);
    if (d < .002) continue;
    float above = 0.; for (int j = 1; j <= 6; j++) above += dens(p + normalize(toLight(p)) * .0032 * float(j * j)) * .0032 * float(2 * j - 1);
    vec3 c = (SUNLIGHT * phase + own(p)) * (exp(-above * 34.) + ${id === 'mori' ? '.28' : '.16'} * exp(-above * 8.)) + SHADE * (.75 + .9 * q.y);
    float a = 1. - exp(-d * dt * 60.); sum += left * a * c; left *= 1. - a;
  }
  vec3 c = mix(back, sum / max(1e-4, 1. - left), (1. - left) * (1. - veil(q)));
  gl_FragColor = vec4(c / ${LOOKS}., 1.);
}`, { ...lamp, half3: { value: half }, turn }, true)
  renderer.setRenderTarget(sky)
  renderer.clear()
  // In strips, each one waited for: a single long draw makes Windows reset the graphics card.
  const STRIPS = 10, strip = Math.ceil(H / STRIPS)
  sky.scissorTest = true
  for (; turn.value < LOOKS; turn.value++) for (let k = 0; k < STRIPS; k++) {
    sky.scissor.set(0, k * strip, W, strip)
    draw(heaven, sky)
    await settle(sky)
  }
  log('sky')

  const view = new WebGLRenderTarget(W, H, { type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter }), sum = board(W, H, FloatType)
  view.depthTexture = new DepthTexture(W, H, FloatType)
  const eye = new Camera(), back = { value: new Matrix4() }, frame = { value: 0 }
  const compose = screen(`${NOISE}precision highp sampler2DShadow;${AIR}
uniform sampler2D picture, depth, sky; uniform sampler2DShadow sunWide; uniform mat4 sunWideAt, back; uniform vec3 eye, half3; uniform float frame;
${id === 'mori' ? 'const float THICK = .0013, LAYER = 48., MIST = .0034, RAYS = 13.; const vec3 BLUE = vec3(.00012, .00020, .00034);' : 'const float THICK = .0010, LAYER = 26., MIST = 0., RAYS = 1.2; const vec3 BLUE = vec3(.00006, .00012, .00012);'}
float thick(vec3 dir, float d) { float k = dir.y / LAYER; k = abs(k) < 1e-6 ? 1e-6 : k; return THICK * exp(-eye.y / LAYER) * (1. - exp(-min(k * d, 60.))) / k; }
void main() {
  float z = texture(depth, at).r; vec4 far = back * vec4(at * 2. - 1., 1., 1.), spot = back * vec4(at * 2. - 1., z * 2. - 1., 1.);
  vec3 dir = normalize(far.xyz / far.w - eye), c; float d = 140.;
  if (z >= 1.) { vec2 q = dir.xy / -dir.z / 1.03; c = texture(sky, vec2((q.x + half3.x) / (2. * half3.x), (q.y + half3.z) / (half3.y + half3.z))).rgb; }
  else { c = texture(picture, at).rgb; d = length(spot.xyz / spot.w - eye); }
  // Walk through the air and see where the sun gets in.
  const float REACH = 140.; float reach = min(d, REACH), dt = reach / 28., t = dt * fract(chance(gl_FragCoord.xy) + frame * .61803), lit = 0.;
  for (int i = 0; i < 28; i++, t += dt) {
    vec3 p = eye + dir * t, q = (sunWideAt * vec4(p, 1.)).xyz; float open = any(greaterThan(abs(q - .5), vec3(.499))) ? 1. : texture(sunWide, vec3(q.xy, q.z - .0004));
    lit += open * ${id === 'mori' ? 'exp(-max(0., p.y) / 13.) * smoothstep(9., 40., t)' : 'exp(-p.y / LAYER)'} * (.45 + 1.1 * N(p * .017).x);
  }
  // Mist lies between the trees behind the clearing.
  float mist = z < 1. ? MIST * max(0., d - 112.) * exp(-max(0., dir.y) * 26.) * (.4 + 1.2 * N(vec3(dir.x * 1.6, dir.y * 5., log(d) * .4)).x) : 0.;
  float gone = exp(-thick(dir, d) - mist); vec3 through = gone * exp(-BLUE * d);
  lit *= dt * THICK * RAYS;
  ${id === 'mori' ? `// Shafts fan out from the sun: gaps between the crowns that are not in the picture.
  vec2 fan = dir.xy / -dir.z - toSun.xy / -toSun.z; float turn = atan(fan.y, fan.x);
  float shaft = smoothstep(.40, .64, N(vec3(turn * 3.1, .23, .61)).x * .6 + N(vec3(turn * 8.3, .57, .13)).x * .4);
  lit *= mix(1., .32 + 2.2 * shaft, smoothstep(2.2, 1.2, length(fan)) * smoothstep(14., 40., d));` : ''}
  lit += max(0., exp(-thick(dir, reach)) - gone);
  c = c * through + coolAir(dir) * (1. - through) + warmAir(dir) * lit;
  gl_FragColor = vec4(min(c, vec3(20.)) / ${FRAMES}., 1.);
}`, { ...lamp, picture: { value: view.texture }, depth: { value: view.depthTexture }, sky: { value: sky.texture }, back, frame, half3: { value: half } }, true)
  renderer.setRenderTarget(sum)
  renderer.clear()
  const FOCUS = 11, NEAR = 1.5, FAR = 9000
  /** Numbers that fill a square evenly: another row for every k. */
  const even = (i: number, k: number) => (0.5 + (i + 1) * 1.1127756842787 ** -(k + 1)) % 1
  const right = v3(0, 0, 0), over = v3(0, 0, 0)
  for (let i = 0; i < FRAMES; i++) {
    frame.value = i
    const disc = light.disc * Math.sqrt(even(i, 0)), a = even(i, 1) * TAU
    right.crossVectors(light.sun, UP).normalize()
    over.crossVectors(right, light.sun)
    lamp.toSun.value.copy(light.sun).addScaledVector(right, Math.cos(a) * disc).addScaledVector(over, Math.sin(a) * disc).normalize()
    const y = (i + 0.5) / FRAMES, b = i * 2.399963, r = Math.sqrt(1 - y * y)
    lamp.skyDir.value.set(r * Math.cos(b), y, r * Math.sin(b))
    lamp.skyColor.value.copy(light.sky(lamp.skyDir.value))
    for (const s of [sunNear, sunWide]) castFrom(s, lamp.toSun.value)
    castFrom(dome, lamp.skyDir.value)
    const lens = light.lens * Math.sqrt(even(i, 2)), c = even(i, 3) * TAU, lx = Math.cos(c) * lens, ly = Math.sin(c) * lens, jx = ((even(i, 4) - 0.5) * WIDE) / W - lx / FOCUS, jy = ((even(i, 5) - 0.5) * TALL) / H - ly / FOCUS
    eye.position.set(lx, EYE + ly, 0)
    eye.updateMatrixWorld()
    eye.projectionMatrix.makePerspective((jx - half.x) * NEAR, (jx + half.x) * NEAR, (jy + half.y) * NEAR, (jy - half.z) * NEAR, NEAR, FAR)
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
    back.value.copy(eye.matrixWorld).multiply(eye.projectionMatrixInverse)
    lamp.eye.value.copy(eye.position)
    renderer.setRenderTarget(view)
    renderer.clear()
    renderer.render(world, eye)
    draw(compose, sum)
    await settle(sum)
  }
  log(`${FRAMES} frames`)

  // Light spills over from bright spots.
  const from = { value: sum.texture as Texture }, texel = { value: new Vector2() }, mips = Array.from({ length: 7 }, (_, i) => board(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))))
  const TENT = (c: string) => `uniform sampler2D from; uniform vec2 texel; void main() { vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(from, at + vec2(x, y) * texel).rgb * float((2 - abs(x)) * (2 - abs(y))) / 16.; gl_FragColor = vec4(c${c}, 1.); }`
  const down = screen(TENT(''), { from, texel }), up = screen(TENT(' * .8'), { from, texel }, true)
  mips.forEach((m, i) => {
    from.value = i ? mips[i - 1].texture : sum.texture
    texel.value.set(0.5 / m.width, 0.5 / m.height)
    draw(down, m)
  })
  for (let i = mips.length - 1; i > 0; i--) {
    from.value = mips[i].texture
    texel.value.set(1 / mips[i].width, 1 / mips[i].height)
    draw(up, mips[i - 1])
  }
  draw(screen(/* glsl */ `
uniform sampler2D picture, spill; uniform float exposure, bloom;
vec3 film(vec3 c) {
  c = c * mat3(.59719, .35458, .04823, .07600, .90834, .01566, .02840, .13383, .83777);
  c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);
  return clamp(c * mat3(1.60475, -.53108, -.07367, -.10208, 1.10813, -.00605, -.00327, -.07276, 1.07602), 0., 1.);
}
void main() {
  vec3 c = mix(texture(picture, at).rgb, texture(spill, at).rgb * .25, bloom) * exposure;
  vec2 e = (at - vec2(.5, .55)) * vec2(1., .85); c *= 1. - .55 * smoothstep(.12, .62, dot(e, e) * 1.6);
  c = pow(film(c), vec3(1. / 2.2));
  float l = dot(c, vec3(.3, .59, .11));
  c = mix(vec3(l), c, ${id === 'mori' ? '1.18' : '1.06'});
  c += ${id === 'mori' ? 'vec3(-.012, .004, .020) * (1. - smoothstep(0., .45, l)) + vec3(.018, .006, -.016) * smoothstep(.45, 1., l)' : 'vec3(.004, -.004, .020) * (1. - smoothstep(0., .4, l))'};
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}`, { picture: { value: sum.texture }, spill: { value: mips[0].texture }, exposure: { value: light.exposure }, bloom: { value: light.bloom } }), null)
  const data = renderer.domElement.toDataURL()
  log('done')
  return data
}
Object.assign(window, { bake, notes })
document.title = 'ready'
