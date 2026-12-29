/**
 * A small sculpting kit. A dinosaur is described with soft shapes that melt into each other (flesh) and crisp
 * parts set on top (horns, teeth, claws, plates, sails, eyes). build.ts turns the description into a mesh.
 *
 * Space: the animal looks towards +x, up is +y, and its left and right are +z and -z. Sculpt only the +z side:
 * everything is mirrored. The ground is y = 0.
 */
import { EYE, FILM, HORN, SKIN, TOOTH, type Bone } from '../../src/dino/bones.ts'

export type V = [number, number, number]
/** Without a side: 'leg' stands for legL here and legR on the mirrored side. */
export type Joint = Bone extends infer B ? (B extends `${infer S}${'L' | 'R'}` ? S : B) : never
/** x, y, z, half height, half width, the bone that carries this place */
export type Knot = [number, number, number, number, number, Joint]

export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s]
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const len = (a: V) => Math.hypot(a[0], a[1], a[2])
export const unit = (a: V): V => mul(a, 1 / (len(a) || 1))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const mix = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
/** 0 below a, 1 above b, soft in between (a may be larger than b) */
export const step = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** Repeatable noise between 0 and 1. */
const hash = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export function noise(p: V, size = 1): number {
  const q = mul(p, 1 / size), c = q.map(Math.floor), f = q.map((x, i) => step(0, 1, x - c[i]))
  let sum = 0
  for (let i = 0; i < 8; i++) {
    const [a, b, d] = [i & 1, (i >> 1) & 1, i >> 2]
    sum += hash(c[0] + a, c[1] + b, c[2] + d) * (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (d ? f[2] : 1 - f[2])
  }
  return sum
}

/** The smooth line through all points, cut into n steps between each pair. Works on any row of numbers. */
export function curve(points: number[][], n = 8): number[][] {
  const out: number[][] = []
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]]
    for (let s = 0; s < n; s++) {
      const t = s / n
      out.push(p1.map((_, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3)))
    }
  }
  return [...out, points.at(-1)!.slice()]
}

type Weights = [Joint, number][]
export interface Part {
  distance(p: V): number
  /** distance to this part cannot be less than the distance to its box */
  lo: V
  hi: V
  weights(p: V): Weights
  k: number
  cut: boolean
}

export interface Paint {
  /** 0 back, 0.5 flank, 1 belly */
  belly?: number
  /** stripes or spots: the edge runs where this crosses 0.5, sharp on screen. 0 is none */
  pattern?: number
  /** the second colour (crest, face, warning marks), 0..1 */
  accent?: number
  /** inside of the mouth, 0..1 */
  mouth?: number
  /** how rough: 1 is normal scales, 0 smooth, 2 very rough */
  rough?: number
  /** size of the scales: 0 large plates (back), 1 small beads (face, belly, hands). Without it the belly has small ones */
  fine?: number
}

export interface Hard {
  positions: V[]
  normals: V[]
  triangles: number[]
  weights: Weights[]
  matter: number
  paint(i: number, p: V, n: V): Paint & { local?: V }
  mirror: boolean
}

interface Soft {
  /** how far this part melts into what was there before */
  k?: number
  /** take away instead of adding */
  cut?: boolean
}

export class Sculpt {
  bones = new Map<Joint, V>()
  parts: Part[] = []
  hard: Hard[] = []
  mouth: V = [0, 0, 0]
  /** Finer grid inside this box (the head). [low corner, high corner, cell] */
  focus: [V, V, number] | null = null
  cell = 0.045
  /** triangles for one half of the flesh */
  budget = 9000
  /** Colour of the flesh at a place. */
  paint: (p: V, n: V) => Paint = () => ({})
  /** Extra height of the flesh, for folds and lumps. Keep it below 0.03. */
  relief: ((p: V) => number) | null = null

  /** Where the bones turn. Every bone that is not given sits on its parent. */
  bone(places: Partial<Record<Joint, V>>): void {
    for (const [name, at] of Object.entries(places)) this.bones.set(name as Joint, at as V)
  }

  /**
   * A soft tube through the knots: bodies, necks, tails, skulls, jaws, limbs, toes. Half height is measured in the
   * plane you see from the side, half width to the left and right. `box` 2 is round, 4 is like a rounded box.
   */
  tube(knots: Knot[], { k = 0.08, cut = false, box = 2 }: Soft & { box?: number } = {}): void {
    const names = knots.map(n => n[5]), line = curve(knots.map(n => n.slice(0, 5) as number[]), 8)
    const lo: V = [Infinity, Infinity, Infinity], hi: V = [-Infinity, -Infinity, -Infinity]
    for (const l of line) {
      l[3] = Math.max(l[3], 0.004)
      l[4] = Math.max(l[4], 0.004)
      const r = Math.max(l[3], l[4])
      for (let i = 0; i < 3; i++) (lo[i] = Math.min(lo[i], l[i] - r)), (hi[i] = Math.max(hi[i], l[i] + r))
    }
    let at = 0
    const distance = (p: V) => {
      let best = Infinity
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]
        const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy + (p[2] - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1))
        const u = Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t), v = Math.abs(p[2] - a[2] - dz * t)
        const ru = a[3] + (b[3] - a[3]) * t, rv = a[4] + (b[4] - a[4]) * t
        const x = u / ru, y = v / rv
        let d: number
        if (x + y < 1e-6) d = -Math.min(ru, rv)
        else if (box === 2) {
          const q = Math.sqrt(x * x + y * y)
          d = ((q - 1) * q) / Math.hypot(x / ru, y / rv)
        } else {
          const q = (x ** box + y ** box) ** (1 / box), g = q ** (1 - box)
          d = (q - 1) / Math.hypot((g * x ** (box - 1)) / ru, (g * y ** (box - 1)) / rv)
        }
        if (d < best) (best = d), (at = i + t)
      }
      return best
    }
    this.parts.push({
      distance, lo, hi, k, cut,
      weights: p => {
        distance(p)
        const i = Math.min(knots.length - 2, Math.floor(at / 8)), t = at / 8 - i
        return names[i] === names[i + 1] ? [[names[i], 1]] : [[names[i], 1 - t], [names[i + 1], t]]
      },
    })
  }

  /** A soft egg shape: muscles, cheeks, brows, bellies. `turn` tilts it in degrees around z (nose up), y and x. */
  blob(at: V, r: V, bone: Joint, { k = 0.08, cut = false, turn = [0, 0, 0] }: Soft & { turn?: V } = {}): void {
    const [cz, cy, cx] = turn.map(d => Math.cos((d * Math.PI) / 180)), [sz, sy, sx] = turn.map(d => Math.sin((d * Math.PI) / 180))
    const big = Math.max(...r)
    this.parts.push({
      k, cut, lo: at.map(x => x - big) as V, hi: at.map(x => x + big) as V,
      weights: () => [[bone, 1]],
      distance: p => {
        let x = p[0] - at[0], y = p[1] - at[1], z = p[2] - at[2]
        ;[x, y] = [x * cz + y * sz, y * cz - x * sz]
        ;[x, z] = [x * cy - z * sy, z * cy + x * sy]
        ;[y, z] = [y * cx + z * sx, z * cx - y * sx]
        const q = Math.hypot(x / r[0], y / r[1], z / r[2])
        return q < 1e-6 ? -Math.min(...r) : ((q - 1) * q) / Math.hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2)
      },
    })
  }

  /** Signed distance to the flesh: negative inside. */
  distance(p: V): number {
    const q: V = [p[0], p[1], Math.abs(p[2])]
    let d = 1e3
    for (const part of this.parts) {
      const { lo, hi, k } = part
      const box = Math.hypot(Math.max(lo[0] - q[0], 0, q[0] - hi[0]), Math.max(lo[1] - q[1], 0, q[1] - hi[1]), Math.max(lo[2] - q[2], 0, q[2] - hi[2]))
      if (part.cut) {
        if (-box < d - k) continue
        const c = -part.distance(q), h = Math.max(k - Math.abs(d - c), 0) / k
        d = Math.max(d, c) + (h * h * k) / 4
      } else {
        if (box > d + k) continue
        const c = part.distance(q), h = Math.max(k - Math.abs(d - c), 0) / k
        d = Math.min(d, c) - (h * h * k) / 4
      }
    }
    return this.relief ? d - this.relief(q) : d
  }

  normal(p: V, e = 0.004): V {
    return unit([0, 1, 2].map(i => {
      const a = p.slice() as V, b = p.slice() as V
      a[i] += e
      b[i] -= e
      return this.distance(a) - this.distance(b)
    }) as V)
  }

  /** The place where a ray from `from` first meets the flesh. Use it to set teeth, horns and lumps on the skin. */
  hit(from: V, to: V): V {
    const dir = unit(sub(to, from))
    let t = 0
    for (let i = 0; i < 200; i++) {
      const p = add(from, mul(dir, t)), d = this.distance(p)
      if (d < 0.0008) return p
      t += d * 0.7
      if (t > 8) break
    }
    throw new Error(`nothing at ${from} towards ${to}`)
  }

  weigh(p: V): Weights {
    const q: V = [p[0], p[1], Math.abs(p[2])], near = this.parts.filter(s => !s.cut).map(s => ({ s, d: s.distance(q) }))
    const best = Math.min(...near.map(n => n.d)), sum = new Map<Joint, number>()
    for (const { s, d } of near) {
      const w = Math.exp(-(d - best) / Math.max(0.012, s.k * 0.35))
      if (w > 0.01) for (const [bone, part] of s.weights(q)) sum.set(bone, (sum.get(bone) ?? 0) + w * part)
    }
    return [...sum]
  }

  /**
   * A curved cone along the path: horns, claws, teeth, spikes. `r` is the half thickness at the root.
   * `flat` below 1 makes it a blade. `blunt` keeps this share of the thickness at the tip.
   */
  spike(path: V[], r: number, bone: Joint, { matter = HORN, sides = 8, steps = 5, flat = 1, blunt = 0, rings = 0, mirror = true, power = 1 }: { matter?: number; sides?: number; steps?: number; flat?: number; blunt?: number; rings?: number; mirror?: boolean; power?: number } = {}): void {
    const line = path.length > 2 ? curve(path, Math.max(1, Math.ceil(steps / (path.length - 1)))) as V[] : Array.from({ length: steps + 1 }, (_, i) => mix(path[0], path[1], i / steps))
    const positions: V[] = [], normals: V[] = [], triangles: number[] = []
    const first = unit(sub(line[1], line[0]))
    let side = unit(cross(first, Math.abs(first[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1]))
    line.forEach((at, i) => {
      const along = unit(sub(line[Math.min(i + 1, line.length - 1)], line[Math.max(i - 1, 0)]))
      side = unit(sub(side, mul(along, dot(side, along))))
      const other = cross(along, side), t = i / (line.length - 1)
      const thick = r * Math.max(0.02, lerp(1, blunt, t ** power)) * (1 + (rings ? 0.07 * Math.sin(t * rings * Math.PI * 2) : 0))
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2, n = add(mul(side, Math.cos(a) * thick), mul(other, Math.sin(a) * thick * flat))
        positions.push(add(at, n))
        normals.push(unit(add(add(mul(side, Math.cos(a) * flat), mul(other, Math.sin(a))), mul(along, (r * (1 - blunt)) / (len(sub(line.at(-1)!, line[0])) + 1e-6)))))
        if (i) {
          const b = i * sides + j, c = i * sides + ((j + 1) % sides)
          triangles.push(b - sides, c - sides, b, c - sides, c, b)
        }
      }
    })
    const tip = positions.length
    positions.push(add(line.at(-1)!, mul(unit(sub(line.at(-1)!, line.at(-2)!)), r * blunt * 0.6)))
    normals.push(unit(sub(line.at(-1)!, line.at(-2)!)))
    for (let j = 0; j < sides; j++) triangles.push(tip - sides + j, tip - sides + ((j + 1) % sides), tip)
    const count = line.length
    this.hard.push({ positions, normals, triangles, matter, mirror, weights: positions.map(() => [[bone, 1]]), paint: i => ({ belly: i === tip ? 1 : Math.floor(i / sides) / (count - 1) }) })
  }

  /** Round lumps in the skin (armour, warts). */
  stud(at: V, out: V, r: number, height: number, bone: Joint, { matter = HORN, sides = 9, mirror = true, stretch = 1, paint = {} }: { matter?: number; sides?: number; mirror?: boolean; stretch?: number; paint?: Paint } = {}): void {
    const n = unit(out), s = unit(cross(Math.abs(n[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0], n)), t = cross(n, s)
    const positions: V[] = [], normals: V[] = [], triangles: number[] = [], rows = 4
    for (let i = 0; i <= rows; i++) for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, b = (i / rows) * Math.PI * 0.5, w = Math.cos(b) * r, h = Math.sin(b) ** 1.3 * height - height * 0.15
      positions.push(add(at, add(mul(n, h), add(mul(s, Math.cos(a) * w), mul(t, Math.sin(a) * w * stretch)))))
      normals.push(unit(add(mul(n, 0.15 + Math.sin(b) * r), mul(add(mul(s, Math.cos(a)), mul(t, Math.sin(a) / stretch)), Math.cos(b) * height))))
      if (i) triangles.push(...[(i - 1) * sides + j, (i - 1) * sides + ((j + 1) % sides), i * sides + j], ...[(i - 1) * sides + ((j + 1) % sides), i * sides + ((j + 1) % sides), i * sides + j])
    }
    this.hard.push({ positions, normals, triangles, matter, mirror, weights: positions.map(() => [[bone, 1]]), paint: i => ({ belly: Math.floor(i / sides) / rows, ...paint }) })
  }

  /**
   * A thick sheet: plates, frills, sails, crests, fins, wings. `at(u, v)` gives the middle of the sheet for u and v
   * from 0 to 1, `thick(u, v)` half its thickness there (let it fall to 0 at the rim). Both faces are made.
   */
  sheet(at: (u: number, v: number) => V, thick: (u: number, v: number) => number, weights: Joint | ((u: number, v: number) => Weights), { nu = 24, nv = 10, matter = SKIN, mirror = false, paint = () => ({}) }: { nu?: number; nv?: number; matter?: number; mirror?: boolean; paint?: (u: number, v: number, p: V, n: V) => Paint } = {}): void {
    const positions: V[] = [], normals: V[] = [], triangles: number[] = [], where: [number, number][] = [], e = 1e-3
    for (const face of [1, -1]) {
      const base = positions.length
      const place = (u: number, v: number): V => {
        const p = at(u, v), a = sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v)), b = sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e)))
        const n = cross(a, b)
        return add(p, mul(len(n) > 1e-12 ? unit(n) : [0, 0, 1], face * thick(u, v)))
      }
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const u = i / nu, v = j / nv, f = 0.01
        const u0 = clamp(u, f, 1 - f), v0 = clamp(v, f, 1 - f)
        const n = cross(sub(place(u0 + f, v0), place(u0 - f, v0)), sub(place(u0, v0 + f), place(u0, v0 - f)))
        positions.push(place(u, v))
        normals.push(mul(unit(n), face))
        where.push([u, v])
        if (i && j) {
          const d = base + i * (nv + 1) + j, c = d - 1, b = d - nv - 1, a = b - 1
          triangles.push(...(face > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c]))
        }
      }
    }
    this.hard.push({ positions, normals, triangles, matter, mirror, weights: where.map(([u, v]) => (typeof weights === 'string' ? [[weights, 1]] : weights(u, v))), paint: (i, p, n) => paint(...where[i], p, n) })
  }

  /** An eyeball. `look` is where it points: mostly to the side and a little forward. */
  eye(at: V, r: number, look: V = [0.45, 0.05, 1]): void {
    const f = unit(look), s = unit(cross([0, 1, 0], f)), t = cross(f, s), positions: V[] = [], normals: V[] = [], triangles: number[] = [], locals: V[] = [], rows = 12, sides = 18
    for (let i = 0; i <= rows; i++) for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, b = (i / rows) * Math.PI * 0.62, l: V = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)]
      const n = add(add(mul(s, l[0]), mul(t, l[1])), mul(f, l[2]))
      positions.push(add(at, mul(n, r)))
      normals.push(n)
      locals.push(l)
      if (i) {
        const c = i * sides + j, d = i * sides + ((j + 1) % sides)
        triangles.push(c - sides, c, d - sides, d - sides, c, d)
      }
    }
    this.hard.push({ positions, normals, triangles, matter: EYE, mirror: true, weights: positions.map(() => [['head', 1]]), paint: i => ({ local: locals[i] }) })
  }

  /** A row of teeth along the edge of a jaw. `edge(t)` is a point on the lip, t from 0 (back) to 1 (front); `size(t)` its length. */
  teeth(count: number, edge: (t: number) => V, size: (t: number, i: number) => number, down: V, bone: Joint, { thick = 0.24, lean = -0.25 }: { thick?: number; lean?: number } = {}): void {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1), at = edge(t), long = size(t, i), d = unit(down)
      if (long <= 0) continue
      this.spike([add(at, mul(d, -long * 0.3)), add(at, mul(d, long * 0.45)), add(add(at, mul(d, long)), [lean * long, 0, 0])], long * thick, bone, { matter: TOOTH, sides: 6, steps: 4, flat: 0.75, power: 1.4 })
    }
  }
}

export { FILM, HORN, SKIN, TOOTH }

/** Every species file exports one of these. */
export type Species = (s: Sculpt) => void
