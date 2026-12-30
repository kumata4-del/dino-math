import { add, clamp, curve, dot, lerp, mix, mul, noise, step, unit, type Knot, type Species, type V } from '../kit.ts'

/** The skull has its own space: u forward, v up, from the head joint. It is larger than life and looks a little down. */
const H = 1.0, NAPE: V = [1.3, 2.14, 0], TILT = -0.16, C = Math.cos(TILT), S = Math.sin(TILT)
const at = (u: number, v: number, z: number): V => [NAPE[0] + H * (u * C - v * S), NAPE[1] + H * (u * S + v * C), z * H]
const back = ([x, y, z]: V): V => [((x - NAPE[0]) * C + (y - NAPE[1]) * S) / H, ((y - NAPE[1]) * C - (x - NAPE[0]) * S) / H, z / H]
const skull = (rows: Knot[]): Knot[] => rows.map(([u, v, z, a, b, bone]) => { const p = at(u, v, z); return [p[0], p[1], p[2], a * H, b * H, bone] })
const big = (...r: V): V => mul(r, H)

const BODY: Knot[] = [
  [-2.55, 1.52, 0, 0.03, 0.014, 'tail5'], [-2.2, 1.45, 0, 0.115, 0.05, 'tail5'], [-1.8, 1.39, 0, 0.2, 0.09, 'tail4'], [-1.4, 1.36, 0, 0.275, 0.14, 'tail3'],
  [-0.98, 1.36, 0, 0.345, 0.205, 'tail2'], [-0.55, 1.39, 0, 0.42, 0.3, 'tail1'], [-0.08, 1.41, 0, 0.48, 0.39, 'hips'], [0.32, 1.38, 0, 0.48, 0.42, 'hips'],
  [0.66, 1.43, 0, 0.43, 0.37, 'chest'], [0.92, 1.6, 0, 0.34, 0.28, 'chest'], [1.09, 1.83, 0, 0.255, 0.21, 'neck1'], [1.2, 2.04, 0, 0.21, 0.18, 'neck2'], [1.38, 2.16, 0, 0.18, 0.165, 'head'],
]
const SPINE = curve(BODY.map(k => k.slice(0, 5) as number[]), 8)
const LENGTH = SPINE.reduce<number[]>((sum, p, i) => [...sum, i ? sum[i - 1] + Math.hypot(p[0] - SPINE[i - 1][0], p[1] - SPINE[i - 1][1]) : 0], [])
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

/** The crest: one long tube from the nose over the forehead and far behind the head. */
const CREST: Knot[] = [
  [0.68, 0.08, 0, 0.055, 0.055, 'head'], [0.48, 0.2, 0, 0.095, 0.08, 'head'], [0.2, 0.36, 0, 0.12, 0.092, 'head'], [-0.14, 0.5, 0, 0.118, 0.088, 'head'], [-0.5, 0.58, 0, 0.11, 0.084, 'head'], [-0.86, 0.57, 0, 0.108, 0.084, 'head'], [-1.12, 0.48, 0, 0.09, 0.075, 'head'],
]
const RIDGE = curve(CREST.map(k => k.slice(0, 5) as number[]), 8)

const FINGERS = [[0.85, 0.29], [0.82, 0.345], [0.84, 0.4]]

/** Parasaurolophus: a duck bill, a deep tail and the longest crest of all. */
const para: Species = s => {
  s.bone({
    hips: [-0.08, 1.36, 0], chest: [0.52, 1.4, 0], neck1: [0.9, 1.6, 0], neck2: [1.1, 1.86, 0], head: at(0, 0, 0), jaw: at(0.1, -0.1, 0),
    tail1: [-0.5, 1.35, 0], tail2: [-0.95, 1.33, 0], tail3: [-1.38, 1.34, 0], tail4: [-1.78, 1.38, 0], tail5: [-2.15, 1.43, 0],
    arm: [0.82, 1.32, 0.26], fore: [0.74, 1.0, 0.33], hand: [0.98, 0.86, 0.34],
    leg: [-0.04, 1.26, 0.22], shin: [0.27, 0.84, 0.33], foot: [-0.16, 0.42, 0.31], toe: [0.02, 0.1, 0.31],
  })
  s.focus = [[at(0, 0, 0)[0] - 0.02, at(0.7, -0.38, 0)[1], 0], [at(1.02, 0, 0)[0], at(0.2, 0.45, 0)[1], 0.24], 0.022]
  s.mouth = at(0.78, -0.16, 0)

  s.tube(BODY)
  // Skull: deep cheeks, narrow in the middle, a broad flat bill.
  s.tube(skull([
    [0.0, 0.0, 0, 0.165, 0.15, 'head'], [0.2, 0.04, 0, 0.175, 0.17, 'head'], [0.42, 0.02, 0, 0.15, 0.14, 'head'], [0.62, -0.025, 0, 0.125, 0.125, 'head'], [0.78, -0.07, 0, 0.086, 0.15, 'head'], [0.92, -0.105, 0, 0.062, 0.195, 'head'], [1.01, -0.118, 0, 0.046, 0.165, 'head'],
  ]), { k: 0.06, box: 2.5 })
  s.tube(skull([
    [0.02, -0.1, 0, 0.12, 0.14, 'jaw'], [0.2, -0.18, 0, 0.12, 0.145, 'jaw'], [0.45, -0.245, 0, 0.09, 0.118, 'jaw'], [0.68, -0.275, 0, 0.068, 0.125, 'jaw'], [0.84, -0.275, 0, 0.055, 0.16, 'jaw'], [0.93, -0.262, 0, 0.042, 0.13, 'jaw'],
  ]), { k: 0.02, box: 2.5 })
  s.tube(skull(CREST), { k: 0.06 })
  // Room between palate and tongue: skin that hangs on both is pulled into a thorn when the mouth opens.
  s.blob(at(0.6, -0.17, 0), big(0.3, 0.032, 0.13), 'head', { k: 0.01, cut: true, turn: [-9, 0, 0] })
  s.blob(at(0.6, -0.25, 0), big(0.2, 0.036, 0.07), 'jaw', { k: 0.03, turn: [-16, 0, 0] })
  // Cheeks, eye sockets, stern brows, nostrils.
  s.blob(at(0.18, -0.06, 0.115), big(0.19, 0.15, 0.07), 'head', { k: 0.06, turn: [-16, 0, 0] })
  s.blob(at(0.37, 0.075, 0.185), big(0.095, 0.062, 0.055), 'head', { k: 0.035, cut: true })
  s.blob(at(0.36, 0.15, 0.14), big(0.15, 0.034, 0.058), 'head', { k: 0.022, turn: [-24, 14, 0] })
  s.blob(at(0.5, -0.03, 0.115), big(0.14, 0.035, 0.035), 'head', { k: 0.05, turn: [-16, 0, 0] })
  const nose = back(s.hit(at(0.71, 0.0, 0.6), at(0.71, 0.0, 0)))
  s.blob(at(...nose), big(0.055, 0.024, 0.04), 'head', { k: 0.015, cut: true, turn: [-30, 0, 0] })

  // Legs: a big thigh, a lean shin, three blunt toes.
  s.tube([[-0.06, 1.36, 0.16, 0.44, 0.27, 'leg'], [0.06, 1.12, 0.29, 0.36, 0.23, 'leg'], [0.24, 0.86, 0.34, 0.21, 0.17, 'shin'], [0.05, 0.65, 0.34, 0.175, 0.145, 'shin'], [-0.13, 0.43, 0.31, 0.1, 0.09, 'foot'], [-0.06, 0.24, 0.31, 0.092, 0.092, 'foot'], [0.02, 0.11, 0.31, 0.1, 0.12, 'toe']], { k: 0.06 })
  s.blob([-0.05, 0.68, 0.34], [0.1, 0.18, 0.1], 'shin', { k: 0.07, turn: [-42, 0, 0] })
  const toes: [V, V, V][] = [[[0.04, 0.1, 0.26], [0.18, 0.1, 0.19], [0.29, 0.07, 0.15]], [[0.06, 0.11, 0.31], [0.25, 0.11, 0.32], [0.38, 0.075, 0.33]], [[0.04, 0.1, 0.37], [0.17, 0.1, 0.44], [0.27, 0.07, 0.49]]]
  for (const [a, b, c] of toes) s.tube([[...a, 0.09, 0.075, 'toe'], [...b, 0.08, 0.072, 'toe'], [...c, 0.066, 0.064, 'toe']], { k: 0.03 })

  // Slim arms held up, a hand like a mitten.
  s.tube([[0.78, 1.42, 0.24, 0.16, 0.09, 'arm'], [0.75, 1.02, 0.33, 0.085, 0.07, 'fore'], [0.95, 0.88, 0.34, 0.062, 0.056, 'hand'], [1.07, 0.84, 0.34, 0.07, 0.066, 'hand']], { k: 0.045 })
  for (const [y, z] of FINGERS) s.tube([[1.07, y, z, 0.042, 0.034, 'hand'], [1.19, y - 0.06, z * 1.04, 0.034, 0.031, 'hand']], { k: 0.012 })

  s.relief = p => 0.007 * Math.sin(p[1] * 36 + p[0] * 22 + noise(p, 0.3) * 3) * step(0.85, 1.0, p[0]) * step(2.0, 1.85, p[1]) * step(1.3, 1.45, p[1]) + (noise(p, 0.14) - 0.5) * 0.018 * step(1.2, 1.0, p[0])

  s.paint = (p, n) => {
    const { along, high, up } = where(p), [u, v, z] = back(p), zz = Math.abs(z)
    let near = Infinity, tip = 0, above = 0
    RIDGE.forEach((r, i) => { const d = Math.hypot(u - r[0], v - r[1]) / r[3]; if (d < near) (near = d), (tip = i / (RIDGE.length - 1)), (above = (v - r[1]) / r[3]) })
    const crest = step(1.35, 1.1, near) * Math.max(step(0.3, 0.4, tip), step(-0.7, -0.3, above)), face = Math.max(crest, step(0.02, 0.2, u) * step(-0.6, -0.4, v))
    const bones = s.weigh(p), share = (names: RegExp) => bones.reduce((sum, [bone, w]) => sum + (names.test(bone) ? w : 0), 0) / bones.reduce((sum, [, w]) => sum + w, 0)
    const limb = step(0.25, 0.75, share(/arm|fore|hand|leg|shin|foot|toe/)), arm = share(/arm|fore|hand/)
    const under = face * clamp(0.42 - v * 1.7 - n[1] * 0.12) + (1 - face) * clamp(0.45 - high * 0.4 - dot(n, up) * 0.2), side = under * (1 - limb) + limb * (0.38 - 0.18 * n[2] * Math.sign(p[2]) + 0.1 * noise(p, 0.2))
    const upright = n[1] * C - n[0] * S, walls = step(0.05, 0.4, Math.max(n[0] * C + n[1] * S, -n[2] * Math.sign(z))) * step(0.1, 0.16, u) * step(0.55, 0.45, u) * step(0.12, 0.1, zz) * step(-0.02, -0.05, v) * step(-0.29, -0.25, v)
    const gap = Math.max(walls, step(0.1, 0.16, u) * step(0.97, 0.9, u) * step(0.12, 0.09, zz) * Math.max(step(-0.25, -0.65, upright) * step(-0.03, -0.06, v) * step(-0.24, -0.2, v), step(0.25, 0.65, upright) * step(-0.08, -0.12, v) * step(-0.32, -0.28, v)))
    const mask = step(0.125, 0.09, Math.hypot(u > 0.37 ? u - 0.37 : (u - 0.37) * 0.4, (v - 0.085) * (u > 0.37 ? 1.25 : 1.25 + (0.37 - u) * 3))) * step(0.06, 0.1, zz)
    const bill = step(0.8, 0.84, u + 0.25 * (v + 0.1)) * step(-0.5, -0.4, v)
    const hole = step(0.055, 0.04, Math.hypot((u - nose[0]) * 0.75, (v - nose[1]) * 1.3, zz - nose[2]))
    const stripes = Math.sin(along * 62 + high * 0.9 + (noise(p, 0.4) - 0.5) * 4) * 0.5 + 0.5, bands = Math.sin(tip * 34 + 1) * 0.5 + 0.5
    return {
      belly: side,
      pattern: Math.max(mask, bill, hole, crest * step(0.3, 0.7, bands) * step(0.2, 0.3, tip), step(0.4, 0.6, share(/hand/)), (1 - face) * (1 - arm) * stripes * step(0.66, 0.45, side) * step(0.25, 0.45, p[1])),
      accent: crest * (1 - step(0.3, 0.7, bands) * step(0.2, 0.3, tip)) * (1 - Math.max(mask, bill, hole)),
      mouth: gap,
      rough: (1.15 - face * 0.4) * (1 - bill * 0.75),
      fine: clamp(0.12 + step(0.5, 0.85, side) * 0.6 + face * 0.6 + bill + step(0.5, 0.2, p[1]) * 0.3),
    }
  }

  // Blunt hooves on toes and fingers.
  for (const [, b, c] of toes) {
    const out = (c[2] - b[2]) * 0.6
    s.spike([[c[0], 0.07, c[2]], [c[0] + 0.08, 0.056, c[2] + out], [c[0] + 0.14, 0.032, c[2] + out * 1.6]], 0.052, 'toe', { blunt: 0.45 })
  }
  for (const [y, z] of FINGERS) s.spike([[1.18, y - 0.052, z * 1.04], [1.225, y - 0.08, z * 1.05], [1.25, y - 0.12, z * 1.05]], 0.03, 'hand', { blunt: 0.3 })

  // A scalloped skin frill from the nape to the end of the tail, as real duck bills had.
  const frill = (t: number): [V, V] => {
    const l = LENGTH.at(-1)! * (0.02 + t * 0.87), i = LENGTH.findIndex(x => x > l) - 1, [a, b] = [i, i + 1].map(j => SPINE[j]), f = (l - LENGTH[i]) / (LENGTH[i + 1] - LENGTH[i])
    const rise = (j: number): V => { const [c, d] = [SPINE[Math.max(0, j - 7)], SPINE[Math.min(SPINE.length - 1, j + 7)]]; return unit([c[1] - d[1], d[0] - c[0], 0]) }, up = unit(mix(rise(i), rise(i + 1), f))
    return [add([lerp(a[0], b[0], f), lerp(a[1], b[1], f), 0], mul(up, lerp(a[3], b[3], f) - 0.02)), up]
  }
  const waves = 26, high = (t: number) => 0.03 + step(0, 0.12, t) * step(1, 0.9, t) * (0.065 + 0.03 * Math.abs(Math.sin(t * waves * Math.PI)))
  s.sheet((t, v) => { const [root, up] = frill(t); return add(root, add(mul(up, v * high(t)), [-0.05 * v * v, 0, 0])) }, (t, v) => 0.03 * (1 - v ** 2.5) * step(-0.05, 0.08, t) * step(1.05, 0.95, t), t => s.weigh(frill(t)[0]), { nu: 130, nv: 3, paint: () => ({ accent: 1, belly: 0.3, fine: 0.8, rough: 0.7 }) })
  s.eye(at(0.38, 0.082, 0.092), 0.08 * H, [0.45, 0.02, 1])
}
export default para
