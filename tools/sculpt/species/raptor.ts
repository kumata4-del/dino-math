import { add, clamp, lerp, mix, mul, noise, sub, step, unit, type Joint, type Paint, type Sculpt, type Species, type V } from '../kit.ts'

/** A stiff feather: a leaf with a ridge along its shaft, from `root` over `mid` to `tip`. `across` is the direction of its width. */
export function quill(s: Sculpt, [root, mid, tip]: [V, V, V], across: V, wide: number, bone: Joint, paint: (u: number) => Paint, mirror = true): void {
  const side = unit(across), bend = sub(mul(mid, 2), mul(add(root, tip), 0.5))
  s.sheet(
    (u, v) => add(mix(mix(root, bend, u), mix(bend, tip, u), u), mul(side, (v - 0.5) * 2 * wide * lerp(0.45, 1, step(0, 0.4, u)) * (1 - u ** 3) ** 0.8)),
    (u, v) => wide * 0.3 * (1 - u * 0.9) * (1 - Math.abs(2 * v - 1)),
    bone, { nu: 7, nv: 2, mirror, paint: u => ({ rough: 0.4, fine: 1, ...paint(u) }) },
  )
}

/** Velociraptor: a lean sprinter with a long flat snout, hooked hands and the raised sickle claw. */
const raptor: Species = s => {
  s.bone({
    hips: [-0.05, 1.38, 0], chest: [0.42, 1.42, 0], neck1: [0.84, 1.62, 0], neck2: [1.1, 1.86, 0], head: [1.36, 2.12, 0], jaw: [1.5, 2.06, 0],
    tail1: [-0.42, 1.43, 0], tail2: [-0.85, 1.49, 0], tail3: [-1.3, 1.55, 0], tail4: [-1.75, 1.61, 0], tail5: [-2.15, 1.67, 0],
    arm: [0.76, 1.42, 0.22], fore: [0.62, 1.12, 0.36], hand: [0.94, 0.93, 0.45],
    leg: [0, 1.25, 0.2], shin: [0.34, 0.9, 0.31], foot: [-0.16, 0.5, 0.31], toe: [0.04, 0.12, 0.31],
  })
  s.cell = 0.038
  s.focus = [[1.4, 1.74, 0], [2.62, 2.5, 0.3], 0.021]
  s.mouth = [2.2, 1.96, 0]

  // Stiff tail, tucked belly, deep chest, S-shaped neck.
  s.tube([
    [-2.5, 1.72, 0, 0.012, 0.012, 'tail5'], [-2.15, 1.67, 0, 0.05, 0.045, 'tail5'], [-1.75, 1.61, 0, 0.082, 0.072, 'tail4'], [-1.3, 1.55, 0, 0.12, 0.102, 'tail3'],
    [-0.85, 1.49, 0, 0.175, 0.145, 'tail2'], [-0.42, 1.43, 0, 0.25, 0.2, 'tail1'], [-0.02, 1.4, 0, 0.325, 0.265, 'hips'], [0.32, 1.39, 0, 0.325, 0.27, 'hips'],
    [0.62, 1.43, 0, 0.37, 0.285, 'chest'], [0.88, 1.56, 0, 0.29, 0.235, 'chest'], [1.06, 1.76, 0, 0.215, 0.175, 'neck1'], [1.16, 1.95, 0, 0.185, 0.155, 'neck2'], [1.32, 2.12, 0, 0.165, 0.15, 'head'], [1.5, 2.18, 0, 0.16, 0.15, 'head'],
  ])
  // Skull: wide behind the eyes, then a long low snout that turns up a little.
  s.tube([
    [1.42, 2.17, 0, 0.175, 0.17, 'head'], [1.58, 2.21, 0, 0.2, 0.2, 'head'], [1.76, 2.205, 0, 0.185, 0.17, 'head'], [1.96, 2.16, 0, 0.147, 0.125, 'head'], [2.18, 2.127, 0, 0.122, 0.105, 'head'], [2.36, 2.108, 0, 0.106, 0.093, 'head'], [2.47, 2.092, 0, 0.082, 0.07, 'head'],
  ], { k: 0.06, box: 2.8 })
  s.tube([
    [1.45, 2.02, 0, 0.12, 0.17, 'jaw'], [1.62, 1.935, 0, 0.105, 0.16, 'jaw'], [1.86, 1.865, 0, 0.083, 0.118, 'jaw'], [2.08, 1.835, 0, 0.072, 0.094, 'jaw'], [2.3, 1.835, 0, 0.06, 0.074, 'jaw'],
  ], { k: 0.018, box: 2.8 })
  s.blob([1.88, 1.94, 0], [0.28, 0.026, 0.055], 'jaw', { k: 0.025, turn: [-9, 0, 0] })
  // Jaw muscle, eye socket, brow, nose.
  s.blob([1.54, 2.11, 0.135], [0.13, 0.16, 0.08], 'head', { k: 0.06 })
  s.blob([1.735, 2.26, 0.18], [0.09, 0.062, 0.055], 'head', { k: 0.03, cut: true })
  s.blob([1.755, 2.336, 0.143], [0.175, 0.036, 0.066], 'head', { k: 0.022, turn: [-21, 12, 0] })
  s.blob([1.98, 2.15, 0.145], [0.13, 0.036, 0.032], 'head', { k: 0.05, cut: true, turn: [-9, 0, 0] })
  for (const [x, y] of [[1.98, 2.3], [2.09, 2.262], [2.2, 2.232]]) s.blob([x, y, 0.045], [0.055, 0.022, 0.026], 'head', { k: 0.03, turn: [-16, 0, 0] })
  s.blob([2.385, 2.135, 0.082], [0.03, 0.017, 0.024], 'head', { k: 0.012, cut: true, turn: [25, 0, 0] })

  // Legs of a runner: strong thigh, thin shank, long foot.
  s.tube([[-0.06, 1.34, 0.13, 0.35, 0.2, 'leg'], [0.12, 1.13, 0.26, 0.29, 0.19, 'leg'], [0.33, 0.9, 0.31, 0.15, 0.13, 'shin'], [0.1, 0.71, 0.32, 0.14, 0.11, 'shin'], [-0.15, 0.5, 0.31, 0.075, 0.066, 'foot'], [-0.06, 0.29, 0.31, 0.062, 0.06, 'foot'], [0.05, 0.12, 0.32, 0.072, 0.085, 'toe']], { k: 0.05 })
  s.blob([0.08, 0.74, 0.33], [0.085, 0.17, 0.09], 'shin', { k: 0.06, turn: [-50, 0, 0] })
  const toes: [V, V, V][] = [[[0.07, 0.1, 0.33], [0.31, 0.105, 0.34], [0.47, 0.06, 0.35]], [[0.06, 0.1, 0.37], [0.24, 0.1, 0.46], [0.37, 0.06, 0.52]]]
  for (const [a, b, c] of toes) s.tube([[...a, 0.075, 0.065, 'toe'], [...b, 0.062, 0.055, 'toe'], [...c, 0.045, 0.042, 'toe']], { k: 0.025 })
  // The second toe is held up and carries the sickle.
  s.tube([[0.03, 0.14, 0.27, 0.06, 0.055, 'toe'], [0.15, 0.24, 0.22, 0.052, 0.048, 'toe'], [0.27, 0.33, 0.21, 0.056, 0.05, 'toe']], { k: 0.025 })
  s.spike([[0.25, 0.33, 0.21], [0.4, 0.4, 0.205], [0.5, 0.29, 0.2], [0.49, 0.13, 0.2]], 0.056, 'toe', { flat: 0.6, steps: 12, sides: 10 })

  // Long arms with three hooked claws.
  s.tube([[0.8, 1.44, 0.18, 0.15, 0.09, 'arm'], [0.7, 1.24, 0.3, 0.085, 0.07, 'arm'], [0.62, 1.1, 0.36, 0.07, 0.062, 'fore'], [0.78, 1.0, 0.405, 0.066, 0.056, 'fore'], [0.94, 0.93, 0.45, 0.047, 0.045, 'hand'], [1.04, 0.91, 0.465, 0.046, 0.056, 'hand']], { k: 0.035 })
  const fingers: [V, V, V][] = [[[1.02, 0.92, 0.425], [1.14, 0.92, 0.39], [1.22, 0.88, 0.38]], [[1.04, 0.91, 0.465], [1.2, 0.905, 0.485], [1.3, 0.86, 0.495]], [[1.02, 0.9, 0.505], [1.13, 0.86, 0.56], [1.2, 0.8, 0.585]]]
  for (const [a, b, c] of fingers) {
    s.tube([[...a, 0.034, 0.032, 'hand'], [...b, 0.03, 0.028, 'hand'], [...c, 0.027, 0.025, 'hand']], { k: 0.015 })
    s.spike([mix(b, c, 0.7), add(c, [0.08, 0.02, 0]), add(c, [0.135, -0.055, 0]), add(c, [0.115, -0.15, 0])], 0.031, 'hand', { flat: 0.7, steps: 8 })
  }

  s.relief = p => (noise(p, 0.13) - 0.5) * 0.014 * step(1.35, 1.2, p[0]) + 0.007 * Math.sin(p[0] * 40 + p[1] * 26 + noise(p, 0.25) * 5) * step(0.7, 0.95, p[0]) * step(1.36, 1.2, p[0])

  s.paint = (p, n) => {
    const [x, y, z] = p, side = Math.abs(z), spine = x > 1.4 ? 2.19 : x > 0.6 ? 1.46 + (x - 0.6) * 0.92 : 1.4 - Math.min(0, x + 0.1) * 0.135
    const limb = Math.max(step(1.38, 1.2, y) * step(0.15, 0.23, side), step(1.0, 0.9, y))
    const under = clamp(0.42 - (y - spine) * (x > 1.4 ? 1.7 : 1.35) - n[1] * 0.26), belly = under * (1 - limb) + limb * (0.4 - 0.15 * n[2] * Math.sign(z))
    // Tiger stripes: wide on the back, running out to a point on the flank.
    const wave = x * 4.4 + y * 0.9 + (noise(p, 0.5) - 0.5) * 0.9, beat = Math.abs((wave - Math.floor(wave)) * 2 - 1)
    const stripes = clamp(0.5 + (lerp(0.75, -0.25, step(0.05, 0.75, belly)) - beat) * 1.1) * step(1.44, 1.3, x)
    const face = step(1.34, 1.5, x), mask = step(0.085, 0.035, Math.abs(y - 2.225 - (x - 1.74) * 0.02) * lerp(1, 0.75, step(1.7, 1.4, x))) * step(1.2, 1.4, x) * step(2.08, 1.86, x)
    const gap = x > 1.58 && side < 0.13 && ((n[1] < -0.75 && y > 1.95 && y < 2.1) || (n[1] > 0.7 && y < 2.02 && y > 1.78))
    return {
      belly, pattern: Math.max(stripes * step(0.2, 0.4, y), mask * step(0.08, 0.12, side)),
      accent: step(2.27, 2.33, y) * face,
      mouth: gap ? 1 : 0, rough: 1.1 - face * 0.4, fine: clamp(0.2 + step(0.5, 0.85, belly) * 0.55 + face * 0.6 + step(0.6, 0.2, y) * 0.4),
    }
  }

  const upper = (t: number): V => {
    const x = 1.78 + t * 0.64, q = s.hit([x, 2.05, 0.6], [x, 2.06, 0])
    return [x, 2.022 + (t > 0.9 ? 0.012 : 0), q[2] - 0.024]
  }
  s.teeth(13, upper, (t, i) => [0.07, 0.1, 0.082][i % 3] * (0.75 + 0.4 * Math.sin(t * Math.PI)), [0, -1, 0.08], 'head')
  const lower = (t: number): V => {
    const x = 1.8 + t * 0.47, q = s.hit([x, 1.865, 0.6], [x, 1.865, 0])
    return [x, 1.93 - t * 0.04, q[2] - 0.022]
  }
  s.teeth(10, lower, (t, i) => [0.055, 0.078][i % 2] * (0.85 + 0.3 * t), [0, 1, 0.08], 'jaw')
  for (const [, b, c] of toes) {
    const out = (c[2] - b[2]) * 0.6
    s.spike([[mix(b, c, 0.8)[0], c[1] + 0.015, mix(b, c, 0.8)[2]], [c[0] + 0.07, c[1] + 0.03, c[2] + out], [c[0] + 0.17, 0.012, c[2] + out * 1.8]], 0.038, 'toe')
  }
  s.eye([1.738, 2.258, 0.112], 0.08, [0.5, -0.02, 1])

  // Feathers: a crest on the head that runs down the neck, a fringe on the forearms, a fan at the end of the tail.
  const burning = (u: number): Paint => ({ accent: step(0.75, 0.62, u), pattern: step(0.6, 0.72, u), belly: 0.2 })
  for (let i = 0; i < 6; i++) {
    const t = i / 5, long = lerp(0.5, 0.3, t), x = lerp(1.62, 1.14, t), top = s.hit([x - 0.3, 3, 0], [x, lerp(2.2, 1.75, t), 0]), way = unit([-1, lerp(0.55, 0.75, t), 0])
    quill(s, [add(top, mul(way, -0.03)), add(add(top, mul(way, long * 0.5)), [0, 0.03, 0]), add(top, mul(way, long))], [-way[1], -way[0], 0], 0.04, x > 1.3 ? 'head' : x > 1.12 ? 'neck2' : 'neck1', burning, false)
    if (i < 5) {
      const q = s.hit([x - 0.3, 2.9, 0.34], [x, lerp(2.2, 1.75, t), 0.04]), out = unit([-1, lerp(0.35, 0.5, t), 0.32])
      quill(s, [add(q, mul(out, -0.03)), add(add(q, mul(out, long * 0.45)), [0, 0.02, 0.01]), add(q, mul(out, long * 0.85))], [0.3, 0.8, 0.6], 0.036, x > 1.3 ? 'head' : x > 1.12 ? 'neck2' : 'neck1', burning)
    }
  }
  for (let i = 0; i < 6; i++) {
    const t = i / 5, root: V = [lerp(0.62, 0.96, t), lerp(1.08, 0.91, t), lerp(0.385, 0.475, t) + (i % 2) * 0.015], long = lerp(0.3, 0.42, Math.sin(t * Math.PI * 0.75)), way = unit([-0.9, lerp(-0.45, -0.15, t), 0.4])
    quill(s, [root, add(add(root, mul(way, long * 0.5)), [0, -0.03, 0.01]), add(root, mul(way, long))], [0.45, -0.8, 0.2], 0.04, t > 0.9 ? 'hand' : 'fore', burning)
  }
  for (let i = 0; i < 5; i++) for (const up of [1, -1]) {
    const t = i / 4, root: V = [lerp(-2.0, -2.45, t), lerp(1.655, 1.715, t) + up * 0.02, 0.02], way = unit([-1, 0.12 + up * lerp(0.5, 0.12, t), 0.3])
    quill(s, [root, add(root, mul(way, 0.15)), add(root, mul(way, 0.3))], [0, 1, up], 0.04, 'tail5', burning)
  }
}
export default raptor
