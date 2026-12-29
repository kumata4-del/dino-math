import { add, clamp, cross, dot, HORN, len, lerp, mul, noise, SKIN, step, sub, unit, type Joint, type Paint, type Sculpt, type Species, type V } from '../kit.ts'

type Coat = (row: number, p: V) => Paint
/** Adds a hard part with smooth normals that point away from `middle`. */
function solid(s: Sculpt, middle: V, rows: V[][], tip: V[], triangles: number[], weights: [Joint, number][], paint: Coat, matter = HORN, mirror = true): void {
  const positions = [...rows.flat(), ...tip], normals = positions.map((): V => [0, 0, 0])
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = triangles.slice(i, i + 3), n = cross(sub(positions[b], positions[a]), sub(positions[c], positions[a]))
    for (const v of [a, b, c]) normals[v] = add(normals[v], n)
  }
  const out = Math.sign(normals.reduce((sum, n, i) => sum + dot(n, sub(positions[i], middle)), 0))
  s.hard.push({ positions, normals: normals.map(n => (len(n) ? unit(mul(n, out)) : [0, 1, 0])), triangles, matter, mirror, weights: positions.map(() => weights), paint: (i, p) => paint(Math.floor(i / rows[0].length), p) })
}

/** A lump of bone: rings of points from the root to the tip, closed at the tip. */
export function bone(s: Sculpt, middle: V, rows: V[][], weights: [Joint, number][], paint: Coat, matter = HORN, mirror = true): void {
  const sides = rows[0].length, tip = sides * rows.length, triangles: number[] = []
  for (let i = 1; i <= rows.length; i++) for (let j = 0; j < sides; j++) {
    const a = (i - 1) * sides + j, b = (i - 1) * sides + ((j + 1) % sides)
    if (i === rows.length) triangles.push(a, b, tip)
    else triangles.push(a, b, a + sides, b, b + sides, a + sides)
  }
  solid(s, middle, rows, [mul(rows.at(-1)!.reduce(add), 1 / sides)], triangles, weights, paint, matter, mirror)
}

/** A keeled plate of armour: an oval root and a ridge that rises towards the tail. A small `ridge` makes it a spike. */
export function scute(s: Sculpt, at: V, long: number, wide: number, high: number, { ridge = 0.5, back = 0.35, out = s.normal(at), sides = long < 0.07 ? 7 : 10 }: { ridge?: number; back?: number; out?: V; sides?: number } = {}): void {
  const n = unit(out), along = unit(sub([-1, 0, 0], mul(n, -n[0]))), side = cross(n, along)
  const rows = [0, 0.1, 0.35, 0.68, 1].map(t => Array.from({ length: sides }, (_, j): V => {
    const a = (j / sides) * Math.PI * 2, h = t ? lerp(0.05, 1, t) * (1 + 0.18 * t * Math.cos(a) * (ridge > 0.2 ? 1 : 0)) : -0.15
    return add(at, add(add(mul(along, Math.cos(a) * long * lerp(1, ridge, t ** 0.9) + back * long * h), mul(side, Math.sin(a) * wide * lerp(1, 0.09, t ** 0.6))), mul(n, high * h)))
  }))
  bone(s, at, rows, s.weigh(at), row => ({ belly: [0, 0.12, 0.35, 0.65, 0.9, 1][row], rough: 0.3 }))
}

/** A beak of horn around the tip of a jaw. Degrees seen from `middle`: `turn` to the side, `edge` where the beak bites, `end` where it stops in front and at the side. */
export function beak(s: Sculpt, middle: V, turn: number, edge: number, end: [number, number], joint: Joint): void {
  const nu = 28, nv = 11, triangles: number[] = []
  const rows = Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu + 1 }, (_, i): V => {
    const u = (i / nu) * 2 - 1, v = j / nv, a = (u * turn * Math.PI) / 180, b = (lerp(edge + Math.sign(edge) * 14, lerp(end[0], end[1], Math.abs(u) ** 1.5), v) * Math.PI) / 180
    const way: V = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)], inside = (far: number) => s.distance(add(middle, mul(way, far))) < -0.012
    let far = 0
    while (inside(far)) far += 0.01
    for (let size = 0.005; size > 1e-6; size /= 2) far += inside(far) ? size : -size
    // All borders lie a little under the skin.
    return add(middle, mul(way, far + 0.05 * step(1, 0.8, Math.abs(u)) * step(0, 0.15, v) * step(1, 0.35, v)))
  }))
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + nu + 1
    triangles.push(a, a + 1, b, a + 1, b + 1, b)
  }
  solid(s, middle, rows, [], triangles, [[joint, 1]], row => ({ belly: 0.42 - (0.4 * row) / nv, rough: 0.3 }), HORN, false)
}

/** Ankylosaurus: a living tank. Low and wide, plated from nose to tail, with a hammer of bone at the end. */
const ankylo: Species = s => {
  s.bone({
    hips: [-0.55, 0.92, 0], chest: [0.45, 0.92, 0], neck1: [1.0, 0.9, 0], neck2: [1.18, 0.92, 0], head: [1.38, 0.96, 0], jaw: [1.52, 0.78, 0],
    tail1: [-1.05, 0.9, 0], tail2: [-1.35, 0.84, 0], tail3: [-1.6, 0.81, 0], tail4: [-1.82, 0.82, 0], tail5: [-2.02, 0.84, 0],
    arm: [0.7, 0.76, 0.56], fore: [0.5, 0.48, 0.68], hand: [0.7, 0.2, 0.67],
    leg: [-0.64, 0.8, 0.54], shin: [-0.4, 0.5, 0.66], foot: [-0.66, 0.22, 0.65], toe: [-0.56, 0.1, 0.65],
  })
  s.focus = [[1.5, 0.45, 0], [2.45, 1.35, 0.5], 0.025]
  s.mouth = [2.1, 0.72, 0]
  s.budget = 5500

  // Tail, body and neck in one line: flat and very broad.
  s.tube([
    [-2.3, 0.86, 0, 0.12, 0.12, 'tail5'], [-2.02, 0.84, 0, 0.115, 0.13, 'tail5'], [-1.8, 0.82, 0, 0.14, 0.17, 'tail4'], [-1.55, 0.82, 0, 0.19, 0.25, 'tail3'], [-1.3, 0.85, 0, 0.27, 0.38, 'tail2'],
    [-1.0, 0.9, 0, 0.39, 0.58, 'tail1'], [-0.6, 0.92, 0, 0.52, 0.8, 'hips'], [-0.1, 0.93, 0, 0.58, 0.92, 'hips'], [0.4, 0.91, 0, 0.55, 0.88, 'chest'],
    [0.8, 0.88, 0, 0.47, 0.69, 'chest'], [1.05, 0.88, 0, 0.37, 0.5, 'neck1'], [1.25, 0.91, 0, 0.31, 0.4, 'neck2'], [1.45, 0.96, 0, 0.27, 0.34, 'head'],
  ], { box: 2.5, k: 0.2 })
  // The rim of the shell, where the side spikes stand.
  s.tube([[0.98, 0.95, 0.46, 0.09, 0.1, 'chest'], [0.7, 0.93, 0.72, 0.13, 0.12, 'chest'], [0.3, 0.92, 0.88, 0.14, 0.12, 'chest'], [-0.2, 0.92, 0.9, 0.14, 0.12, 'hips'], [-0.65, 0.92, 0.76, 0.13, 0.12, 'hips'], [-1.05, 0.9, 0.52, 0.1, 0.1, 'tail1']], { k: 0.1 })

  // Skull: a short broad wedge.
  s.tube([[1.4, 1.0, 0, 0.31, 0.44, 'head'], [1.6, 1.04, 0, 0.33, 0.52, 'head'], [1.8, 1.02, 0, 0.29, 0.45, 'head'], [2.02, 0.95, 0, 0.22, 0.32, 'head'], [2.2, 0.895, 0, 0.16, 0.22, 'head'], [2.31, 0.86, 0, 0.1, 0.145, 'head'], [2.36, 0.835, 0, 0.06, 0.09, 'head']], { k: 0.06, box: 3.4 })
  s.tube([[1.44, 0.68, 0, 0.14, 0.38, 'jaw'], [1.65, 0.6, 0, 0.125, 0.35, 'jaw'], [1.88, 0.56, 0, 0.105, 0.265, 'jaw'], [2.1, 0.57, 0, 0.09, 0.19, 'jaw'], [2.2, 0.585, 0, 0.065, 0.13, 'jaw']], { k: 0.02, box: 2.8 })
  s.blob([1.86, 0.68, 0], [0.22, 0.035, 0.12], 'jaw', { k: 0.03, turn: [-4, 0, 0] })
  // Cheeks, eye sockets, heavy brows, nostrils.
  s.blob([1.58, 0.85, 0.42], [0.17, 0.18, 0.12], 'head', { k: 0.07 })
  s.blob([1.87, 1.09, 0.45], [0.12, 0.08, 0.09], 'head', { k: 0.035, cut: true })
  s.blob([1.87, 1.185, 0.4], [0.2, 0.055, 0.1], 'head', { k: 0.025, turn: [-25, 20, 0] })
  s.blob([2.17, 1.01, 0.12], [0.09, 0.05, 0.08], 'head', { k: 0.05 })
  s.blob([2.225, 1.025, 0.15], [0.032, 0.028, 0.04], 'head', { k: 0.015, cut: true })

  // Short pillars of legs with stubby toes.
  s.tube([[-0.64, 0.82, 0.54, 0.36, 0.28, 'leg'], [-0.46, 0.55, 0.64, 0.27, 0.215, 'leg']], { k: 0.1 })
  s.tube([[-0.47, 0.5, 0.64, 0.22, 0.2, 'shin'], [-0.52, 0.38, 0.66, 0.2, 0.18, 'shin'], [-0.64, 0.22, 0.65, 0.165, 0.165, 'foot'], [-0.56, 0.13, 0.65, 0.13, 0.2, 'toe']], { k: 0.1 })
  s.tube([[0.7, 0.8, 0.56, 0.3, 0.24, 'arm'], [0.57, 0.53, 0.65, 0.225, 0.2, 'arm']], { k: 0.1 })
  s.tube([[0.57, 0.49, 0.65, 0.2, 0.185, 'fore'], [0.6, 0.36, 0.67, 0.17, 0.165, 'fore'], [0.69, 0.21, 0.67, 0.15, 0.155, 'hand'], [0.74, 0.13, 0.67, 0.13, 0.19, 'hand']], { k: 0.1 })
  const claws: [V, V, Joint][] = []
  for (const [x, z, joint] of [[-0.48, 0.65, 'toe'], [0.8, 0.67, 'hand']] as const) for (const turn of [-0.6, 0, 0.6]) {
    const way: V = [Math.cos(turn), 0, Math.sin(turn)], root: V = [x - 0.06, 0.12, z + turn * 0.18], tip = add(root, mul(way, 0.16))
    s.tube([[...root, 0.11, 0.09, joint], [tip[0], 0.095, tip[2], 0.085, 0.08, joint]], { k: 0.03 })
    claws.push([tip, way, joint])
  }

  // The shell is built of bands that run across the back.
  const shell = (p: V) => step(0.86, 1.06, p[1]) * step(-1.9, -1.3, p[0]) * step(1.3, 1.0, p[0])
  s.relief = p => 0.024 * Math.cos((p[0] + 0.02) * 2 * Math.PI / 0.3) * shell(p) + (noise(p, 0.13) - 0.5) * 0.024 * step(0.9, 0.75, p[1])

  s.paint = (p, n) => {
    const [x, y, z] = p, side = Math.abs(z), head = step(1.3, 1.42, x)
    const limb = step(0.7, 0.55, y) * step(0.34, 0.46, side) * step(1.2, 1, x)
    const under = clamp(0.5 - (y - 0.86) * 0.9 - n[1] * 0.3), belly = under * (1 - limb) + limb * (0.45 + 0.1 * noise(p, 0.2))
    const wave = Math.cos((x - 0.13) * 2 * Math.PI / 0.6 + (noise(p, 0.4) - 0.5) * 1.6), wild = (noise(p, 0.13) - 0.5) * 0.3
    const plates = 0.5 + (y - 0.96) * 0.95 + wave * 0.42 + wild - step(0.75, 0.5, y) * 0.35, legs = 0.5 + 0.5 * Math.sin(y * 21 + x * 5 + noise(p, 0.3) * 4) + wild - 0.12
    const eye = Math.hypot(x - 1.88, (y - 1.09) * 1.25), gap = step(1.5, 1.56, x) * step(0.36, 0.33, side) * step(0.58, 0.62, y) * step(0.82, 0.8, y) * Math.max(step(0.5, 0.9, Math.abs(n[1])), step(0.03, -0.01, side - lerp(0.27, 0.14, (x - 1.75) / 0.4)))
    const mask = step(0.02, -0.02, Math.abs(y - 1.01 + (x - 1.85) * 0.3) - 0.17 * (1 - ((x - 1.86) / 0.36) ** 2))
    return {
      belly: lerp(belly, 0.42 + step(0.82, 0.68, y) * 0.5, head),
      pattern: Math.max(clamp(lerp(plates, legs, limb)) * (1 - head) * step(0.1, 0.2, y), head * step(0.19, 0.15, eye), head * clamp(0.5 + (y - 1.14) * 6 + wild)),
      accent: Math.max(head * mask * step(0.16, 0.2, eye), step(-1.68, -1.76, x), (1 - head) * step(0.1, 0.06, Math.abs(y - 0.92)) * step(0.4, 0.55, side) * step(-1.3, -1.1, x)),
      mouth: gap,
      rough: 1.3 - head * 0.4,
      fine: clamp(0.05 + step(0.5, 0.85, belly) * 0.6 + head * 0.45 + limb * 0.3),
    }
  }

  // Armour: rows of keeled plates of different sizes, a fence of spikes along the sides.
  const top = (x: number, z: number) => s.hit([x, 3, z], [x, 0, z]), flank = (x: number, y = 0.94) => s.hit([x, y, 3], [x, y, 0])
  for (let i = 0; i < 7; i++) {
    const x = 0.86 - i * 0.3, w = flank(x)[2], size = 1 - Math.abs(i - 2.6) * 0.08
    for (const [share, r, h, dx] of [[0.16, 0.13, 0.17, 0], [0.5, 0.17, 0.25, 0.02], [0.78, 0.1, 0.12, -0.14], [0.33, 0.06, 0.05, -0.15]]) scute(s, top(x + dx, w * share), r * size, r * 0.72 * size, h * size)
    scute(s, flank(x - 0.05), 0.17 * size, 0.085 * size, [0.46, 0.56, 0.5, 0.43, 0.38, 0.34, 0.3][i], { ridge: 0.05, back: 0.6, out: [0, 0.55, 1] })
  }
  for (let i = 0; i < 4; i++) {
    const x = -1.22 - i * 0.19, w = flank(x, 0.84)[2]
    scute(s, top(x, w * 0.4), 0.1 - i * 0.008, 0.065 - i * 0.005, 0.15 - i * 0.015)
    scute(s, flank(x, 0.84), 0.11 - i * 0.01, 0.06 - i * 0.005, 0.26 - i * 0.03, { ridge: 0.05, back: 0.6, out: [0, 0.55, 1] })
  }
  // Collar on the neck.
  for (const [z, r, h] of [[0.13, 0.12, 0.15], [0.36, 0.12, 0.19]]) scute(s, top(1.14, z), r, r * 0.8, h)

  // The hammer: two great lobes and a smaller pair behind them, studded like a mace.
  const lobe = (at: V, r: V, sides: number) => bone(s, at, Array.from({ length: 10 }, (_, i) => Array.from({ length: sides }, (_, j): V => {
    const b = 0.02 + (i / 9.4) * Math.PI, a = (j / sides) * Math.PI * 2, rise = Math.cos(b)
    const q: V = [Math.sin(b) * Math.cos(a) * r[0], Math.sign(rise) * Math.abs(rise) ** 1.3 * r[1], Math.sin(b) * Math.sin(a) * r[2]]
    return add(at, mul(q, 0.8 + 0.4 * noise(add(at, q), 0.15)))
  })), [['tail5', 1]], () => ({ belly: 0.12, rough: 2, fine: 0 }), SKIN)
  lobe([-2.3, 0.88, 0.3], [0.41, 0.31, 0.41], 22)
  lobe([-2.62, 0.88, 0.13], [0.21, 0.21, 0.21], 14)
  for (const [turn, high] of [[-42, 0.17], [-2, 0.25], [38, 0.23], [80, 0.17]]) {
    const a = (turn * Math.PI) / 180, way: V = [-Math.sin(a), 0, Math.cos(a)]
    scute(s, add([-2.3, 0.88, 0.3], mul(way, 0.36)), 0.12, 0.1, high, { ridge: 0.12, back: 0, out: way })
  }
  for (const [x, z, r, h] of [[-2.12, 0.2, 0.09, 0.1], [-2.37, 0.25, 0.13, 0.16], [-2.21, 0.48, 0.09, 0.11], [-2.52, 0.46, 0.08, 0.1]]) scute(s, [x, 0.88 + 0.27 * (1 - ((x + 2.3) ** 2 + (z - 0.3) ** 2) / 0.22), z], r, r * 0.8, h, { out: [(x + 2.3) * 1.5, 1, (z - 0.3) * 1.5] })

  // Four horns at the back corners of the head, armour on the skull.
  scute(s, [1.5, 1.24, 0.38], 0.19, 0.135, 0.58, { ridge: 0.05, back: 0.5, out: [-0.35, 0.75, 0.62] })
  scute(s, [1.55, 0.78, 0.46], 0.14, 0.1, 0.38, { ridge: 0.05, back: 0.5, out: [-0.2, -0.45, 1] })
  for (const [x, z, r, h] of [[1.7, 0.37, 0.11, 0.09], [1.62, 0.13, 0.12, 0.06], [1.83, 0.13, 0.1, 0.05], [2.0, 0.09, 0.075, 0.04]]) scute(s, top(x, z), r, r * 0.85, h, { sides: 8, ridge: 0.7, back: 0.1 })
  scute(s, top(1.9, 0.43), 0.17, 0.075, 0.12, { ridge: 0.6, back: 0.15 })
  beak(s, [2.1, 0.86, 0], 85, -40, [40, -22], 'head')
  beak(s, [2.0, 0.57, 0], 78, 40, [-40, 10], 'jaw')

  for (const [tip, way, joint] of claws) s.spike([add(tip, mul(way, 0.01)), add(add(tip, mul(way, 0.09)), [0, -0.005, 0]), add([tip[0], 0.02, tip[2]], mul(way, 0.14))], 0.07, joint, { blunt: 0.45 })
  s.eye([1.885, 1.09, 0.38], 0.09, [0.5, -0.02, 1])
}
export default ankylo
