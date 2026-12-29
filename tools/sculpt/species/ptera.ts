import { add, clamp, curve, FILM, lerp, mix, mul, noise, SKIN, step, sub, type Joint, type Knot, type Sculpt, type Species, type V } from '../kit.ts'

/** The wing arm from the shoulder to the knuckle: x, y, z, thickness, bone. The membrane follows the same bones. */
const ARM: [number, number, number, number, Joint][] = [
  [0.26, 1.54, 0.12, 0.17, 'arm'], [0.12, 1.68, 0.38, 0.125, 'arm'], [0.0, 1.8, 0.62, 0.085, 'fore'], [0.21, 1.93, 0.86, 0.102, 'fore'], [0.42, 2.04, 1.08, 0.072, 'fore'], [0.37, 2.17, 1.42, 0.064, 'hand'],
]
/** The long wing finger carries the outer half. */
const FINGER: V[] = [[0.37, 2.165, 1.4], [0.2, 2.28, 1.78], [-0.1, 2.33, 2.13], [-0.48, 2.32, 2.41], [-1.0, 2.24, 2.62]]
const spot = (line: number[][], t: number): V => {
  const x = clamp(t) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(x))
  return mix(line[i] as V, line[i + 1] as V, x - i)
}
const FRONT = curve([...ARM.map(([x, y, z]) => [x, y, z]), ...FINGER.slice(1)], 8)
const REAR = curve([[-1.02, 0.99, 0.2], [-0.84, 1.3, 0.62], [-0.76, 1.62, 1.14], [-0.82, 1.92, 1.7], [-0.94, 2.12, 2.2], [-1.01, 2.24, 2.61]], 8)
const SIDE = curve([[0.26, 1.5, 0.1], [-0.12, 1.36, 0.12], [-0.45, 1.24, 0.12], [-0.74, 1.14, 0.2], [-1.02, 0.99, 0.2]], 8)

/** A crisp part that hangs on whatever bones carry the skin at its root. */
const grow = (s: Sculpt, path: V[], r: number, options: Parameters<Sculpt['spike']>[3] = {}) => {
  s.spike(path, r, 'head', options)
  const part = s.hard.at(-1)!, w = s.weigh(path[0])
  part.weights = part.positions.map(() => w)
}

/** Pteranodon: a spear of a head with a long crest, on wings like sails. */
const ptera: Species = s => {
  s.bone({
    hips: [-0.42, 1.3, 0], chest: [0.16, 1.48, 0], neck1: [0.5, 1.7, 0], neck2: [0.72, 1.9, 0], head: [0.96, 2.02, 0], jaw: [1.1, 1.9, 0],
    tail1: [-0.62, 1.24, 0], tail2: [-0.72, 1.21, 0], tail3: [-0.8, 1.19, 0], tail4: [-0.88, 1.17, 0], tail5: [-0.96, 1.15, 0],
    arm: [0.26, 1.54, 0.14], fore: [0, 1.8, 0.62], hand: [0.38, 2.15, 1.36],
    leg: [-0.45, 1.24, 0.1], shin: [-0.74, 1.14, 0.2], foot: [-1.02, 0.99, 0.2], toe: [-1.16, 0.88, 0.2],
  })
  s.cell = 0.04
  s.budget = 6400
  s.focus = [[0.9, 1.45, 0], [2.3, 2.35, 0.2], 0.02]
  s.mouth = [1.75, 1.74, 0]

  // Body and neck in one line, a deep breast that carries the flight muscles.
  s.tube([
    [-1.0, 1.14, 0, 0.012, 0.012, 'tail4'], [-0.76, 1.2, 0, 0.055, 0.05, 'tail2'], [-0.45, 1.29, 0, 0.16, 0.15, 'hips'], [-0.12, 1.39, 0, 0.23, 0.21, 'hips'], [0.2, 1.47, 0, 0.29, 0.26, 'chest'],
    [0.44, 1.62, 0, 0.23, 0.19, 'chest'], [0.62, 1.8, 0, 0.165, 0.13, 'neck1'], [0.78, 1.96, 0, 0.145, 0.115, 'neck2'], [0.96, 2.04, 0, 0.14, 0.12, 'head'],
  ])
  s.blob([0.2, 1.3, 0.1], [0.27, 0.13, 0.12], 'chest', { k: 0.1, turn: [18, 0, 0] })

  // Skull and beak, longer than the body. The lower half is sculpted open.
  s.tube([
    [0.94, 2.04, 0, 0.135, 0.115, 'head'], [1.1, 2.07, 0, 0.16, 0.13, 'head'], [1.28, 2.035, 0, 0.15, 0.112, 'head'], [1.5, 1.955, 0, 0.115, 0.078, 'head'], [1.78, 1.875, 0, 0.08, 0.054, 'head'], [2.08, 1.795, 0, 0.05, 0.036, 'head'], [2.3, 1.735, 0, 0.026, 0.02, 'head'],
  ], { k: 0.06, box: 2.5 })
  s.tube([
    [1.08, 1.89, 0, 0.07, 0.1, 'jaw'], [1.25, 1.795, 0, 0.08, 0.092, 'jaw'], [1.48, 1.705, 0, 0.07, 0.07, 'jaw'], [1.76, 1.628, 0, 0.05, 0.05, 'jaw'], [2.02, 1.555, 0, 0.028, 0.03, 'jaw'], [2.16, 1.515, 0, 0.018, 0.018, 'jaw'],
  ], { k: 0.015, box: 2.5 })
  s.blob([0.99, 1.91, 0], [0.12, 0.1, 0.085], 'neck2', { k: 0.12, turn: [40, 0, 0] })
  // Jaw muscle over the corner of the mouth, eye socket, a hard brow, nostril.
  s.blob([1.15, 1.93, 0.075], [0.13, 0.13, 0.062], 'head', { k: 0.05, turn: [-25, 0, 0] })
  s.blob([1.27, 2.08, 0.13], [0.11, 0.08, 0.045], 'head', { k: 0.03, cut: true })
  s.blob([1.275, 2.168, 0.1], [0.17, 0.034, 0.06], 'head', { k: 0.02, turn: [-22, 14, 0] })
  s.blob([1.64, 1.955, 0.075], [0.09, 0.02, 0.03], 'head', { k: 0.03, cut: true, turn: [-15, 0, 0] })
  // Root of the crest.
  s.tube([[1.5, 2.02, 0, 0.05, 0.035, 'head'], [1.25, 2.14, 0, 0.09, 0.055, 'head'], [0.98, 2.2, 0, 0.12, 0.055, 'head'], [0.78, 2.3, 0, 0.08, 0.035, 'head']], { k: 0.06 })

  // Wing arm and legs.
  s.tube(ARM.map(([x, y, z, r, b]): Knot => [x, y, z, r, r, b]), { k: 0.07 })
  s.blob([0.2, 1.64, 0.25], [0.16, 0.125, 0.17], 'arm', { k: 0.07 })
  s.blob([0.29, 1.42, 0.17], [0.21, 0.15, 0.13], 'chest', { k: 0.035, turn: [35, 0, -25] })
  s.tube([[-0.4, 1.28, 0.08, 0.13, 0.1, 'leg'], [-0.6, 1.2, 0.17, 0.095, 0.08, 'leg'], [-0.74, 1.14, 0.2, 0.066, 0.06, 'shin'], [-0.86, 1.08, 0.205, 0.07, 0.06, 'shin'], [-1.02, 0.99, 0.2, 0.045, 0.045, 'foot'], [-1.17, 0.87, 0.2, 0.05, 0.055, 'toe']], { k: 0.05 })

  s.relief = p => 0.008 * Math.sin(p[0] * 30 - p[1] * 34 + noise(p, 0.2) * 5) * step(0.5, 0.7, p[0]) * step(1.0, 0.85, p[0]) + (noise(p, 0.12) - 0.5) * 0.014 * step(1.0, 0.8, p[0])

  s.paint = (p, n) => {
    const [x, y, z] = p, spine = x > 0.9 ? 2.03 : x > 0.3 ? 1.52 + (x - 0.3) * 0.85 : 1.44 + (x - 0.1) * 0.3
    const arm = step(0.26, 0.4, Math.abs(z)), beak = step(1.36, 1.56, x), ridge = 2.03 - (x - 1.28) * 0.29
    const jaw = step(ridge - 0.12, ridge - 0.16, y) * step(1.25, 1.45, x), tip = step(2.14, 2.2, x + jaw * 0.12)
    const side = lerp(clamp(0.42 - (y - (x > 1.28 ? ridge : spine)) * (1.7 + beak * 2) - n[1] * 0.3), clamp(0.54 - n[1] * 0.42), jaw)
    const inside = x > 1.2 && Math.abs(z) < 0.12 ? Math.max(step(-0.35, -0.75, n[1]) * step(ridge - 0.3, ridge - 0.25, y), step(0.35, 0.75, n[1]) * step(ridge - 0.12, ridge - 0.16, y)) : 0
    const bars = Math.sin(x * 21 + y * 6 + (noise(p, 0.3) - 0.5) * 4) * 0.5 + 0.5
    const mask = step(0.14, 0.09, Math.hypot((x - 1.27 + (y - 2.09) * 0.8) * 0.62, (y - 2.09) * 1.35)) * step(0.05, 0.09, Math.abs(z))
    return {
      belly: lerp(side, 0.2 + 0.2 * noise(p, 0.15) - n[1] * 0.14, arm),
      pattern: Math.max(mask, tip, bars * step(0.55, 0.3, side) * (1 - arm) * step(1.0, 0.85, x)),
      accent: Math.max(step(0.03, 0.05, y - ridge - (x - 1.28) * 0.02) * step(1.95, 1.75, x) * step(1.3, 1.42, x), step(2.17, 2.21, y - (1.3 - x) * 0.1) * step(1.4, 1.3, x) * step(0.2, 0.15, Math.abs(z))) * (1 - mask),
      mouth: inside * (1 - tip),
      rough: 1 - beak * 0.75,
      fine: clamp(0.35 + step(0.5, 0.8, side) * 0.4 + step(0.9, 1.1, x) * 0.5),
    }
  }

  // The crest: one line with the beak.
  const top = curve([[1.46, 2.03, 0], [1.24, 2.27, 0], [0.86, 2.52, 0], [0.4, 2.72, 0], [-0.2, 2.86, 0]]), low = curve([[1.34, 2.0, 0], [1.02, 2.08, 0], [0.7, 2.22, 0], [0.3, 2.5, 0], [-0.2, 2.85, 0]])
  const bar = (u: number, v: number) => Math.max(step(0.74, 0.86, Math.abs(((u * 5 + 0.75 + (v - 0.5) ** 2 * 1.4) % 1) - 0.5) * 2 + u * 0.2), step(0.8, 0.86, u))
  s.sheet((u, v) => mix(spot(top, u), spot(low, u), v), (u, v) => 0.06 * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2)) * (1 - 0.7 * u), 'head', {
    nu: 60, nv: 12, paint: (u, v) => ({ belly: 0.2, accent: 1 - bar(u, v), pattern: bar(u, v), rough: 0.7, fine: 0.7 }),
  })

  // The membrane from the arm and the finger to the ankle, and the small one before the elbow.
  const bones = ARM.map(a => a[4]), last = bones.length - 1, body = Array.from({ length: 41 }, (_, i) => s.weigh(spot(SIDE, i / 40)))
  const pull = (u: number, hold: [Joint, number][], b: number): [Joint, number][] => {
    const k = Math.min(u * (FRONT.length - 1) / 8, last), i = Math.min(last - 1, Math.floor(k)), t = k - i, sum = new Map<Joint, number>()
    for (const [bone, w] of [[bones[i], (1 - t) * (1 - b)], [bones[i + 1], t * (1 - b)], ...hold.map(([bone, w]) => [bone, w * b])] as [Joint, number][]) sum.set(bone, (sum.get(bone) ?? 0) + w)
    return [...sum]
  }
  const total = (w: [Joint, number][]) => w.reduce((a, [, x]) => a + x, 0), even = (w: [Joint, number][]) => w.map(([b, x]): [Joint, number] => [b, x / total(w)])
  const rib = (u: number, v: number) => Math.abs(((u * 9 + v * 0.35) % 1) - 0.5) * 2
  s.sheet((u, v) => {
    const p = mix(spot(FRONT, u), spot(REAR, u), v), fix = mul(sub(spot(SIDE, v), mix(spot(SIDE, 0), spot(SIDE, 1), v)), (1 - u) ** 5)
    return add(add(p, fix), [-0.05 * rib(u, 1) ** 2 * v ** 4 * step(1, 0.92, u) * step(0, 0.1, u), 0.09 * Math.sin(Math.PI * v ** 0.8) * step(0, 0.2, u) * step(1, 0.6, u), 0])
  }, (u, v) => lerp(0.03, lerp(0.014, 0.005, step(0, 0.35, u)), v ** 0.7) * lerp(1, 0.4, u) + 0.006 * step(0.7, 1, rib(u, v)) * (1 - v), (u, v) => pull(u, even(body[Math.round(v * 40)]), 1 - step(0, 0.12 + 0.4 * v, u)), {
    nu: 72, nv: 11, matter: FILM, mirror: true,
    paint: (u, v, _, n) => ({
      belly: n[1] > 0 ? 0.04 + 0.5 * v : 0.35 + 0.4 * v,
      pattern: Math.max(step(0.62 + 0.2 * v, 1, rib(u, v)), step(0.86, 1, v), step(0.84, 0.95, u)),
      accent: step(0.45, 0.95, v) * 0.85 * step(1, 0.7, rib(u, v)) * step(1, 0.96, v),
      rough: 0.1 + 0.3 * step(0.1, 0.5, u), fine: 1,
    }),
  })
  const lip = curve([[0.5, 1.66, 0.08], [0.4, 1.77, 0.36], [0.4, 1.91, 0.72], [0.44, 2.05, 1.08]])
  const reach = (4 * 8) / (FRONT.length - 1)
  s.sheet((u, v) => add(mix(spot(lip, u), spot(FRONT, u * reach), v), [0, 0.03 * Math.sin(Math.PI * v), 0]), (_, v) => 0.012 + 0.02 * v, (u, v) => pull(u * reach, [['chest', 1]], (1 - step(0, 0.35, u)) * (1 - v * 0.5)), {
    nu: 20, nv: 6, matter: FILM, mirror: true, paint: (_u, v, _, n) => ({ belly: n[1] > 0 ? 0.25 : 0.5, pattern: step(0.25, 0, v), rough: 0.4, fine: 1 }),
  })
  grow(s, FINGER, 0.056, { matter: SKIN, steps: 24, sides: 9, blunt: 0.15 })
  s.hard.at(-1)!.weights.fill([['hand', 1]])
  s.hard.at(-1)!.paint = () => ({ belly: 0.05, fine: 0.8 })

  // Three claws at the wrist, claws on the feet.
  for (const [a, b] of [[0.055, 0.09], [0.0, 0.0], [-0.055, -0.08]]) {
    const root: V = [0.41, 2.12 + a * 0.55, 1.3 + a * 1.5]
    grow(s, [root, add(root, [0.1, 0.0, b * 0.6]), add(root, [0.17, -0.035, b])], 0.032, { matter: SKIN, blunt: 0.7 })
    s.hard.at(-1)!.paint = () => ({ belly: 0.2, fine: 0.8 })
    grow(s, [add(root, [0.15, -0.025, b * 0.9]), add(root, [0.235, -0.05, b * 1.2]), add(root, [0.27, -0.13, b * 1.3])], 0.03, { flat: 0.7 })
  }
  for (const [dz, l] of [[-0.05, 0.9], [-0.015, 1.05], [0.02, 1.05], [0.055, 0.9]]) {
    const root: V = [-1.17, 0.86, 0.2 + dz * 0.6], end = add(root, [-0.13 * l, -0.07 * l, dz * 0.9])
    grow(s, [root, mix(root, end, 0.6), end], 0.03, { matter: SKIN, blunt: 0.7 })
    s.hard.at(-1)!.paint = () => ({ belly: 0.4, fine: 0.8 })
    grow(s, [mix(root, end, 0.9), add(end, [-0.06, -0.04, dz * 0.3]), add(end, [-0.065, -0.12, dz * 0.4])], 0.026, { flat: 0.7 })
  }
  // Hard, sharp tips on the beak.
  s.spike([[2.2, 1.765, 0], [2.38, 1.712, 0], [2.56, 1.65, 0]], 0.04, 'head', { flat: 0.72, mirror: false, sides: 10 })
  s.spike([[2.06, 1.545, 0], [2.2, 1.503, 0], [2.36, 1.462, 0]], 0.028, 'jaw', { flat: 1.05, mirror: false, sides: 10 })
  s.eye([1.276, 2.082, 0.075], 0.084, [0.36, -0.02, 1])
}
export default ptera
