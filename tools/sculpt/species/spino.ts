import { add, clamp, lerp, mix, noise, step, type Joint, type Knot, type Paint, type Species, type V } from '../kit.ts'

/** The head is drawn larger than life: this moves a place on the skull away from the neck. */
const H = 1.24, X = (x: number) => 1.38 + (x - 1.42) * H, Y = (y: number) => 2.1 + (y - 1.98) * H
const skull = (rows: Knot[]): Knot[] => rows.map(([x, y, z, a, b, bone]) => [X(x), Y(y), z * H, a * H, b * H, bone])
const at = (x: number, y: number, z: number): V => [X(x), Y(y), z * H]
const big = (...r: V): V => [r[0] * H, r[1] * H, r[2] * H]

/** Spinosaurus: a crocodile's snout, a huge sail on the back, long arms with hooked claws, a paddle of a tail. */
const spino: Species = s => {
  s.bone({
    hips: [-0.15, 1.24, 0], chest: [0.5, 1.36, 0], neck1: [0.9, 1.6, 0], neck2: [1.1, 1.9, 0], head: at(1.44, 2.0, 0), jaw: at(1.52, 1.89, 0),
    tail1: [-0.6, 1.24, 0], tail2: [-1.05, 1.2, 0], tail3: [-1.45, 1.18, 0], tail4: [-1.85, 1.21, 0], tail5: [-2.22, 1.29, 0],
    arm: [0.8, 1.26, 0.28], fore: [0.66, 0.87, 0.44], hand: [1.03, 0.68, 0.44],
    leg: [-0.1, 1.18, 0.24], shin: [0.2, 0.8, 0.37], foot: [-0.22, 0.42, 0.35], toe: [-0.04, 0.1, 0.35],
  })
  s.focus = [[X(1.44), Y(1.44), 0], [X(2.66), Y(2.28), 0.3], 0.024]
  s.budget = 7200
  s.mouth = at(2.3, 1.72, 0)

  // Tail, body and neck in one line. The tail is high and narrow: a paddle.
  s.tube([
    [-2.6, 1.46, 0, 0.012, 0.01, 'tail5'], [-2.22, 1.29, 0, 0.09, 0.045, 'tail5'], [-1.85, 1.21, 0, 0.15, 0.08, 'tail4'], [-1.45, 1.18, 0, 0.21, 0.125, 'tail3'],
    [-1.05, 1.2, 0, 0.28, 0.2, 'tail2'], [-0.6, 1.24, 0, 0.35, 0.28, 'tail1'], [-0.15, 1.28, 0, 0.41, 0.36, 'hips'], [0.25, 1.3, 0, 0.46, 0.41, 'hips'],
    [0.6, 1.38, 0, 0.47, 0.41, 'chest'], [0.86, 1.58, 0, 0.4, 0.33, 'chest'], [1.02, 1.84, 0, 0.32, 0.25, 'neck1'], [1.17, 2.06, 0, 0.27, 0.225, 'neck2'], [1.42, 2.15, 0, 0.22, 0.2, 'head'],
  ])
  // Skull: long and narrow, a notch in the lip, then the wide tip.
  s.tube(skull([
    [1.46, 2.03, 0, 0.175, 0.18, 'head'], [1.62, 2.03, 0, 0.165, 0.175, 'head'], [1.8, 1.985, 0, 0.13, 0.13, 'head'], [2.0, 1.935, 0, 0.102, 0.098, 'head'], [2.18, 1.905, 0, 0.088, 0.078, 'head'],
    [2.32, 1.915, 0, 0.06, 0.064, 'head'], [2.45, 1.862, 0, 0.09, 0.1, 'head'], [2.575, 1.825, 0, 0.058, 0.074, 'head'],
  ]), { k: 0.06, box: 2.6 })
  // Lower jaw, sculpted half open: slim, with a wide tip as well.
  s.tube(skull([
    [1.48, 1.86, 0, 0.125, 0.165, 'jaw'], [1.65, 1.76, 0, 0.105, 0.15, 'jaw'], [1.85, 1.675, 0, 0.075, 0.105, 'jaw'], [2.1, 1.595, 0, 0.06, 0.076, 'jaw'], [2.28, 1.55, 0, 0.064, 0.08, 'jaw'], [2.4, 1.53, 0, 0.068, 0.09, 'jaw'], [2.5, 1.53, 0, 0.048, 0.066, 'jaw'],
  ]), { k: 0.02, box: 2.6 })
  // Jaw muscles, cheek ridge, eye socket, angry brows, nostril.
  s.blob(at(1.54, 1.94, 0.13), big(0.13, 0.15, 0.07), 'head', { k: 0.06 })
  s.blob(at(1.8, 1.965, 0.115), big(0.17, 0.035, 0.03), 'head', { k: 0.05, turn: [-10, 0, 0] })
  s.blob(at(1.7, 2.085, 0.165), big(0.08, 0.055, 0.045), 'head', { k: 0.03, cut: true })
  s.blob(at(1.7, 2.162, 0.125), big(0.125, 0.034, 0.055), 'head', { k: 0.028, turn: [-20, 13, 0] })
  for (const [x, y] of [[2.3, 1.965], [2.4, 1.945], [2.49, 1.915]]) s.blob(at(x, y, 0.036), big(0.042, 0.022, 0.028), 'head', { k: 0.025, turn: [-14, 0, 0] })
  s.blob(at(2.12, 1.965, 0.075), big(0.032, 0.017, 0.025), 'head', { k: 0.015, cut: true, turn: [-14, 0, 0] })

  // Legs: strong thighs, three toes.
  s.tube([[-0.14, 1.28, 0.16, 0.4, 0.25, 'leg'], [0, 1.06, 0.3, 0.335, 0.22, 'leg'], [0.18, 0.82, 0.36, 0.195, 0.16, 'shin'], [0.0, 0.63, 0.36, 0.175, 0.14, 'shin'], [-0.19, 0.42, 0.35, 0.1, 0.092, 'foot'], [-0.13, 0.25, 0.35, 0.092, 0.092, 'foot'], [-0.04, 0.11, 0.35, 0.098, 0.12, 'toe']], { k: 0.06 })
  s.blob([-0.1, 0.65, 0.37], [0.1, 0.18, 0.11], 'shin', { k: 0.07, turn: [-42, 0, 0] })
  const toes: [V, V, V][] = [[[-0.02, 0.1, 0.29], [0.15, 0.1, 0.21], [0.28, 0.06, 0.16]], [[0, 0.11, 0.35], [0.22, 0.115, 0.36], [0.38, 0.065, 0.37]], [[-0.02, 0.1, 0.41], [0.13, 0.1, 0.5], [0.24, 0.06, 0.57]]]
  for (const [a, b, c] of toes) s.tube([[...a, 0.088, 0.075, 'toe'], [...b, 0.074, 0.064, 'toe'], [...c, 0.052, 0.05, 'toe']], { k: 0.03 })

  // Long arms: shoulder, upper arm, a thick forearm, three fingers.
  s.blob([0.76, 1.3, 0.27], [0.17, 0.2, 0.12], 'arm', { k: 0.08, turn: [20, 0, 0] })
  s.tube([[0.8, 1.26, 0.3, 0.14, 0.115, 'arm'], [0.7, 1.05, 0.39, 0.13, 0.112, 'arm'], [0.66, 0.87, 0.44, 0.095, 0.09, 'fore'], [0.83, 0.77, 0.45, 0.112, 0.1, 'fore'], [1.03, 0.68, 0.44, 0.072, 0.068, 'hand'], [1.12, 0.63, 0.44, 0.076, 0.08, 'hand']], { k: 0.035 })
  const fingers: [V, V][] = [[[1.12, 0.64, 0.385], [1.24, 0.6, 0.33]], [[1.15, 0.62, 0.44], [1.29, 0.54, 0.44]], [[1.12, 0.59, 0.485], [1.22, 0.48, 0.52]]]
  for (const [a, b] of fingers) s.tube([[...a, 0.052, 0.046, 'hand'], [...b, 0.04, 0.037, 'hand']], { k: 0.018 })

  s.relief = p => 0.01 * Math.sin(p[0] * 34 + p[1] * 24 + noise(p, 0.25) * 5) * step(0.72, 0.95, p[0]) * step(1.42, 1.2, p[0]) + (noise(p, 0.14) - 0.5) * 0.018 * step(1.35, 1.2, p[0])

  s.paint = (p, n) => {
    const [x, y, z] = p, side = Math.abs(z)
    const spine = x > 1.3 ? lerp(2.02, 1.88, step(1.6, 2.3, x)) : x > 0.6 ? 1.38 + (x - 0.6) * 0.95 : 1.24 + step(-1.8, -2.6, x) * 0.18
    const limb = Math.max(step(1.05, 0.85, y) * step(0.16, 0.24, side), step(0.82, 0.72, y))
    const under = clamp(0.42 - (y - spine) * (x > 1.3 ? 1.7 : 1.15) - n[1] * 0.28), tone = under * (1 - limb) + limb * (0.42 - 0.2 * n[2] * Math.sign(z) + 0.1 * noise(p, 0.2))
    const stripes = Math.sin(x * 14 + (noise(p, 0.45) - 0.5) * 5 - y * 3) * 0.5 + 0.5 + (noise(p, 0.12) - 0.5) * 0.25
    const gap = x > X(1.6) && side < 0.13 && ((n[1] < -0.72 && y > Y(1.74) && y < Y(1.93)) || (n[1] > 0.72 && y < Y(1.78) && y > Y(1.5)))
    const face = step(1.35, 1.55, x), brow = step(0.045 * H, 0.03 * H, Math.abs(y - Y(2.17) + (x - X(1.7)) * 0.36)) * step(0.17 * H, 0.14 * H, Math.abs(x - X(1.7)))
    const eye = Math.max(brow, step(0.12 * H, 0.085 * H, Math.hypot((x - X(1.7)) * 0.8, y - Y(2.085)))) * step(0.06, 0.1, side)
    const bands = (0.5 + 0.5 * Math.sin((x - X(2)) * 19 + (noise(p, 0.12) - 0.5) * 1.5)) * step(X(1.92), X(2), x) * step(0.52, 0.34, tone)
    return {
      belly: tone,
      pattern: Math.max(eye, (x > 1.42 ? bands : clamp(stripes) * step(0.66, 0.4, tone)) * step(0.3, 0.5, y)),
      mouth: gap ? 1 : 0,
      rough: 1.15 - face * 0.35,
      fine: clamp(0.12 + step(0.5, 0.85, tone) * 0.6 + face * 0.6 + step(0.5, 0.2, y) * 0.3),
    }
  }

  /** A skin fold held up by bony spines along the middle of the body, from x0 to x1. */
  const fin = (x0: number, x1: number, up: 1 | -1, high: (u: number) => number, fan: number, spines: number, thick: number, nv: number, paint: (u: number, v: number, p: V) => Paint) => {
    const roots = Array.from({ length: 41 }, (_, i) => s.hit([lerp(x0, x1, i / 40), up > 0 ? 3 : 0, 0], [lerp(x0, x1, i / 40), 1.3, 0]))
    const root = (u: number) => mix(roots[Math.min(39, Math.floor(u * 40))], roots[Math.min(39, Math.floor(u * 40)) + 1], u * 40 - Math.min(39, Math.floor(u * 40)))
    const ridge = (u: number) => 0.5 + 0.5 * Math.cos(u * spines * Math.PI * 2)
    s.sheet(
      (u, v) => {
        const [x, y] = root(u), h = high(u) * (0.94 + 0.06 * ridge(u))
        return [x + (u - 0.5) * fan * h * v, y - up * 0.04 + up * (h + 0.04) * v, 0]
      },
      (u, v) => lerp(thick, 0.014, v ** 0.7) * (0.3 + 0.7 * ridge(u) ** 1.5) * step(1, 0.93, v),
      u => s.weigh(root(u)).filter(([bone]) => !/arm|leg/.test(bone)).map(([bone, w]): [Joint, number] => [/neck|head/.test(bone) ? 'chest' : bone, w]),
      { nu: spines * 6, nv, paint },
    )
  }
  /** Tongues of fire: wide at the rim, pointed at the root. */
  const flames = (u: number, v: number, p: V, count: number) => step(-0.12, 0.12, Math.sin(u * count * Math.PI * 2 + (noise(p, 0.35) - 0.5) * 2.2) + lerp(-1.15, 1.05, v ** 0.75)) * step(0.9, 0.86, v)
  fin(0.9, -0.82, 1, u => 1.24 * (1 - Math.abs(2 * u - 1) ** 2.3) ** 0.62, 0.3, 13, 0.06, 10, (u, v, p) => {
    const red = flames(u, v, p, 5.5)
    return { belly: 0.3, pattern: step(0.25, 0.5, v) * (1 - red), accent: red, rough: 0.7, fine: 0.7 }
  })
  const paddle = (u: number, v: number, p: V) => {
    const red = flames(u, v, p, 6)
    return { belly: 0.3, pattern: 1 - red, accent: red, rough: 0.7, fine: 0.7 }
  }
  fin(-0.78, -2.59, 1, u => 0.27 * Math.sin(Math.PI * u ** 1.3) ** 0.8, 0.5, 14, 0.035, 7, paddle)
  fin(-1.3, -2.59, -1, u => 0.22 * Math.sin(Math.PI * u ** 0.9) ** 0.8, 0.5, 10, 0.03, 6, paddle)

  // Small spikes from the head down to the sail.
  for (let i = 0; i < 5; i++) {
    const x = lerp(1.4, 1.1, i / 4), root = s.hit([x - 0.25, 3, 0], [x, 2.05 - i * 0.07, 0]), size = 0.09 + i * 0.008
    s.spike([add(root, [0.02, -0.03, 0]), add(root, [-size * 0.4, size * 0.6, 0]), add(root, [-size * 1.1, size, 0])], 0.06, i < 2 ? 'neck2' : 'neck1', { sides: 8, steps: 4, flat: 0.45, mirror: false })
  }

  // Cone teeth: long ones in the wide tip, short ones in the notch.
  const upper = (t: number): V => {
    const x = X(1.86 + t * 0.69), q = s.hit([x, Y(lerp(1.93, 1.85, t)), 0.7], [x, Y(lerp(1.93, 1.85, t)), 0])
    const lip = s.hit([x, Y(1.76), q[2] * 0.6], [x, Y(2), q[2] * 0.6])
    return [x, lip[1] + 0.012, q[2] - 0.026]
  }
  s.teeth(14, upper, (t, i) => (t > 0.78 ? 0.14 : t > 0.6 ? 0.055 : [0.09, 0.12][i % 2]) * (t > 0.97 ? 0.75 : 1), [0, -1, 0.1], 'head', { thick: 0.2, lean: -0.12 })
  const lower = (t: number): V => {
    const x = X(1.9 + t * 0.57), y = lerp(1.66, 1.53, t ** 0.7), q = s.hit([x, Y(y), 0.7], [x, Y(y), 0])
    const lip = s.hit([x, Y(1.76), q[2] * 0.6], [x, Y(1.4), q[2] * 0.6])
    return [x, lip[1] - 0.012, q[2] - 0.024]
  }
  s.teeth(12, lower, (t, i) => (t > 0.95 ? 0.07 : t > 0.7 ? 0.13 : [0.08, 0.1][i % 2]), [0, 1, 0.12], 'jaw', { thick: 0.2, lean: -0.1 })

  // The small crest before the eyes.
  s.sheet((u, v) => at(1.7 + u * 0.33 - v * 0.05, 2.12 - u * 0.12 + v * (0.155 + 0.012 * Math.cos(u * 10 * Math.PI)) * Math.sin(Math.PI * u ** 0.75) ** 0.8, 0), (u, v) => (0.02 + 0.014 * Math.cos(u * 10 * Math.PI)) * H * Math.sin(Math.PI * clamp(u, 0.02, 0.98)) ** 0.4 * (1 - v ** 3), 'head', { nu: 30, nv: 6, paint: (_, v) => ({ accent: step(0.2, 0.45, v), belly: 0, pattern: 1 - step(0.2, 0.45, v), rough: 0.8, fine: 0.7 }) })

  for (const [, b, c] of toes) {
    const root = mix(b, c, 0.8), out = (c[2] - b[2]) * 0.6
    s.spike([[root[0], c[1] + 0.02, root[2]], [c[0] + 0.07, c[1] + 0.03, c[2] + out], [c[0] + 0.17, 0.012, c[2] + out * 1.8]], 0.046, 'toe')
  }
  fingers.forEach(([a, b], i) => {
    const long = [1.45, 1.2, 1.05][i], root = mix(a, b, 0.75)
    s.spike([root, [b[0] + 0.09 * long, b[1] - 0.01, b[2]], [b[0] + 0.14 * long, b[1] - 0.11 * long, b[2]], [b[0] + 0.1 * long, b[1] - 0.21 * long, b[2]]], 0.046, 'hand', { steps: 7, flat: 0.75, power: 1.3 })
  })
  s.eye(at(1.708, 2.086, 0.1), 0.068 * H, [0.5, -0.02, 1])
}
export default spino
