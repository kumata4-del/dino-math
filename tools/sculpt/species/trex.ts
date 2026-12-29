import { clamp, mix, noise, step, type Knot, type Species, type V } from '../kit.ts'

/** The head is drawn larger than life: this moves a place on the skull away from the neck. */
const H = 1.24, X = (x: number) => 1.34 + (x - 1.4) * H, Y = (y: number) => 2.24 + (y - 2.2) * H
const skull = (rows: Knot[]): Knot[] => rows.map(([x, y, z, a, b, bone]) => [X(x), Y(y), z * H, a * H, b * H, bone])
const at = (x: number, y: number, z: number): V => [X(x), Y(y), z * H]
const big = (...r: V): V => [r[0] * H, r[1] * H, r[2] * H]

/** Tyrannosaurus: a huge head on a thick neck, massive legs, tiny arms. */
const trex: Species = s => {
  s.bone({
    hips: [-0.05, 1.42, 0], chest: [0.55, 1.55, 0], neck1: [0.9, 1.78, 0], neck2: [1.1, 2.04, 0], head: at(1.4, 2.2, 0), jaw: at(1.46, 2.08, 0),
    tail1: [-0.5, 1.42, 0], tail2: [-0.95, 1.4, 0], tail3: [-1.4, 1.43, 0], tail4: [-1.8, 1.52, 0], tail5: [-2.15, 1.65, 0],
    arm: [0.92, 1.42, 0.28], fore: [1.0, 1.17, 0.35], hand: [1.17, 1.1, 0.34],
    leg: [0, 1.32, 0.24], shin: [0.32, 0.9, 0.37], foot: [-0.12, 0.46, 0.34], toe: [0.06, 0.1, 0.34],
  })
  s.focus = [[X(1.42), Y(1.7), 0], [X(2.4), Y(2.6), 0.36], 0.023]
  s.mouth = at(2.05, 2.0, 0)

  // Tail, body and neck in one line.
  s.tube([
    [-2.6, 1.82, 0, 0.012, 0.012, 'tail5'], [-2.2, 1.66, 0, 0.06, 0.05, 'tail5'], [-1.8, 1.52, 0, 0.12, 0.095, 'tail4'], [-1.4, 1.43, 0, 0.19, 0.15, 'tail3'],
    [-0.95, 1.4, 0, 0.28, 0.22, 'tail2'], [-0.5, 1.42, 0, 0.37, 0.3, 'tail1'], [-0.05, 1.45, 0, 0.44, 0.37, 'hips'], [0.35, 1.46, 0, 0.47, 0.41, 'hips'],
    [0.68, 1.58, 0, 0.45, 0.39, 'chest'], [0.92, 1.8, 0, 0.4, 0.33, 'chest'], [1.08, 2.04, 0, 0.35, 0.29, 'neck1'], [1.22, 2.2, 0, 0.31, 0.27, 'neck2'], [1.42, 2.3, 0, 0.26, 0.25, 'head'],
  ])
  // Skull: broad behind, deep snout, flat below.
  s.tube(skull([
    [1.44, 2.27, 0, 0.215, 0.225, 'head'], [1.6, 2.29, 0, 0.215, 0.23, 'head'], [1.8, 2.27, 0, 0.19, 0.175, 'head'], [2.0, 2.235, 0, 0.172, 0.142, 'head'], [2.18, 2.2, 0, 0.152, 0.13, 'head'], [2.29, 2.17, 0, 0.115, 0.105, 'head'],
  ]), { k: 0.07, box: 2.9 })
  // Lower jaw, sculpted half open: deep at the corner, a strong chin.
  s.tube(skull([
    [1.42, 2.04, 0, 0.15, 0.205, 'jaw'], [1.58, 1.955, 0, 0.13, 0.195, 'jaw'], [1.8, 1.89, 0, 0.1, 0.148, 'jaw'], [2.02, 1.86, 0, 0.088, 0.12, 'jaw'], [2.16, 1.87, 0, 0.075, 0.098, 'jaw'],
  ]), { k: 0.02, box: 2.8 })
  s.blob(at(1.76, 1.975, 0), big(0.27, 0.035, 0.075), 'jaw', { k: 0.03, turn: [-9, 0, 0] })
  // Jaw muscles, cheeks, angry brows, a rough ridge on the nose.
  s.blob(at(1.5, 2.15, 0.155), big(0.14, 0.19, 0.085), 'head', { k: 0.07 })
  s.blob(at(1.78, 2.265, 0.165), big(0.13, 0.05, 0.03), 'head', { k: 0.05, turn: [-6, 0, 0] })
  s.blob(at(1.72, 2.375, 0.21), big(0.085, 0.062, 0.05), 'head', { k: 0.035, cut: true })
  s.blob(at(1.74, 2.462, 0.165), big(0.135, 0.038, 0.062), 'head', { k: 0.03, turn: [-20, 14, 0] })
  s.blob(at(1.57, 2.46, 0.15), big(0.08, 0.05, 0.05), 'head', { k: 0.05 })
  for (const [x, y, r] of [[1.93, 2.42, 0.05], [2.03, 2.4, 0.042], [2.12, 2.375, 0.04], [2.2, 2.345, 0.034]]) s.blob(at(x, y, 0.045), big(r * 1.3, r * 0.8, r), 'head', { k: 0.03, turn: [-12, 0, 0] })
  s.blob(at(1.95, 2.27, 0.18), big(0.085, 0.05, 0.035), 'head', { k: 0.07, cut: true })
  s.blob(at(2.235, 2.25, 0.115), big(0.03, 0.02, 0.03), 'head', { k: 0.015, cut: true })

  // Legs: a drumstick of a thigh, a strong calf, three toes.
  s.tube([[-0.04, 1.4, 0.16, 0.42, 0.26, 'leg'], [0.1, 1.18, 0.29, 0.35, 0.225, 'leg'], [0.29, 0.92, 0.36, 0.2, 0.165, 'shin'], [0.1, 0.72, 0.36, 0.185, 0.145, 'shin'], [-0.09, 0.47, 0.34, 0.11, 0.1, 'foot'], [-0.03, 0.27, 0.34, 0.1, 0.1, 'foot'], [0.06, 0.11, 0.34, 0.1, 0.125, 'toe']], { k: 0.06 })
  s.blob([0.0, 0.74, 0.37], [0.115, 0.2, 0.12], 'shin', { k: 0.07, turn: [-40, 0, 0] })
  const toes: [V, V, V][] = [[[0.08, 0.1, 0.28], [0.25, 0.1, 0.21], [0.38, 0.06, 0.17]], [[0.1, 0.11, 0.34], [0.32, 0.115, 0.35], [0.47, 0.065, 0.36]], [[0.08, 0.1, 0.4], [0.23, 0.1, 0.48], [0.34, 0.06, 0.54]]]
  for (const [a, b, c] of toes) s.tube([[...a, 0.09, 0.075, 'toe'], [...b, 0.076, 0.066, 'toe'], [...c, 0.054, 0.05, 'toe']], { k: 0.03 })

  // Small arms with two fingers.
  s.tube([[0.9, 1.48, 0.26, 0.15, 0.1, 'arm'], [0.98, 1.18, 0.35, 0.08, 0.07, 'fore'], [1.14, 1.11, 0.34, 0.058, 0.052, 'hand']], { k: 0.05 })
  for (const [y, z, dy, dz] of [[1.115, 0.32, -0.02, -0.02], [1.095, 0.36, -0.05, 0.015]]) s.tube([[1.13, y, z, 0.044, 0.038, 'hand'], [1.23, y + dy, z + dz, 0.032, 0.03, 'hand']], { k: 0.015 })

  // Folds on the throat, lumps on the flanks.
  s.relief = p => 0.011 * Math.sin(p[0] * 34 + p[1] * 24 + noise(p, 0.25) * 5) * step(0.72, 0.95, p[0]) * step(1.42, 1.2, p[0]) + (noise(p, 0.14) - 0.5) * 0.018 * step(1.35, 1.2, p[0])

  s.paint = (p, n) => {
    const [x, y, z] = p, spine = x > 1.3 ? 2.34 : x > 0.6 ? 1.52 + (x - 0.6) * 1.15 : 1.42 + step(-1.4, -2.6, x) * 0.4
    const limb = Math.max(step(1.22, 1.0, y) * step(0.16, 0.24, Math.abs(z)), step(0.95, 0.85, y))
    const under = clamp(0.4 - (y - spine) * (x > 1.3 ? 1.2 : 1.05) - n[1] * 0.28), side = under * (1 - limb) + limb * (0.42 - 0.2 * n[2] * Math.sign(z) + 0.1 * noise(p, 0.2))
    const stripes = Math.sin(x * 12.5 + (noise(p, 0.45) - 0.5) * 6 + y * 2.5) * 0.5 + 0.5 + (noise(p, 0.12) - 0.5) * 0.25
    const gap = x > X(1.5) && Math.abs(z) < 0.19 && ((n[1] < -0.45 && y > Y(1.98) && y < Y(2.2)) || (n[1] > 0.45 && y < Y(2.03) && y > Y(1.8)))
    const face = step(1.35, 1.55, x)
    return {
      belly: side,
      pattern: (x > 1.38 ? 0 : clamp(stripes) * step(0.66, 0.4, side)) * step(0.3, 0.5, y),
      accent: Math.max(step(Y(2.37), Y(2.45), y) * step(X(1.5), X(1.68), x), 0.9 * step(0.075 * H, 0.05 * H, Math.hypot(x - X(1.69), (y - Y(2.36)) * 1.5)) * step(0.1, 0.16, Math.abs(z))),
      mouth: gap ? 1 : 0,
      rough: 1.15 - face * 0.35,
      fine: clamp(0.12 + step(0.5, 0.85, side) * 0.6 + face * 0.62 + step(0.5, 0.2, y) * 0.3),
    }
  }

  // Teeth on the lips, claws, eyes.
  const upper = (t: number): V => {
    const x = X(1.7 + t * 0.52), q = s.hit([x, Y(2.1), 0.7], [x, Y(2.11), 0])
    return [x, Y(2.075 + (t > 0.85 ? 0.015 : 0)), q[2] - 0.034]
  }
  s.teeth(10, upper, (t, i) => [0.1, 0.145, 0.12, 0.16][i % 4] * (0.7 + 0.5 * Math.sin(t * Math.PI)), [0, -1, 0.08], 'head')
  const lower = (t: number): V => {
    const x = X(1.74 + t * 0.4), q = s.hit([x, Y(1.9), 0.7], [x, Y(1.9), 0])
    return [x, Y(1.955 - t * 0.02), q[2] - 0.03]
  }
  s.teeth(8, lower, (t, i) => [0.08, 0.11, 0.095][i % 3] * (0.8 + 0.35 * t), [0, 1, 0.08], 'jaw')
  for (const [, b, c] of toes) {
    const root = mix(b, c, 0.8), out = (c[2] - b[2]) * 0.6
    s.spike([[root[0], c[1] + 0.02, root[2]], [c[0] + 0.07, c[1] + 0.03, c[2] + out], [c[0] + 0.17, 0.012, c[2] + out * 1.8]], 0.046, 'toe')
  }
  s.spike([[1.215, 1.095, 0.3], [1.28, 1.08, 0.295], [1.33, 1.0, 0.295]], 0.027, 'hand')
  s.spike([[1.215, 1.05, 0.373], [1.28, 1.03, 0.38], [1.32, 0.95, 0.385]], 0.027, 'hand')
  s.eye(at(1.735, 2.372, 0.138), 0.07 * H, [0.5, -0.02, 1])
}
export default trex
