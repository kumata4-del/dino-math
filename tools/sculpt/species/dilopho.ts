import { add, clamp, lerp, mix, noise, step, type Species, type V } from '../kit.ts'

/** Dilophosaurus: slender and strong, a notched snout and two tall thin crests that burn like fire. */
const dilopho: Species = s => {
  s.bone({
    hips: [-0.05, 1.45, 0], chest: [0.45, 1.5, 0], neck1: [0.88, 1.7, 0], neck2: [1.12, 1.92, 0], head: [1.38, 2.12, 0], jaw: [1.52, 2.05, 0],
    tail1: [-0.42, 1.46, 0], tail2: [-0.82, 1.48, 0], tail3: [-1.26, 1.52, 0], tail4: [-1.7, 1.6, 0], tail5: [-2.12, 1.71, 0],
    arm: [0.82, 1.48, 0.25], fore: [0.72, 1.16, 0.39], hand: [1.04, 0.98, 0.475],
    leg: [0, 1.33, 0.22], shin: [0.33, 0.93, 0.35], foot: [-0.13, 0.48, 0.33], toe: [0.05, 0.11, 0.33],
  })
  s.cell = 0.04
  s.focus = [[1.4, 1.7, 0], [2.6, 2.45, 0.3], 0.021]
  s.mouth = [2.2, 1.94, 0]

  s.tube([
    [-2.58, 1.88, 0, 0.012, 0.012, 'tail5'], [-2.12, 1.71, 0, 0.06, 0.052, 'tail5'], [-1.7, 1.6, 0, 0.105, 0.088, 'tail4'], [-1.26, 1.52, 0, 0.16, 0.13, 'tail3'],
    [-0.82, 1.48, 0, 0.235, 0.185, 'tail2'], [-0.42, 1.46, 0, 0.31, 0.25, 'tail1'], [0, 1.47, 0, 0.37, 0.3, 'hips'], [0.36, 1.46, 0, 0.375, 0.32, 'hips'],
    [0.66, 1.52, 0, 0.4, 0.32, 'chest'], [0.92, 1.68, 0, 0.32, 0.26, 'chest'], [1.1, 1.88, 0, 0.25, 0.205, 'neck1'], [1.22, 2.05, 0, 0.215, 0.18, 'neck2'], [1.4, 2.16, 0, 0.19, 0.175, 'head'], [1.55, 2.18, 0, 0.18, 0.17, 'head'],
  ])
  // Skull, pinched behind the nose: the notch of this animal.
  s.tube([
    [1.44, 2.17, 0, 0.18, 0.18, 'head'], [1.6, 2.2, 0, 0.205, 0.21, 'head'], [1.8, 2.19, 0, 0.19, 0.175, 'head'], [2.0, 2.155, 0, 0.158, 0.135, 'head'], [2.17, 2.12, 0, 0.122, 0.102, 'head'], [2.28, 2.11, 0, 0.105, 0.09, 'head'], [2.41, 2.1, 0, 0.12, 0.108, 'head'], [2.51, 2.08, 0, 0.09, 0.085, 'head'],
  ], { k: 0.06, box: 2.8 })
  s.tube([
    [1.46, 2.02, 0, 0.13, 0.18, 'jaw'], [1.63, 1.925, 0, 0.115, 0.17, 'jaw'], [1.86, 1.85, 0, 0.09, 0.125, 'jaw'], [2.1, 1.82, 0, 0.074, 0.098, 'jaw'], [2.3, 1.825, 0, 0.074, 0.09, 'jaw'], [2.41, 1.84, 0, 0.055, 0.07, 'jaw'],
  ], { k: 0.018, box: 2.8 })
  s.blob([1.9, 1.925, 0], [0.28, 0.028, 0.06], 'jaw', { k: 0.025, turn: [-9, 0, 0] })
  s.blob([2.265, 1.99, 0.08], [0.05, 0.05, 0.09], 'head', { k: 0.025, cut: true })
  // Jaw muscle, eye socket, brow, hollows, nose, throat.
  s.blob([1.55, 2.11, 0.14], [0.14, 0.17, 0.085], 'head', { k: 0.06 })
  s.blob([1.765, 2.255, 0.185], [0.09, 0.064, 0.055], 'head', { k: 0.03, cut: true })
  s.blob([1.785, 2.335, 0.145], [0.175, 0.036, 0.066], 'head', { k: 0.022, turn: [-21, 12, 0] })
  s.blob([2.02, 2.15, 0.155], [0.12, 0.05, 0.035], 'head', { k: 0.05, cut: true, turn: [-9, 0, 0] })
  s.blob([2.43, 2.145, 0.1], [0.03, 0.018, 0.026], 'head', { k: 0.012, cut: true, turn: [25, 0, 0] })
  s.blob([1.42, 1.93, 0], [0.17, 0.11, 0.1], 'neck2', { k: 0.1, turn: [-35, 0, 0] })

  s.tube([[-0.04, 1.42, 0.15, 0.4, 0.23, 'leg'], [0.12, 1.17, 0.29, 0.325, 0.21, 'leg'], [0.33, 0.93, 0.35, 0.17, 0.145, 'shin'], [0.1, 0.73, 0.35, 0.16, 0.125, 'shin'], [-0.12, 0.48, 0.33, 0.09, 0.08, 'foot'], [-0.05, 0.28, 0.33, 0.077, 0.076, 'foot'], [0.05, 0.11, 0.33, 0.084, 0.104, 'toe']], { k: 0.055 })
  s.blob([0.05, 0.76, 0.36], [0.1, 0.19, 0.105], 'shin', { k: 0.07, turn: [-45, 0, 0] })
  const toes: [V, V, V][] = [[[0.08, 0.1, 0.28], [0.24, 0.1, 0.215], [0.36, 0.06, 0.18]], [[0.1, 0.105, 0.34], [0.32, 0.11, 0.35], [0.47, 0.062, 0.36]], [[0.08, 0.1, 0.39], [0.23, 0.1, 0.47], [0.34, 0.06, 0.53]]]
  for (const [a, b, c] of toes) s.tube([[...a, 0.08, 0.068, 'toe'], [...b, 0.068, 0.06, 'toe'], [...c, 0.049, 0.046, 'toe']], { k: 0.028 })

  s.tube([[0.86, 1.5, 0.21, 0.17, 0.105, 'arm'], [0.78, 1.3, 0.33, 0.1, 0.08, 'arm'], [0.72, 1.15, 0.39, 0.078, 0.068, 'fore'], [0.88, 1.05, 0.435, 0.074, 0.062, 'fore'], [1.04, 0.98, 0.475, 0.05, 0.048, 'hand'], [1.13, 0.955, 0.49, 0.05, 0.06, 'hand']], { k: 0.04 })
  const fingers: [V, V, V][] = [[[1.11, 0.97, 0.445], [1.22, 0.965, 0.41], [1.29, 0.925, 0.4]], [[1.13, 0.955, 0.49], [1.28, 0.945, 0.505], [1.37, 0.895, 0.515]], [[1.11, 0.94, 0.53], [1.21, 0.9, 0.58], [1.28, 0.845, 0.605]]]
  for (const [a, b, c] of fingers) {
    s.tube([[...a, 0.037, 0.034, 'hand'], [...b, 0.033, 0.03, 'hand'], [...c, 0.029, 0.027, 'hand']], { k: 0.015 })
    s.spike([mix(b, c, 0.7), add(c, [0.07, 0.015, 0]), add(c, [0.12, -0.055, 0]), add(c, [0.1, -0.14, 0])], 0.031, 'hand', { flat: 0.7, steps: 8 })
  }

  s.relief = p => (noise(p, 0.13) - 0.5) * 0.017 * step(1.35, 1.2, p[0]) + 0.009 * Math.sin(p[0] * 36 + p[1] * 25 + noise(p, 0.25) * 5) * step(0.75, 1, p[0]) * step(1.5, 1.35, p[0]) * step(2.2, 2.0, p[1])

  s.paint = (p, n) => {
    const [x, y, z] = p, side = Math.abs(z), spine = x > 1.4 ? 2.2 : x > 0.6 ? 1.53 + (x - 0.6) * 0.86 : 1.47 + step(-1, -2.6, x) * 0.42
    const limb = Math.max(step(1.42, 1.22, y) * step(0.18, 0.27, side), step(1.0, 0.9, y))
    const under = clamp(0.42 - (y - spine) * (x > 1.4 ? 1.6 : 1.2) - n[1] * 0.26), belly = under * (1 - limb) + limb * (0.38 - 0.15 * n[2] * Math.sign(z))
    // Broken blotches in rows, closing to rings on the tail.
    const wave = Math.sin(x * 17 + y * 3 + noise(p, 0.4) * 3) * 0.5 + 0.5, spot = noise([x, y * 0.75, z * 0.75], 0.14), tail = step(-0.7, -1.4, x)
    const blotch = clamp(0.5 + (wave * 0.55 + spot * lerp(0.95, 0.25, tail) - lerp(0.72, 1.7, step(0.22, 0.75, belly)) + 0.3 * tail) * 1.5)
    const face = step(1.36, 1.52, x), eye = step(0.13, 0.09, Math.hypot((x - 1.8) * 0.75, y - 2.25)) * step(0.09, 0.13, side)
    const gap = x > 1.6 && side < 0.14 && ((n[1] < -0.75 && y > 1.93 && y < 2.09) || (n[1] > 0.7 && y < 2.01 && y > 1.76))
    return {
      belly, pattern: Math.max(blotch * step(1.5, 1.38, x) * step(0.2, 0.4, y), eye),
      accent: step(0.62, 0.78, under) * step(1.06, 1.24, x) * step(1.95, 1.7, x) * step(2.12, 2.02, y) * step(1.5, 1.6, y),
      mouth: gap ? 1 : 0, rough: 1.15 - face * 0.4, fine: clamp(0.16 + step(0.5, 0.85, belly) * 0.55 + face * 0.6 + step(0.6, 0.2, y) * 0.35),
    }
  }

  // The two crests: bony fans from the nose to behind the eyes, leaning apart, with a spur at the back.
  const foot = Array.from({ length: 21 }, (_, i) => {
    const x = lerp(2.34, 1.5, i / 20), z = lerp(0.04, 0.105, step(0, 0.6, i / 20))
    return s.hit([x, 3, z], [x, 2, z])
  })
  const base = (u: number) => mix(foot[Math.min(19, Math.floor(u * 20))], foot[Math.min(19, Math.floor(u * 20)) + 1], u * 20 - Math.min(19, Math.floor(u * 20)))
  const tall = (u: number) => 0.5 * Math.sin(Math.PI * clamp(u * 0.94) ** 1.25) ** 0.75
  s.sheet(
    (u, v) => add(base(u), [-0.2 * v * v * step(0.1, 0.7, u) - 0.12 * v * step(0.75, 1, u), tall(u) * v - 0.03 * (1 - v), 0.075 * v * step(0, 0.5, u)]),
    (u, v) => (0.034 * (1 - v) ** 0.7 + 0.012) * (1 + 0.22 * Math.sin(u * 50)) * step(1, 0.93, v) * step(0, 0.04, u) * step(1, 0.96, u),
    'head', { nu: 40, nv: 9, mirror: true, paint: (u, v) => {
      const streak = step(0.62, 0.92, Math.sin(u * 31) * 0.5 + 0.5) * step(0.45, 0.7, v), rim = step(0.88, 0.97, v)
      return { belly: 0.2, accent: 1 - Math.max(streak, rim), pattern: Math.max(streak, rim), rough: 0.5, fine: 0.8 }
    } },
  )

  const upper = (t: number): V => {
    const x = 1.8 + t * 0.4, q = s.hit([x, 2.05, 0.6], [x, 2.06, 0])
    return [x, 2.018, q[2] - 0.025]
  }
  s.teeth(8, upper, (t, i) => [0.085, 0.125, 0.1][i % 3] * (0.75 + 0.4 * Math.sin(t * Math.PI)), [0, -1, 0.08], 'head')
  const nose = (t: number): V => {
    const x = 2.33 + t * 0.14, q = s.hit([x, 2.04, 0.6], [x, 2.05, 0])
    return [x, 2.005 + t * 0.014, q[2] - 0.026]
  }
  s.teeth(4, nose, (_, i) => [0.1, 0.13, 0.105, 0.08][i], [0, -1, 0.06], 'head')
  const lower = (t: number): V => {
    const x = 1.82 + t * 0.55, q = s.hit([x, 1.85, 0.6], [x, 1.85, 0])
    return [x, 1.915 - Math.sin(t * Math.PI) * 0.02 - t * 0.025, q[2] - 0.024]
  }
  s.teeth(10, lower, (t, i) => (i === 8 ? 0.13 : [0.065, 0.09][i % 2] * (0.85 + 0.3 * t)), [0, 1, 0.08], 'jaw')
  for (const [, b, c] of toes) {
    const root = mix(b, c, 0.8), out = (c[2] - b[2]) * 0.6
    s.spike([[root[0], c[1] + 0.015, root[2]], [c[0] + 0.07, c[1] + 0.03, c[2] + out], [c[0] + 0.17, 0.012, c[2] + out * 1.8]], 0.042, 'toe')
  }
  s.eye([1.768, 2.25, 0.118], 0.082, [0.5, -0.02, 1])
  // A low saw of horn along the back.
  const row = ['tail5', 'tail4', 'tail3', 'tail2', 'tail1', 'hips', 'chest', 'neck1', 'neck2'] as const, starts = [-2.6, -1.95, -1.5, -1.05, -0.6, -0.2, 0.5, 0.96, 1.16]
  for (let i = 0; i < 30; i++) {
    const x = lerp(-2.1, 1.3, i / 29), top = s.hit([x, 3, 0], [x, 1, 0]), high = lerp(0.05, 0.1, step(-2.1, 0.4, x)), lean = x > 0.75 ? 0.9 : 0.45
    s.spike([add(top, [0, -0.03, 0]), add(top, [-high * lean, high * 0.7, 0]), add(top, [-high * lean * 2.2, high * 1.15, 0])], high * 0.42, row[starts.filter(a => a <= x).length - 1], { mirror: false, sides: 6, steps: 3 })
  }
}
export default dilopho
