import { add, clamp, curve, lerp, mix, noise, step, type Joint, type Knot, type Sculpt, type Species, type V } from '../kit.ts'

/** The head is drawn larger than life: this moves a place on the skull away from the neck. */
const H = 1.14, X = (x: number) => 1.42 + (x - 1.48) * H, Y = (y: number) => 1.55 + (y - 1.55) * H
const skull = (rows: Knot[]): Knot[] => rows.map(([x, y, z, a, b, bone]) => [X(x), Y(y), z * H, a * H, b * H, bone])
const at = (x: number, y: number, z: number): V => [X(x), Y(y), z * H]
const big = (...r: V): V => [r[0] * H, r[1] * H, r[2] * H]

const spot = (line: number[][], t: number): V => {
  const x = clamp(t) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(x))
  return mix(line[i] as V, line[i + 1] as V, x - i)
}

/** A paddle between a leading and a trailing edge: thick and round in front, thin behind, with the fingers showing under the skin. */
const paddle = (s: Sculpt, front: V[], back: V[], thick: number, bone: Joint) => {
  const a = curve(front), b = curve(back)
  s.sheet((u, v) => mix(spot(a, u), spot(b, u), v ** 1.6), (u, v) => {
    const w = v ** 1.6
    return thick * 2.6 * Math.sqrt(w) * (1 - w) * (1 - 0.8 * u) * (1 + 0.16 * Math.cos(w * 26) * step(0.1, 0.35, u)) + 0.004 * (1 - w) * (1 - u)
  }, bone, {
    nu: 22, nv: 13, mirror: true,
    paint: (u, v, p, n) => {
      const top = n[1] > 0
      return { belly: top ? 0.16 + 0.3 * v : 0.88 + 0.12 * noise(p, 0.1), pattern: top ? step(0.62, 0.72, u + 0.1 * noise(p, 0.12)) : 0, accent: step(0.8, 0.95, v) * step(0.2, 0.4, u) * 0.8, rough: 0.8, fine: 0.55 }
    },
  })
}

/** From the lower lobe of the fluke to the back of the head. */
const BODY: Knot[] = [
  [-2.44, 0.78, 0, 0.012, 0.012, 'tail5'], [-2.24, 1.1, 0, 0.06, 0.045, 'tail5'], [-2.05, 1.27, 0, 0.1, 0.07, 'tail5'], [-1.7, 1.23, 0, 0.16, 0.11, 'tail4'], [-1.3, 1.17, 0, 0.225, 0.165, 'tail3'],
  [-0.9, 1.15, 0, 0.295, 0.23, 'tail2'], [-0.5, 1.16, 0, 0.375, 0.305, 'tail1'], [-0.05, 1.2, 0, 0.495, 0.43, 'hips'], [0.4, 1.27, 0, 0.555, 0.5, 'chest'],
  [0.8, 1.36, 0, 0.53, 0.485, 'chest'], [1.12, 1.45, 0, 0.455, 0.425, 'neck1'], [1.36, 1.52, 0, 0.375, 0.365, 'neck2'], [1.56, 1.56, 0, 0.32, 0.33, 'head'],
]
/** Height of the spine */
const spine = (x: number) => {
  const i = clamp(BODY.findIndex(k => k[0] > x), 3, BODY.length - 1), [a, b] = [BODY[i - 1], BODY[i]]
  return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0])))
}

/** Mosasaurus: the jaws of a crocodile on the body of a whale. */
const mosa: Species = s => {
  s.bone({
    hips: [-0.2, 1.19, 0], chest: [0.5, 1.29, 0], neck1: [0.98, 1.41, 0], neck2: [1.2, 1.47, 0], head: [1.4, 1.54, 0], jaw: at(1.56, 1.4, 0),
    tail1: [-0.55, 1.16, 0], tail2: [-0.95, 1.15, 0], tail3: [-1.35, 1.17, 0], tail4: [-1.75, 1.24, 0], tail5: [-2.05, 1.27, 0],
    arm: [0.74, 1.02, 0.36], fore: [0.62, 0.71, 0.64], hand: [0.3, 0.49, 0.94],
    leg: [-0.48, 1.04, 0.2], shin: [-0.56, 0.84, 0.46], foot: [-0.74, 0.7, 0.74], toe: [-0.86, 0.6, 0.9],
  })
  s.budget = 7800
  s.focus = [[X(1.6), Y(0.9), 0], [X(2.76), Y(1.9), 0.38], 0.026]
  s.mouth = at(2.25, 1.25, 0)

  s.tube(BODY)
  // Skull: a long wedge.
  s.tube(skull([
    [1.48, 1.57, 0, 0.275, 0.285, 'head'], [1.7, 1.585, 0, 0.262, 0.275, 'head'], [1.93, 1.55, 0, 0.215, 0.225, 'head'], [2.18, 1.505, 0, 0.165, 0.165, 'head'], [2.42, 1.465, 0, 0.125, 0.122, 'head'], [2.6, 1.435, 0, 0.088, 0.08, 'head'], [2.69, 1.42, 0, 0.052, 0.046, 'head'],
  ]), { k: 0.07, box: 2.6 })
  s.tube(skull([
    [1.46, 1.31, 0, 0.17, 0.25, 'jaw'], [1.7, 1.215, 0, 0.145, 0.235, 'jaw'], [1.95, 1.13, 0, 0.11, 0.182, 'jaw'], [2.2, 1.075, 0, 0.09, 0.136, 'jaw'], [2.42, 1.05, 0, 0.092, 0.112, 'jaw'], [2.55, 1.055, 0, 0.06, 0.075, 'jaw'],
  ]), { k: 0.02, box: 2.6 })
  s.blob(at(1.98, 1.22, 0), big(0.38, 0.035, 0.09), 'jaw', { k: 0.03, turn: [-15, 0, 0] })
  // Jaw muscles, eye sockets, brows, ridges along the snout, nostrils.
  s.blob(at(1.55, 1.45, 0.215), big(0.2, 0.24, 0.115), 'head', { k: 0.07 })
  s.blob(at(1.88, 1.655, 0.25), big(0.125, 0.09, 0.06), 'head', { k: 0.04, cut: true })
  s.blob(at(1.86, 1.762, 0.185), big(0.23, 0.05, 0.09), 'head', { k: 0.045, turn: [-17, 15, 0] })
  s.blob(at(2.12, 1.545, 0.17), big(0.2, 0.05, 0.035), 'head', { k: 0.05, turn: [-10, 9, 0] })
  for (const [x, y, r] of [[2.12, 1.672, 0.055], [2.25, 1.64, 0.05], [2.38, 1.606, 0.044], [2.49, 1.572, 0.038]]) s.blob(at(x, y, 0.05), big(r * 1.4, r * 0.7, r * 0.9), 'head', { k: 0.03, turn: [-12, 0, 0] })
  s.blob(at(2.56, 1.525, 0.075), big(0.04, 0.022, 0.03), 'head', { k: 0.015, cut: true })
  // The lip swells where the largest teeth sit.
  for (const [x, z] of [[1.98, 0.19], [2.22, 0.145], [2.46, 0.105]]) s.blob(at(x, 1.385, z), big(0.08, 0.065, 0.035), 'head', { k: 0.04 })
  for (const [x, y, z] of [[2.1, 1.12, 0.145], [2.4, 1.075, 0.1]]) s.blob(at(x, y, z), big(0.08, 0.06, 0.03), 'jaw', { k: 0.04 })

  // Shoulders and hips that drive the paddles.
  s.blob([0.74, 1.03, 0.36], [0.3, 0.2, 0.15], 'arm', { k: 0.1, turn: [14, 0, 0] })
  s.blob([-0.48, 1.05, 0.2], [0.24, 0.16, 0.13], 'leg', { k: 0.1, turn: [10, 0, 0] })
  paddle(s, [[1.0, 1.08, 0.25], [0.96, 0.82, 0.64], [0.68, 0.57, 0.98], [0.18, 0.37, 1.2], [-0.28, 0.28, 1.28]], [[0.4, 0.84, 0.25], [0.34, 0.59, 0.54], [0.06, 0.41, 0.82], [-0.17, 0.32, 1.04], [-0.28, 0.28, 1.28]], 0.1, 'arm')
  paddle(s, [[-0.3, 1.08, 0.14], [-0.34, 0.88, 0.48], [-0.58, 0.7, 0.8], [-0.98, 0.54, 1.02]], [[-0.72, 0.94, 0.14], [-0.78, 0.78, 0.42], [-0.92, 0.63, 0.7], [-0.98, 0.54, 1.02]], 0.072, 'leg')

  // The fluke: a crescent whose lower half carries the bones.
  const front = curve([[-2.66, 2.08, 0], [-2.26, 1.86, 0], [-1.94, 1.55, 0], [-1.8, 1.28, 0], [-2.04, 0.96, 0], [-2.36, 0.62, 0], [-2.74, 0.26, 0]]), back = curve([[-2.66, 2.08, 0], [-2.46, 1.8, 0], [-2.33, 1.54, 0], [-2.3, 1.28, 0], [-2.4, 0.96, 0], [-2.56, 0.62, 0], [-2.74, 0.26, 0]])
  s.sheet((u, v) => mix(spot(front, u), spot(back, u), v), (u, v) => 0.062 * Math.sqrt(Math.max(0, v * (1 - v) * 4)) * Math.sin(Math.PI * clamp(u, 0.03, 0.97)) ** 0.7, (u, v) => s.weigh([mix(spot(front, u), spot(back, u), v)[0], 1.2, 0]), {
    nu: 44, nv: 10, paint: (u, v, p) => ({ belly: 0.12 + 0.35 * v, pattern: step(0.42, 0.62, Math.abs(((u * 7) % 1) - 0.5) * 2 + noise(p, 0.1) * 0.3) * step(0.9, 0.6, v), accent: step(0.7, 0.95, v) * 0.85, rough: 0.8, fine: 0.5 }),
  })

  s.relief = p => 0.01 * Math.sin(p[0] * 36 + p[1] * 16 + noise(p, 0.25) * 5) * step(1.0, 1.15, p[0]) * step(1.3, 1.15, p[1]) * step(1.7, 1.5, p[0]) + (noise(p, 0.16) - 0.5) * 0.016 * step(1.4, 1.2, p[0])

  s.paint = (p, n) => {
    const [x, y, z] = p, line = x > 1.4 ? 1.46 - (x - 1.4) * 0.05 : spine(x) - 0.06, face = step(1.4, 1.6, x), X0 = 1.48 + (x - 1.42) / H, Y0 = 1.55 + (y - 1.55) / H, wide = Math.abs(z) / H
    const side = clamp(0.56 - (y - line) * (1.3 + face * 0.9) - n[1] * 0.2 + (noise(p, 0.22) - 0.5) * 0.24)
    const stripes = Math.sin(x * 11 - y * 5 + (noise(p, 0.4) - 0.5) * 5) * 0.5 + 0.5 + (noise(p, 0.1) - 0.5) * 0.2
    const low = 1.345
    const gap = X0 > 1.64 && wide < 0.2 ? Math.max(step(-0.3, -0.65, n[1]) * step(low - 0.09, low - 0.05, Y0) * step(low + 0.06, low + 0.03, Y0), step(0.3, 0.65, n[1]) * step(low, low - 0.05, Y0) * step(1.0, 1.05, Y0)) : 0
    const mask = step(0.17, 0.11, Math.hypot((X0 - 1.87 + (Y0 - 1.655) * 0.7) * 0.66, (Y0 - 1.655) * 1.25)) * step(0.12, 0.17, wide)
    // War paint: a slash that runs back from the eye and thins out.
    const back = clamp((1.74 - X0) / 0.5), slash = step(1, 0.75, Math.abs(Y0 - 1.605 + back * 0.05 + back * back * 0.13) / (0.034 * (1 - back) + 0.004)) * step(0.1, 0.15, wide) * (X0 < 1.76 && back < 1 ? 1 : 0)
    const nostril = step(0.036, 0.024, Math.hypot((X0 - 2.56) * 0.8, Y0 - 1.525)) * step(0.03, 0.05, wide)
    return {
      belly: side,
      pattern: Math.max(mask, nostril, clamp(stripes) * step(0.7, 0.5, side) * step(1.6, 1.4, x)),
      accent: slash * (1 - mask),
      mouth: gap,
      rough: 0.95 - face * 0.25,
      fine: clamp(0.1 + step(0.5, 0.85, side) * 0.6 + face * 0.55),
    }
  }

  // Scutes: a high row in the middle, a low one on each side.
  const scute = (x: number, z: number, size: number) => {
    const root = s.hit([x, 2.4, z], [x, 1, z * 0.9]), w = s.weigh(root)
    s.spike([add(root, [0.03 * size, -0.25 * size, 0]), add(root, [-0.1 * size, 0.4 * size, 0]), add(root, [-0.75 * size, 0.85 * size, 0])], size * 0.62, 'chest', { flat: 0.42, sides: 8, steps: 4, mirror: z > 0, power: 1.3 })
    s.hard.at(-1)!.weights.fill(w)
  }
  for (let i = 0; i < 17; i++) {
    const x = 1.2 - i * 0.185
    scute(x, 0, (i % 2 ? 0.2 : 0.29) * (0.42 + 0.58 * Math.sin(Math.PI * clamp((x + 2.3) / 3.7)) ** 0.8))
    if (i % 2 && x > -1.1) scute(x + 0.08, 0.21 * step(-1.6, 0.3, x) + 0.03, 0.13)
  }

  // Teeth like cones, eyes.
  const lip = (from: number, to: number, y: (x: number) => number, inset: number, bend: number) => (t: number): V => {
    const x = from + t * (to - from), [px, py] = at(x, y(x) + bend, 0), q = s.hit([px, py, 0.9], [px, py, 0])
    return [px, Y(y(x)), q[2] - inset]
  }
  s.teeth(9, lip(1.87, 2.6, () => 1.36, 0.034, 0.03), (t, i) => [0.14, 0.22, 0.17, 0.21][i % 4] * (0.75 + 0.35 * Math.sin(t * Math.PI)), [0, -1, 0.1], 'head', { thick: 0.23 })
  s.teeth(8, lip(1.915, 2.51, x => 1.235 - (x - 1.95) * 0.2, 0.03, -0.05), (t, i) => [0.12, 0.19, 0.15][i % 3] * (0.8 + 0.35 * t), [0, 1, 0.06], 'jaw', { thick: 0.23 })
  s.eye(at(1.885, 1.655, 0.162), 0.092 * H, [0.4, 0, 1])
}
export default mosa
