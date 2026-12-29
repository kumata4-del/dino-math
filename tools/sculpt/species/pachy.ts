import { add, clamp, HORN, lerp, mix, noise, step, type Knot, type Species, type V } from '../kit.ts'
import { beak, bone, scute } from './ankylo.ts'

/** The head is drawn larger than life and carried low, ready to ram: this moves a place on the skull there. */
const H = 1.14, TILT = -11, LOW = (TILT * Math.PI) / 180
const way = (x: number, y: number, z: number): V => [x * Math.cos(LOW) - y * Math.sin(LOW), x * Math.sin(LOW) + y * Math.cos(LOW), z]
const at = (x: number, y: number, z: number): V => add([1.08, 2.24, 0], way((x - 1.1) * H, (y - 2.25) * H, z * H))
const back = ([x, y, z]: V): V => {
  const [a, b] = [x - 1.08, y - 2.24]
  return [1.1 + (a * Math.cos(LOW) + b * Math.sin(LOW)) / H, 2.25 + (b * Math.cos(LOW) - a * Math.sin(LOW)) / H, z / H]
}
const skull = (rows: Knot[]): Knot[] => rows.map(([x, y, z, a, b, joint]) => [...at(x, y, z), a * H, b * H, joint])
const big = (...r: V): V => [r[0] * H, r[1] * H, r[2] * H]

/** Pachycephalosaurus: a boxer on two strong legs with a helmet of solid bone. */
const pachy: Species = s => {
  s.bone({
    hips: [-0.1, 1.24, 0], chest: [0.42, 1.46, 0], neck1: [0.76, 1.8, 0], neck2: [0.92, 2.02, 0], head: at(1.1, 2.18, 0), jaw: at(1.14, 2.02, 0),
    tail1: [-0.52, 1.27, 0], tail2: [-0.9, 1.29, 0], tail3: [-1.28, 1.33, 0], tail4: [-1.65, 1.38, 0], tail5: [-2.0, 1.44, 0],
    arm: [0.7, 1.5, 0.27], fore: [0.68, 1.2, 0.38], hand: [0.94, 1.18, 0.36],
    leg: [-0.06, 1.16, 0.22], shin: [0.26, 0.78, 0.34], foot: [-0.2, 0.4, 0.32], toe: [-0.02, 0.1, 0.32],
  })
  s.focus = [[1.0, 1.58, 0], [2.0, 2.65, 0.38], 0.024]
  s.mouth = at(1.62, 1.98, 0)
  s.budget = 8200

  // Stiff tail, deep chest and stocky neck in one line.
  s.tube([
    [-2.5, 1.53, 0, 0.02, 0.02, 'tail5'], [-2.0, 1.44, 0, 0.075, 0.07, 'tail5'], [-1.65, 1.38, 0, 0.115, 0.1, 'tail4'], [-1.28, 1.33, 0, 0.165, 0.14, 'tail3'], [-0.9, 1.29, 0, 0.225, 0.19, 'tail2'],
    [-0.52, 1.27, 0, 0.3, 0.26, 'tail1'], [-0.12, 1.3, 0, 0.35, 0.31, 'hips'], [0.2, 1.4, 0, 0.35, 0.33, 'hips'], [0.52, 1.56, 0, 0.43, 0.41, 'chest'],
    [0.74, 1.8, 0, 0.38, 0.35, 'chest'], [0.87, 2.0, 0, 0.33, 0.3, 'neck1'], [0.97, 2.14, 0, 0.29, 0.27, 'neck2'], [1.1, 2.24, 0, 0.23, 0.23, 'head'],
  ], { k: 0.15 })
  // Chest muscles.
  s.blob([0.82, 1.55, 0.15], [0.18, 0.22, 0.19], 'chest', { k: 0.1, turn: [25, 0, 0] })

  // Skull with a short strong muzzle, the shelf that carries the dome, the lower jaw half open.
  s.tube(skull([[1.0, 2.22, 0, 0.2, 0.22, 'head'], [1.2, 2.23, 0, 0.215, 0.25, 'head'], [1.4, 2.205, 0, 0.19, 0.2, 'head'], [1.58, 2.16, 0, 0.15, 0.15, 'head'], [1.74, 2.13, 0, 0.112, 0.115, 'head'], [1.82, 2.11, 0, 0.075, 0.08, 'head']]), { k: 0.06, box: 2.7 })
  s.blob(at(1.03, 2.32, 0), big(0.33, 0.09, 0.285), 'head', { k: 0.06, turn: [TILT, 0, 0] })
  // Skin that climbs up the foot of the dome.
  s.blob(at(1.19, 2.3, 0), big(0.415, 0.25, 0.32), 'head', { k: 0.03, turn: [TILT, 0, 0] })
  s.tube(skull([[1.05, 1.97, 0, 0.12, 0.2, 'jaw'], [1.24, 1.9, 0, 0.105, 0.18, 'jaw'], [1.45, 1.86, 0, 0.085, 0.13, 'jaw'], [1.62, 1.86, 0, 0.07, 0.095, 'jaw'], [1.71, 1.875, 0, 0.05, 0.07, 'jaw']]), { k: 0.02, box: 2.7 })
  s.blob(at(1.41, 1.965, 0), big(0.24, 0.05, 0.085), 'jaw', { k: 0.03, turn: [TILT - 4, 0, 0] })
  // Cheeks, eye sockets, brows, nostrils.
  s.blob(at(1.2, 2.08, 0.18), big(0.15, 0.15, 0.09), 'head', { k: 0.07 })
  s.blob(at(1.43, 2.26, 0.215), big(0.1, 0.075, 0.06), 'head', { k: 0.03, cut: true })
  s.blob(at(1.43, 2.345, 0.2), big(0.17, 0.045, 0.085), 'head', { k: 0.025, turn: [TILT - 24, 18, 0] })
  s.blob(at(1.755, 2.19, 0.09), big(0.03, 0.022, 0.03), 'head', { k: 0.015, cut: true })

  // Runner's legs: a heavy thigh, a round calf, three toes.
  s.tube([[-0.08, 1.2, 0.17, 0.41, 0.27, 'leg'], [0.06, 1.0, 0.3, 0.34, 0.245, 'leg'], [0.22, 0.8, 0.34, 0.22, 0.19, 'leg']], { k: 0.06 })
  s.tube([[0.22, 0.78, 0.34, 0.2, 0.175, 'shin'], [0.03, 0.6, 0.34, 0.185, 0.155, 'shin'], [-0.18, 0.4, 0.32, 0.12, 0.11, 'foot'], [-0.11, 0.24, 0.32, 0.105, 0.105, 'foot'], [-0.02, 0.105, 0.32, 0.095, 0.115, 'toe']], { k: 0.07 })
  s.blob([-0.03, 0.66, 0.34], [0.13, 0.21, 0.14], 'shin', { k: 0.07, turn: [-45, 0, 0] })
  const toes: [V, V, V][] = [[[0, 0.1, 0.26], [0.17, 0.095, 0.19], [0.29, 0.06, 0.15]], [[0.02, 0.11, 0.32], [0.24, 0.11, 0.33], [0.38, 0.065, 0.34]], [[0, 0.1, 0.38], [0.15, 0.095, 0.46], [0.25, 0.06, 0.52]]]
  for (const [a, b, c] of toes) s.tube([[...a, 0.085, 0.07, 'toe'], [...b, 0.072, 0.062, 'toe'], [...c, 0.052, 0.048, 'toe']], { k: 0.03 })

  // Short arms held up like a boxer.
  s.tube([[0.68, 1.55, 0.29, 0.2, 0.15, 'arm'], [0.67, 1.38, 0.37, 0.155, 0.125, 'arm'], [0.67, 1.22, 0.4, 0.115, 0.1, 'arm']], { k: 0.06 })
  s.tube([[0.68, 1.2, 0.4, 0.108, 0.098, 'fore'], [0.82, 1.19, 0.39, 0.1, 0.09, 'fore'], [0.94, 1.18, 0.37, 0.074, 0.07, 'fore'], [0.98, 1.18, 0.36, 0.074, 0.074, 'hand']], { k: 0.04 })
  // Shoulder.
  s.blob([0.66, 1.52, 0.37], [0.15, 0.19, 0.11], 'arm', { k: 0.05, turn: [15, 0, 0] })
  const fingers: [V, V][] = [[[0.98, 1.2, 0.32], [1.08, 1.17, 0.285]], [[1.0, 1.18, 0.365], [1.115, 1.13, 0.365]], [[0.97, 1.155, 0.41], [1.06, 1.09, 0.43]]]
  for (const [a, b] of fingers) s.tube([[...a, 0.042, 0.038, 'hand'], [...b, 0.033, 0.031, 'hand']], { k: 0.015 })

  s.relief = p => 0.01 * Math.sin(p[0] * 26 + p[1] * 30 + noise(p, 0.25) * 5) * step(0.6, 0.8, p[0]) * step(1.05, 0.95, p[0]) * step(1.4, 1.6, p[1]) + (noise(p, 0.14) - 0.5) * 0.016 * step(1.2, 1.05, p[1])

  s.paint = (p, n) => {
    const [x, y, z] = p, side = Math.abs(z), q = back(p), head = step(0.98, 1.08, q[0]) * step(1.72, 1.8, q[1])
    const spine = x > 0.2 ? 1.38 + (x - 0.2) * 0.95 : 1.27 + step(-0.9, -2.5, x) * 0.24
    const limb = Math.max(step(1.1, 0.95, y) * step(0.14, 0.24, side), step(1.36, 1.16, y) * step(0.24, 0.33, side) * step(0.5, 0.4, x), step(0.9, 0.8, y), step(0.27, 0.36, side) * step(1.74, 1.6, y) * step(0.24, 0.34, x))
    const under = clamp(0.42 - (y - spine) * 1.25 - n[1] * 0.25), belly = under * (1 - limb) + limb * (0.4 - 0.08 * n[2] * Math.sign(z))
    const wild = (noise(p, 0.12) - 0.5) * 0.3, stripes = Math.sin(x * 15 - y * 5 + (noise(p, 0.5) - 0.5) * 4) * 0.5 + 0.5 + wild
    const eye = Math.hypot(q[0] - 1.44, (q[1] - 2.265) * 1.2), gap = step(1.2, 1.26, q[0]) * step(0.19, 0.17, q[2]) * step(1.87, 1.9, q[1]) * step(2.07, 2.05, q[1]) * Math.max(step(0.5, 0.85, Math.abs(n[1])), step(0.03, -0.01, q[2] - lerp(0.14, 0.05, (q[0] - 1.25) / 0.4)))
    return {
      belly: belly * (1 - head) + head * (0.3 + step(2.06, 1.98, q[1]) * 0.65),
      pattern: Math.max(clamp(stripes) * step(0.7, 0.45, belly) * (1 - head) * step(0.2, 0.35, y), head * step(0.15, 0.12, eye), head * step(2.32, 2.35, q[1] + wild * 0.1)),
      accent: head * step(0.03, -0.01, Math.abs(q[1] - 2.17 + (q[0] - 1.4) * 0.3) - 0.11 * (1 - ((q[0] - 1.4) / 0.36) ** 2)) * step(0.12, 0.15, eye) * step(2.36, 2.33, q[1]),
      mouth: gap,
      rough: 1.1 - head * 0.3,
      fine: clamp(0.15 + step(0.5, 0.85, belly) * 0.6 + head * 0.55 + step(0.45, 0.2, y) * 0.3),
    }
  }

  // The dome: a helmet of polished bone that slopes down to the muzzle.
  const middle = at(1.19, 2.3, 0)
  bone(s, middle, Array.from({ length: 16 }, (_, i) => Array.from({ length: 56 }, (_, j): V => {
    const a = (j / 56) * Math.PI * 2, b = lerp(0.16, Math.PI / 2 - 0.05, i / 15)
    return add(middle, way(Math.cos(b) * Math.cos(a) * 0.385 * H, Math.sin(b) * 0.41 * H, Math.cos(b) * Math.sin(a) * 0.29 * H))
  })), [['head', 1]], (_, p) => {
    const [x, y, z] = back(p), flame = Math.abs(Math.sin(Math.atan2(z / 0.29, (x - 1.19) / 0.385) * 3.5 + (y - 2.3) * 3.5)) ** 0.7
    return { belly: 0.12 + 0.85 * step(-0.05, 0.05, y - 2.44 - 0.17 * flame), rough: 0.15 }
  }, HORN, false)
  // Knobs around its foot, spikes behind, small horns on the muzzle.
  for (const [turn, size, high] of [[34, 0.055, 0.09], [57, 0.06, 0.09], [80, 0.066, 0.11], [102, 0.072, 0.15], [124, 0.08, 0.24], [146, 0.088, 0.36], [168, 0.078, 0.27]]) {
    const a = (turn * Math.PI) / 180
    const foot = s.hit(at(1.15 + Math.cos(a), 2.39, Math.sin(a) * 0.8), at(1.15, 2.37, 0))
    scute(s, foot, size * H, size * H, high * H, { ridge: 0.1, back: 0, sides: 8, out: way(Math.cos(a), 0.4, Math.sin(a) * 1.2) })
  }
  // Low knobs down the middle of the back, so not mirrored.
  for (let i = 0; i < 9; i++) {
    const x = 0.62 - i * 0.19, size = 0.062 - Math.abs(i - 2) * 0.004
    scute(s, s.hit([x - 0.25, 3, 0], [x, 1.3, 0]), size * 1.3, size, size * 1.3, { ridge: 0.4, sides: 8 })
    s.hard.at(-1)!.mirror = false
  }
  const top = (x: number, z: number) => s.hit(at(x, 3, z), at(x, 2, z))
  for (const [x, z, size, high] of [[1.57, 0.045, 0.042, 0.075], [1.67, 0.045, 0.04, 0.085], [1.755, 0.035, 0.034, 0.07], [1.62, 0.1, 0.034, 0.05], [1.71, 0.09, 0.03, 0.045]]) scute(s, top(x, z), size * H, size * H, high * H, { ridge: 0.1, back: 0.2, sides: 7 })
  beak(s, at(1.66, 2.1, 0), 80, -52, [8, -38], 'head')
  beak(s, at(1.58, 1.86, 0), 75, 28, [-30, 8], 'jaw')

  for (const [, b, c] of toes) {
    const root = mix(b, c, 0.8), out = (c[2] - b[2]) * 0.6
    s.spike([[root[0], c[1] + 0.02, root[2]], [c[0] + 0.06, c[1] + 0.03, c[2] + out], [c[0] + 0.14, 0.012, c[2] + out * 1.7]], 0.044, 'toe')
  }
  for (const [a, b] of fingers) s.spike([mix(a, b, 0.85), add(b, [0.035, -0.015, 0]), add(b, [0.06, -0.075, 0])], 0.026, 'hand')
  s.eye(at(1.435, 2.262, 0.15), 0.078 * H, [0.5, -0.04, 1])
}
export default pachy
