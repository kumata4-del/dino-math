/** Turns a sculpture into the .bin model the app loads: surface nets on half the animal, then mirrored. */
import { MeshoptSimplifier } from 'meshoptimizer'
import { BONES, EYE, SKIN, type ModelHead } from '../../src/dino/bones.ts'
import { add, clamp, lerp, mul, Sculpt, step, unit, type Joint, type Paint, type Species, type V } from './kit.ts'

const line = (lo: number, hi: number, h: number, focus?: [number, number, number]) => {
  const out = [lo]
  while (out.at(-1)! < hi) out.push(out.at(-1)! + (focus && out.at(-1)! >= focus[0] - 1e-6 && out.at(-1)! < focus[1] ? focus[2] : h))
  return out
}

/** Vertices of the +z half, those in the middle first at z = 0, and its triangles. */
function flesh(s: Sculpt) {
  const lo: V = [Infinity, Infinity, Infinity], hi: V = [-Infinity, -Infinity, -Infinity]
  for (const part of s.parts) if (!part.cut) for (let i = 0; i < 3; i++) (lo[i] = Math.min(lo[i], part.lo[i] - 0.08)), (hi[i] = Math.max(hi[i], part.hi[i] + 0.08))
  const h = s.cell, [a, b, fine] = s.focus ?? [lo, lo, h]
  const xs = line(lo[0], hi[0], h, [a[0], b[0], fine]), ys = line(lo[1], hi[1], h, [a[1], b[1], fine]), zs = line(-fine / 2, hi[2], h, [-fine, b[2], fine])
  const [nx, ny, nz] = [xs.length, ys.length, zs.length], at = (i: number, j: number, k: number) => (i * ny + j) * nz + k
  const field = new Float32Array(nx * ny * nz), B = 4
  for (let i = 0; i < nx; i += B) for (let j = 0; j < ny; j += B) for (let k = 0; k < nz; k += B) {
    const I = Math.min(nx, i + B) - 1, J = Math.min(ny, j + B) - 1, K = Math.min(nz, k + B) - 1
    const mid: V = [(xs[i] + xs[I]) / 2, (ys[j] + ys[J]) / 2, (zs[k] + zs[K]) / 2], d = s.distance(mid)
    const far = Math.abs(d) > Math.hypot(xs[I] - xs[i], ys[J] - ys[j], zs[K] - zs[k]) * 0.9 + 0.12
    for (let x = i; x <= I; x++) for (let y = j; y <= J; y++) for (let z = k; z <= K; z++) field[at(x, y, z)] = far ? d : s.distance([xs[x], ys[y], zs[z]])
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1), points: V[] = [], triangles: number[] = []
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) {
    let sum: V = [0, 0, 0], n = 0
    for (let axis = 0; axis < 3; axis++) for (let c = 0; c < 4; c++) {
      const o = [0, 0, 0]
      o[(axis + 1) % 3] = c & 1
      o[(axis + 2) % 3] = c >> 1
      const p = [i + o[0], j + o[1], k + o[2]], q = p.slice()
      q[axis]++
      const f = field[at(p[0], p[1], p[2])], g = field[at(q[0], q[1], q[2])]
      if (f < 0 === g < 0) continue
      const t = f / (f - g)
      sum = add(sum, [lerp(xs[p[0]], xs[q[0]], t), lerp(ys[p[1]], ys[q[1]], t), lerp(zs[p[2]], zs[q[2]], t)])
      n++
    }
    if (!n) continue
    let p = mul(sum, 1 / n)
    for (let r = 0; r < 2; r++) p = add(p, mul(s.normal(p), -clamp(s.distance(p), -h * 0.5, h * 0.5)))
    if (k === 0) p[2] = 0
    cell[at(i, j, k)] = points.push(p) - 1
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => triangles.push(...(flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]))
  for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) for (let k = 1; k < nz - 1; k++) {
    const f = field[at(i, j, k)] < 0
    if (f !== field[at(i + 1, j, k)] < 0) quad(cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[at(i, j, k)], cell[at(i, j - 1, k)], !f)
    if (f !== field[at(i, j + 1, k)] < 0) quad(cell[at(i - 1, j, k - 1)], cell[at(i - 1, j, k)], cell[at(i, j, k)], cell[at(i, j, k - 1)], !f)
    if (f !== field[at(i, j, k + 1)] < 0) quad(cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[at(i, j, k)], cell[at(i - 1, j, k)], !f)
  }
  return { points, triangles }
}

/** Leaves out the vertices nobody would miss. Those that stay keep their exact normal and colour, so the shading does not change. */
function thin({ points, triangles }: ReturnType<typeof flesh>, s: Sculpt) {
  const normals = points.map(p => (p[2] === 0 ? unit([...s.normal(p).slice(0, 2), 0] as V) : s.normal(p))), paints = points.map((p, i) => s.paint(p, normals[i]))
  const look = Float32Array.from(points.flatMap((_, i) => [...normals[i], paints[i].belly ?? 0, paints[i].pattern ?? 0, paints[i].accent ?? 0, paints[i].mouth ?? 0]))
  const [kept] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(triangles), Float32Array.from(points.flat()), 3, look, 7, [0.35, 0.35, 0.35, 0.15, 0.2, 0.2, 0.5], null, Math.min(s.budget * 3, triangles.length), 0.02, ['LockBorder'])
  const used = [...new Set(kept)], place = new Map(used.map((old, i) => [old, i]))
  return { points: used.map(i => points[i]), normals: used.map(i => normals[i]), paints: used.map(i => paints[i]), triangles: [...kept].map(i => place.get(i)!) }
}

interface Vertex { p: V; n: V; w: [number, number][]; paint: Paint & { local?: V }; matter: number; ao: number }

export function build(species: Species): { head: ModelHead; data: Buffer } {
  const s = new Sculpt()
  species(s)
  const vertices: Vertex[] = [], triangles: number[] = []
  const bone = (name: Joint, right: boolean) => {
    const i = BONES.findIndex(b => b === name || b === `${name}${right ? 'R' : 'L'}`)
    if (i < 0) throw new Error(`no bone ${name}`)
    return i
  }
  const light = (p: V, n: V) => {
    let shade = 0
    for (const [far, w] of [[0.02, 1.6], [0.05, 1.3], [0.1, 1], [0.18, 0.7], [0.3, 0.45]]) shade += Math.max(0, far - s.distance(add(p, mul(n, far)))) * w / far
    return clamp(1 - shade * 0.27)
  }
  const put = (points: V[], normals: V[], faces: number[], weights: (i: number) => [Joint, number][], paints: (i: number) => Paint & { local?: V }, matter: number, mirror: boolean) => {
    const middle = (i: number) => matter === SKIN && points[i][2] === 0 && mirror
    const ao = points.map((p, i) => (matter === EYE ? 1 : light(p, normals[i]))), paint = points.map((_, i) => paints(i))
    const w = points.map((_, i) => weights(i).sort((a, b) => b[1] - a[1]).slice(0, 4))
    const first: number[] = []
    for (const right of mirror ? [false, true] : [false]) {
      const map = points.map((p, i) => {
        if (right && middle(i)) return first[i]
        const flip = right ? -1 : 1, n: V = [normals[i][0], normals[i][1], normals[i][2] * flip]
        // On the seam the bones of both sides pull with the same force.
        const pull: [number, number][] = middle(i)
          ? w[i].flatMap(([b, x]): [number, number][] => (bone(b, false) === bone(b, true) ? [[bone(b, false), x]] : [[bone(b, false), x / 2], [bone(b, true), x / 2]])).sort((a, b) => b[1] - a[1]).slice(0, 4)
          : w[i].map(([b, x]) => [bone(b, right), x])
        const local = paint[i].local
        return vertices.push({ p: [p[0], p[1], p[2] * flip], n, w: pull, paint: local ? { local: [local[0] * flip, local[1], local[2]] } : paint[i], matter, ao: ao[i] }) - 1
      })
      if (!right) first.push(...map)
      for (let i = 0; i < faces.length; i += 3) triangles.push(map[faces[i]], map[faces[i + (right ? 2 : 1)]], map[faces[i + (right ? 1 : 2)]])
    }
  }
  const body = thin(flesh(s), s)
  put(body.points, body.normals, body.triangles, i => s.weigh(body.points[i]), i => body.paints[i], SKIN, true)
  for (const h of s.hard) {
    // A path may run either way round, so the faces are turned to agree with the normals.
    const f = h.triangles.slice()
    for (let i = 0; i < f.length; i += 3) {
      const [a, b, c] = [h.positions[f[i]], h.positions[f[i + 1]], h.positions[f[i + 2]]], n = add(add(h.normals[f[i]], h.normals[f[i + 1]]), h.normals[f[i + 2]])
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
      if ((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] < 0) [f[i + 1], f[i + 2]] = [f[i + 2], f[i + 1]]
    }
    put(h.positions, h.normals, f, i => h.weights[i], i => h.paint(i, h.positions[i], h.normals[i]), h.matter, h.mirror)
  }

  const count = vertices.length
  if (count > 65535) throw new Error(`${count} vertices are too many`)
  const box = [0, 1, 2].map(i => Math.min(...vertices.map(v => v.p[i]))).concat([0, 1, 2].map(i => Math.max(...vertices.map(v => v.p[i])))), span = Math.max(...box.map(Math.abs))
  const position = new Int16Array(count * 3), normal = new Int8Array(count * 4), index = new Uint8Array(count * 4), weight = new Uint8Array(count * 4), paint = new Uint8Array(count * 4), matter = new Uint8Array(count * 4)
  const byte = (x = 0) => Math.round(clamp(x) * 255)
  vertices.forEach((v, i) => {
    v.p.forEach((x, k) => (position[i * 3 + k] = Math.round((x / span) * 32767)))
    v.n.forEach((x, k) => (normal[i * 4 + k] = Math.round(clamp(x, -1, 1) * 127)))
    const total = v.w.reduce((sum, [, x]) => sum + x, 0)
    let left = 255
    v.w.forEach(([b, x], k) => {
      index[i * 4 + k] = b
      weight[i * 4 + k] = k === 0 ? 0 : Math.round((x / total) * 255)
      if (k) left -= weight[i * 4 + k]
    })
    weight[i * 4] = left
    const { belly = 0, pattern = 0, accent = 0, mouth = 0, rough = 1, local } = v.paint, { fine = 0.15 + step(0.45, 0.8, belly) * 0.6 } = v.paint
    paint.set(local ? [...local.map(x => byte(x * 0.5 + 0.5)), 255] : [byte(belly), byte(pattern), byte(accent), byte(v.ao)], i * 4)
    matter.set([v.matter, byte(mouth), byte(rough / 2), byte(fine)], i * 4)
  })
  const place = (name: string): V => {
    const joint = name.replace(/[LR]$/, '') as Joint, found = s.bones.get(joint)
    if (!found) throw new Error(`give a place for the bone ${joint}`)
    return name.endsWith('R') ? [found[0], found[1], -found[2]] : found
  }
  const head: ModelHead = {
    vertices: count, triangles: triangles.length / 3, span,
    bones: BONES.flatMap(place).map(x => Math.round(x * 1e4) / 1e4), mouth: s.mouth, box: box.map(x => Math.round(x * 1e4) / 1e4),
  }
  const text = Buffer.from(JSON.stringify(head)), pad = Buffer.alloc((4 - ((text.length + 4) % 4)) % 4, ' '), size = Buffer.alloc(4)
  size.writeUInt32LE(text.length + pad.length)
  const bytes = (a: { buffer: ArrayBufferLike }) => Buffer.from(a.buffer as ArrayBuffer), even = Buffer.alloc((4 - (position.byteLength % 4)) % 4)
  return { head, data: Buffer.concat([size, text, pad, bytes(position), even, bytes(normal), bytes(index), bytes(weight), bytes(paint), bytes(matter), bytes(new Uint16Array(triangles))]) }
}
