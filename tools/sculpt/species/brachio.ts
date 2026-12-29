import { add, clamp, curve, dot, mul, noise, step, TOOTH, unit, type Knot, type Species, type V } from '../kit.ts'

/** The skull has its own space: u forward, v up, from the head joint. It is larger than life and looks a little down. */
const H = 0.93, NAPE: V = [1.2, 2.93, 0], TILT = -0.15, C = Math.cos(TILT), S = Math.sin(TILT)
const at = (u: number, v: number, z: number): V => [NAPE[0] + H * (u * C - v * S), NAPE[1] + H * (u * S + v * C), z * H]
const back = ([x, y, z]: V): V => [((x - NAPE[0]) * C + (y - NAPE[1]) * S) / H, ((y - NAPE[1]) * C - (x - NAPE[0]) * S) / H, z / H]
const skull = (rows: Knot[]): Knot[] => rows.map(([u, v, z, a, b, bone]) => { const p = at(u, v, z); return [p[0], p[1], p[2], a * H, b * H, bone] })
const big = (...r: V): V => mul(r, H)

const BODY: Knot[] = [
  [-2.45, 1.06, 0, 0.014, 0.014, 'tail5'], [-2.2, 0.95, 0, 0.055, 0.05, 'tail5'], [-1.9, 0.91, 0, 0.115, 0.1, 'tail4'], [-1.6, 0.94, 0, 0.185, 0.16, 'tail3'],
  [-1.32, 1.02, 0, 0.26, 0.23, 'tail2'], [-1.06, 1.12, 0, 0.345, 0.315, 'tail1'], [-0.75, 1.2, 0, 0.42, 0.4, 'hips'], [-0.35, 1.28, 0, 0.49, 0.48, 'hips'],
  [0.05, 1.43, 0, 0.5, 0.45, 'chest'], [0.35, 1.68, 0, 0.4, 0.34, 'chest'], [0.56, 1.96, 0, 0.29, 0.245, 'neck1'], [0.72, 2.27, 0, 0.215, 0.19, 'neck1'], [0.86, 2.57, 0, 0.175, 0.16, 'neck2'], [1.03, 2.82, 0, 0.168, 0.158, 'neck2'], [1.28, 2.95, 0, 0.15, 0.15, 'head'],
]
const SPINE = curve(BODY.map(k => k.slice(0, 5) as number[]), 8)
/** Where a place is on the animal: `along` from tail (0) to head (1), `high` from belly (-1) to back (1), and which way the back is. */
const where = (p: V) => {
  let best = Infinity, along = 0, high = 0, up: V = [0, 1, 0]
  for (let i = 1; i < SPINE.length; i++) {
    const a = SPINE[i - 1], b = SPINE[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (l * l))
    const d = Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t) / a[3]
    if (d < best) (best = d), (along = (i - 1 + t) / (SPINE.length - 1)), (up = [-dy / l, dx / l, 0]), (high = dot([p[0] - a[0], p[1] - a[1], 0], up) / a[3])
  }
  return { along, high, up }
}
/** Giraffe patches: 0 on the seams between them, growing towards the middle of a patch. */
const patches = (p: V, size: number) => {
  const q = mul(p, 1 / size), c = q.map(Math.floor)
  let a = 9, b = 9
  for (let i = 0; i < 27; i++) {
    const g: V = [c[0] + (i % 3) - 1, c[1] + (Math.floor(i / 3) % 3) - 1, c[2] + Math.floor(i / 9) - 1]
    const d = Math.hypot(...g.map((x, k) => x + 0.12 + 0.76 * noise(add(g, [k * 31, k * 17, k * 7])) - q[k]))
    if (d < a) (b = a), (a = d)
    else if (d < b) b = d
  }
  return b - a
}

/** Brachiosaurus: a giant with front legs longer than the hind ones, a proud neck and a crest on the forehead. */
const brachio: Species = s => {
  s.bone({
    hips: [-0.52, 1.26, 0], chest: [0.02, 1.4, 0], neck1: [0.42, 1.74, 0], neck2: [0.74, 2.33, 0], head: at(0, 0, 0), jaw: at(0.1, -0.12, 0),
    tail1: [-1.12, 1.1, 0], tail2: [-1.4, 1.0, 0], tail3: [-1.68, 0.93, 0], tail4: [-1.95, 0.91, 0], tail5: [-2.2, 0.95, 0],
    // Elbows sit at the back of the leg and knees at the front: that gives the legs the length to keep standing when the body rises.
    arm: [0.18, 1.3, 0.3], fore: [-0.12, 0.8, 0.41], hand: [0.2, 0.27, 0.41],
    leg: [-0.84, 1.12, 0.24], shin: [-0.57, 0.67, 0.35], foot: [-0.86, 0.27, 0.35], toe: [-0.8, 0.1, 0.35],
  })
  s.focus = [[NAPE[0] - 0.04, NAPE[1] - 0.48, 0], [at(1.04, 0, 0)[0], at(0.3, 0.45, 0)[1], 0.24], 0.022]
  s.mouth = at(0.7, -0.2, 0)

  s.tube(BODY)
  // Skull: a tall round back of the head, a broad flat muzzle.
  s.tube(skull([
    [0.0, 0.0, 0, 0.165, 0.16, 'head'], [0.2, 0.035, 0, 0.185, 0.19, 'head'], [0.42, 0.01, 0, 0.165, 0.175, 'head'], [0.62, -0.025, 0, 0.133, 0.165, 'head'], [0.77, -0.035, 0, 0.134, 0.178, 'head'], [0.87, -0.05, 0, 0.105, 0.15, 'head'],
  ]), { k: 0.06, box: 2.6 })
  s.tube(skull([
    [0.02, -0.12, 0, 0.12, 0.15, 'jaw'], [0.2, -0.21, 0, 0.105, 0.155, 'jaw'], [0.45, -0.28, 0, 0.088, 0.145, 'jaw'], [0.68, -0.31, 0, 0.082, 0.152, 'jaw'], [0.81, -0.305, 0, 0.062, 0.122, 'jaw'],
  ]), { k: 0.02, box: 2.6 })
  s.blob(at(0.52, -0.24, 0), big(0.24, 0.036, 0.085), 'jaw', { k: 0.03, turn: [-12, 0, 0] })
  // The famous crest over the eyes, with the nostrils in front of it.
  s.tube(skull([[0.06, 0.14, 0, 0.08, 0.075, 'head'], [0.22, 0.26, 0, 0.11, 0.1, 'head'], [0.4, 0.29, 0, 0.12, 0.105, 'head'], [0.55, 0.2, 0, 0.1, 0.09, 'head'], [0.68, 0.075, 0, 0.065, 0.06, 'head'], [0.8, 0.04, 0, 0.05, 0.05, 'head']]), { k: 0.07 })
  const nose = back(s.hit(at(0.57, 0.2, 0.5), at(0.57, 0.2, 0)))
  s.blob(at(...nose), big(0.062, 0.034, 0.045), 'head', { k: 0.02, cut: true, turn: [-62, 0, 0] })
  // Cheeks, eye sockets, stern brows, lips.
  s.blob(at(0.16, -0.06, 0.12), big(0.13, 0.15, 0.075), 'head', { k: 0.06 })
  s.blob(at(0.3, 0.2, 0.1), big(0.15, 0.08, 0.06), 'head', { k: 0.07 })
  s.blob(at(0.35, 0.075, 0.2), big(0.095, 0.065, 0.055), 'head', { k: 0.035, cut: true })
  s.blob(at(0.35, 0.155, 0.157), big(0.15, 0.036, 0.06), 'head', { k: 0.026, turn: [-24, 14, 0] })
  s.blob(at(0.44, -0.03, 0.15), big(0.13, 0.035, 0.035), 'head', { k: 0.05, turn: [-14, 0, 0] })

  // Pillars: the front legs longer, all with a wide flat elephant foot.
  s.tube([[0.12, 1.48, 0.24, 0.3, 0.18, 'arm'], [0.08, 1.16, 0.35, 0.24, 0.17, 'arm'], [0.01, 0.82, 0.4, 0.175, 0.15, 'fore'], [0.11, 0.54, 0.41, 0.145, 0.13, 'fore'], [0.18, 0.28, 0.41, 0.13, 0.13, 'hand'], [0.21, 0.08, 0.41, 0.165, 0.16, 'hand']], { k: 0.07 })
  s.tube([[-0.84, 1.2, 0.18, 0.37, 0.23, 'leg'], [-0.78, 0.95, 0.31, 0.29, 0.2, 'leg'], [-0.66, 0.68, 0.36, 0.195, 0.165, 'shin'], [-0.78, 0.45, 0.355, 0.155, 0.14, 'shin'], [-0.86, 0.26, 0.355, 0.14, 0.135, 'foot'], [-0.8, 0.08, 0.36, 0.18, 0.165, 'toe']], { k: 0.06 })
  s.blob([0.14, 1.42, 0.36], [0.2, 0.26, 0.11], 'arm', { k: 0.1, turn: [-12, 0, 0] })
  s.blob([-0.02, 0.94, 0.45], [0.13, 0.22, 0.09], 'arm', { k: 0.07, turn: [6, 0, 0] })
  s.blob([-0.85, 0.54, 0.38], [0.11, 0.18, 0.11], 'shin', { k: 0.07, turn: [-22, 0, 0] })
  s.blob([0, -60, 0], [60, 60, 60], 'hips', { k: 0.05, cut: true })

  s.relief = p => {
    const { along, high } = where(p), throat = step(1.75, 1.95, p[1]) * step(2.72, 2.6, p[1]) * step(0.4, -0.5, high)
    const joints = Math.max(step(0.2, 0, Math.abs(p[1] - 0.7)), step(0.14, 0, Math.abs(p[1] - 0.25))) * step(0.22, 0.3, p[2])
    return throat * 0.007 * Math.sin(p[1] * 36 + p[0] * 14 + noise(p, 0.3) * 3)
      + joints * 0.008 * Math.sin(p[1] * 62 + noise(p, 0.15) * 5)
      + (noise(p, 0.16) - 0.5) * 0.024 * step(0.75, 0.6, along)
  }

  s.paint = (p, n) => {
    const { along, high, up } = where(p), [u, v, z] = back(p), zz = Math.abs(z), face = step(0.02, 0.2, u) * step(-0.6, -0.4, v)
    const bones = s.weigh(p), share = (names: RegExp) => bones.reduce((sum, [bone, w]) => sum + (names.test(bone) ? w : 0), 0) / bones.reduce((sum, [, w]) => sum + w, 0)
    const limb = step(0.25, 0.75, share(/arm|fore|hand|leg|shin|foot|toe/))
    const under = face * clamp(0.42 - v * 1.5 - n[1] * 0.12) + (1 - face) * clamp(0.45 - high * 0.4 - dot(n, up) * 0.2), side = under * (1 - limb) + limb * (0.36 - 0.16 * n[2] * Math.sign(p[2]) + 0.1 * noise(p, 0.2))
    const upright = n[1] * C - n[0] * S, walls = step(0.05, 0.4, Math.max(n[0] * C + n[1] * S, -n[2] * Math.sign(z))) * step(0.1, 0.16, u) * step(0.55, 0.45, u) * step(0.14, 0.12, zz) * step(-0.05, -0.08, v) * step(-0.3, -0.26, v), gap = Math.max(walls, step(0.1, 0.16, u) * step(0.9, 0.84, u) * step(0.148, 0.112, zz) * Math.max(step(-0.25, -0.65, upright) * step(-0.05, -0.08, v) * step(-0.24, -0.2, v), step(0.25, 0.65, upright) * step(-0.1, -0.13, v) * step(-0.34, -0.3, v)))
    // A dark mask runs from the eye to the nape.
    const mask = step(0.125, 0.09, Math.hypot(u > 0.37 ? u - 0.37 : (u - 0.37) * 0.32, (v - 0.085) * (u > 0.37 ? 1.25 : 1.25 + (0.37 - u) * 3))) * step(0.08, 0.12, zz)
    const crest = step(0.13, 0.18, v + 0.1 * step(0.45, 0.8, u)) * step(-0.02, 0.1, u) * step(0.92, 0.8, u)
    const hole = step(0.075, 0.055, Math.hypot((u - nose[0]) * 1.2, v - nose[1], zz - nose[2]))
    return {
      belly: side,
      pattern: Math.max(mask, hole, (1 - face) * clamp(0.5 + (patches(p, 0.24 + 0.14 * step(0.8, 0.6, along)) - 0.14) * 3) * step(0.6, 0.45, side) * step(0.28, 0.5, p[1])),
      accent: Math.max(crest * (1 - hole), 0.95 * (1 - face) * step(0.6, 0.72, along) * step(0.86, 0.95, high)),
      mouth: gap,
      rough: 1.15 - face * 0.35,
      fine: clamp(0.1 + step(0.5, 0.85, side) * 0.6 + step(0.72, 0.9, along) * 0.3 + face * 0.4 + step(0.5, 0.2, p[1]) * 0.3),
    }
  }

  // Small peg teeth, a comb of spines from the nape to the tail, toenails, eyes.
  const side = Array.from({ length: 8 }, (_, i): V => { const u = 0.4 + i * 0.052; return [u, -0.09, back(s.hit(at(u, -0.09, 0.6), at(u, -0.09, 0)))[2] - 0.034] })
  const front = [0.108, 0.066, 0.022].map((z): V => [back(s.hit(at(1.4, -0.09, z), at(0, -0.09, z)))[0] - 0.062, -0.09, z])
  for (const [u, , z] of [...side, ...front]) s.spike([at(u, -0.11, z), at(u, -0.172, z)], 0.025 * H, 'head', { matter: TOOTH, sides: 6, steps: 3, flat: 0.8, blunt: 0.55 })
  for (let i = 0; i < 30; i++) {
    const k = Math.round(8 + i * 3.35), [a, b] = [SPINE[k - 1], SPINE[k + 1]], along = unit([b[0] - a[0], b[1] - a[1], 0]), up: V = [-along[1], along[0], 0], mid: V = [SPINE[k][0], SPINE[k][1], 0]
    const root = s.hit(add(mid, up), mid), size = 0.05 + 0.05 * Math.sin((i / 29) * Math.PI) + 0.018 * (i % 2)
    s.spike([add(root, mul(up, -0.03)), add(root, mul(up, size * 0.6)), add(root, add(mul(up, size), mul(along, -size * 0.55)))], size * 0.5, 'hips', { sides: 8, steps: 4, flat: 0.5, mirror: false, power: 1.2 })
    const w = s.weigh(root), spine = s.hard.at(-1)!
    spine.weights = spine.positions.map(() => w.map(x => [...x]))
  }
  for (const [x, z, bone, turns] of [[0.21, 0.41, 'hand', [-42, 0, 42]], [-0.8, 0.36, 'toe', [-42, 0, 42]]] as const) for (const turn of turns) {
    const a = (turn * Math.PI) / 180, out: V = [Math.cos(a), 0, Math.sin(a)], root = s.hit([x + out[0] * 0.3, 0.07, z + out[2] * 0.3], [x, 0.07, z])
    s.spike([add(root, add(mul(out, -0.03), [0, 0.03, 0])), add(root, add(mul(out, 0.03), [0, 0.0, 0])), add(root, add(mul(out, 0.055), [0, -0.05, 0]))], 0.05, bone, { flat: 0.75, blunt: 0.35 })
  }
  s.eye(at(0.365, 0.085, 0.11), 0.082 * H, [0.45, 0.02, 1])
}
export default brachio
